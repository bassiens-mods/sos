/**
 * SOS stats Worker
 * ------------------------------------------------------------------
 * GET  /stats   → public, CORS-open JSON for the website
 * POST /ingest  → called by the SosStats Paper plugin (secret required)
 * GET  /health  → tiny liveness check for uptimerobot etc.
 *
 * Cron (every 5 min) also checks the server directly, so uptime is
 * measured even when the plugin is offline.
 *
 * Bindings (wrangler.toml):
 *   KV namespace  STATS
 * Vars / secrets:
 *   INGEST_SECRET  (wrangler secret put INGEST_SECRET)
 *   SERVER_HOST    e.g. "sos.mcsh.gg"
 */

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "content-type, x-sos-secret",
  "access-control-max-age": "86400",
};

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...CORS, ...extra },
  });

const num = (v, fallback = null, max = 1_000_000) => {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.min(n, max) : fallback;
};

const str = (v, max = 64) =>
  typeof v === "string" ? v.slice(0, max).replace(/[<>]/g, "") : null;

/** Constant-time-ish compare so the secret can't be timed out of you. */
function safeEqual(a = "", b = "") {
  if (typeof a !== "string" || typeof b !== "string") return false;
  if (a.length !== b.length) return false;
  let out = 0;
  for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}

const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);

async function bumpUptime(env, ok) {
  const key = `uptime:${dayKey()}`;
  const raw = await env.STATS.get(key, "json");
  const cur = raw || { ok: 0, total: 0 };
  cur.total += 1;
  if (ok) cur.ok += 1;
  // keep ~30 days of data; expire just over that
  await env.STATS.put(key, JSON.stringify(cur), { expirationTtl: 60 * 60 * 24 * 32 });
}

async function uptimePercent(env) {
  const list = await env.STATS.list({ prefix: "uptime:", limit: 40 });
  let ok = 0;
  let total = 0;
  for (const k of list.keys) {
    const d = await env.STATS.get(k.name, "json");
    if (d) {
      ok += d.ok || 0;
      total += d.total || 0;
    }
  }
  return total ? Math.round((ok / total) * 1000) / 10 : null;
}

function sanitizeBoards(boards) {
  if (!boards || typeof boards !== "object") return null;
  const out = {};
  for (const mode of ["sword", "elytra", "kd"]) {
    const rows = Array.isArray(boards[mode]) ? boards[mode].slice(0, 10) : null;
    if (!rows) continue;
    out[mode] = rows
      .map((r) => ({
        name: str(r?.name, 24),
        mode: str(r?.mode, 12),
        value: num(r?.value, 0),
        kd: str(String(r?.kd ?? ""), 8),
      }))
      .filter((r) => r.name);
  }
  return Object.keys(out).length ? out : null;
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });

    /* ---------------- INGEST (from the Minecraft server) ---------------- */
    if (url.pathname === "/ingest") {
      if (request.method !== "POST") return json({ error: "POST only" }, 405);
      if (!env.INGEST_SECRET) return json({ error: "worker not configured" }, 500);
      if (!safeEqual(request.headers.get("x-sos-secret") || "", env.INGEST_SECRET)) {
        return json({ error: "unauthorized" }, 401);
      }

      const body = await request.text();
      if (body.length > 8192) return json({ error: "payload too large" }, 413);

      let data;
      try {
        data = JSON.parse(body);
      } catch {
        return json({ error: "invalid json" }, 400);
      }

      const snapshot = {
        online: num(data.online, 0, 100000),
        max: num(data.max, null, 100000),
        modes: data.modes
          ? { sword: num(data.modes.sword, 0, 100000), elytra: num(data.modes.elytra, 0, 100000) }
          : null,
        tps: num(data.tps, null, 100),
        version: str(data.version, 32),
        uptimeSeconds: num(data.uptimeSeconds, null, 100_000_000),
        boards: sanitizeBoards(data.boards),
        updatedAt: new Date().toISOString(),
      };

      await env.STATS.put("latest", JSON.stringify(snapshot));
      await bumpUptime(env, true);
      return json({ ok: true, received: snapshot.updatedAt });
    }

    /* ---------------- PUBLIC READ (the website) ---------------- */
    if (url.pathname === "/stats" || url.pathname === "/") {
      const [latestRaw, uptime] = await Promise.all([
        env.STATS.get("latest", "json"),
        uptimePercent(env),
      ]);

      const ageSeconds = latestRaw?.updatedAt
        ? Math.round((Date.now() - Date.parse(latestRaw.updatedAt)) / 1000)
        : null;

      // Plugin silent for 5+ min → the server may be down. Say so instead of
      // serving a stale "142 players".
      const stale = ageSeconds === null || ageSeconds > 300;

      return json(
        {
          online: stale ? 0 : latestRaw.online,
          max: latestRaw?.max ?? null,
          modes: stale ? null : latestRaw.modes,
          tps: stale ? null : latestRaw.tps,
          version: latestRaw?.version ?? null,
          boards: stale ? null : latestRaw.boards,
          uptime: { percent: uptime, windowDays: 30 },
          stale,
          ageSeconds,
          updatedAt: latestRaw?.updatedAt ?? null,
          source: "worker",
        },
        200,
        { "cache-control": "public, max-age=20" }
      );
    }

    if (url.pathname === "/health") return json({ ok: true });

    return json({ error: "not found" }, 404);
  },

  /* ---------------- CRON: independent uptime checks ---------------- */
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(
      (async () => {
        let alive = false;
        try {
          const r = await fetch(
            `https://api.mcstatus.io/v2/status/java/${env.SERVER_HOST || "sos.mcsh.gg"}`,
            { cf: { cacheTtl: 0 } }
          );
          if (r.ok) {
            const d = await r.json();
            alive = !!d.online;
          }
        } catch (_) {
          alive = false;
        }
        await bumpUptime(env, alive);
      })()
    );
  },
};
