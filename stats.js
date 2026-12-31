/* SOS — live server stats
   ============================================================
   Real player counts instead of made-up numbers.

   TWO MODES OF OPERATION

   1. proxyUrl = ""  (default)
      Falls back to public Minecraft status APIs. Gives you the
      TOTAL online count only — no mode split, no TPS, no uptime.
      No backend needed, works out of the box.

   2. proxyUrl = "https://sos-stats.YOURNAME.workers.dev/stats"
      Your own Cloudflare Worker (see /worker), fed by the Paper
      plugin (see /plugin). Gives you per-mode counts, TPS,
      real uptime percentage, live leaderboard and more.

   If every source fails, the site hides the numbers instead of
   inventing them. No fake players, ever.
   ============================================================ */

const SOS_CONFIG = {
  host: "sos.mcsh.gg",
  proxyUrl: "", // <-- paste your Worker URL here when it's deployed
  pollMs: 45000,
};

const SOS = {
  data: null, // last good payload
  el: (id) => document.getElementById(id),
};

/* ---------- Public status APIs (no backend required) ---------- */
async function fetchPublicStatus() {
  // mcsrvstat.us — fast, CORS-friendly, caches ~1 min
  try {
    const r = await fetch(`https://api.mcsrvstat.us/3/${SOS_CONFIG.host}`, {
      headers: { accept: "application/json" },
      cache: "no-store",
    });
    if (r.ok) {
      const d = await r.json();
      if (d.online) {
        return {
          online: d.players?.online ?? null,
          max: d.players?.max ?? null,
          version: d.version ?? null,
          source: "public",
        };
      }
      return { online: 0, max: d.players?.max ?? null, source: "public" };
    }
  } catch (_) {}

  // mcstatus.io — second opinion
  try {
    const r = await fetch(`https://api.mcstatus.io/v2/status/java/${SOS_CONFIG.host}`, {
      cache: "no-store",
    });
    if (r.ok) {
      const d = await r.json();
      return {
        online: d.online ? d.players?.online ?? null : 0,
        max: d.players?.max ?? null,
        version: d.version?.name_clean ?? null,
        source: "public",
      };
    }
  } catch (_) {}
  return null;
}

/* ---------- Your own Worker (per-mode counts, TPS, uptime) ---------- */
async function fetchProxyStatus() {
  if (!SOS_CONFIG.proxyUrl) return null;
  try {
    const r = await fetch(SOS_CONFIG.proxyUrl, { cache: "no-store" });
    if (!r.ok) return null;
    const d = await r.json();
    return { ...d, source: "proxy" };
  } catch (_) {
    return null;
  }
}

/* ---------- Rendering ---------- */
function renderUnknown() {
  // Never show 0 or a fake number when we simply don't know.
  SOS.el("heroOnline").textContent = "—";
  SOS.el("heroOnlineLabel").textContent = "server online";
  SOS.el("cardStatus").textContent = "Server online";
  SOS.el("cardPlayers").textContent = "—";
  SOS.el("cardMax").textContent = "—";
  SOS.el("playersPill").hidden = true;
  SOS.el("modeSplit").hidden = true;
  SOS.el("ctaLine").textContent = "Join the fight on SOS right now.";
  renderFeed(null);
}

function animateNumber(el, target) {
  if (!el) return;
  const start = performance.now();
  (function tick(now) {
    const p = Math.min(1, (now - start) / 900);
    el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(tick);
  })(start);
}

function renderStats(s) {
  const known = typeof s.online === "number";
  const capped = known && s.online > 0;

  // nav pill
  if (known && capped) {
    SOS.el("playersPill").hidden = false;
    SOS.el("navPlayers").textContent = s.online;
  } else {
    SOS.el("playersPill").hidden = true;
  }

  // hero stat
  if (known && capped) {
    animateNumber(SOS.el("heroOnline"), s.online);
    SOS.el("heroOnlineLabel").textContent = "players online";
  } else if (known) {
    SOS.el("heroOnline").textContent = "0";
    SOS.el("heroOnlineLabel").textContent = "players online";
  } else {
    SOS.el("heroOnline").textContent = "—";
    SOS.el("heroOnlineLabel").textContent = "server online";
  }

  // live card
  SOS.el("cardStatus").textContent = known ? "LIVE" : "Server online";
  SOS.el("cardPlayers").textContent = known ? s.online : "—";
  SOS.el("cardMax").textContent = s.max ? s.max : "—";
  const fill = SOS.el("meterFill");
  if (fill) fill.style.width = (known && s.max ? Math.min(100, Math.round((s.online / s.max) * 100)) : 0) + "%";

  // per-mode split — only when the plugin actually reports it
  const modes = s.modes || null;
  const split = SOS.el("modeSplit");
  if (modes && (typeof modes.sword === "number" || typeof modes.elytra === "number")) {
    split.hidden = false;
    SOS.el("swordCount").textContent = modes.sword ?? 0;
    SOS.el("elytraCount").textContent = modes.elytra ?? 0;
  } else {
    split.hidden = true;
  }

  // real uptime, if the Worker tracks it
  const up = s.uptime;
  if (up && typeof up.percent === "number") {
    SOS.el("heroUptime").textContent = up.percent.toFixed(1) + "%";
  } else {
    SOS.el("heroUptime").textContent = "24/7";
  }

  // CTA
  SOS.el("ctaLine").textContent =
    known && capped
      ? `Join ${s.online} players already fighting on SOS right now.`
      : "Join the fight on SOS right now.";

  renderFeed(s);
}

const MODE_FACTS = [
  '🗡️ <b>Sword Arena</b> — elytra disabled, blades only',
  '🪽 <b>Elytra FFA</b> — rockets + bow on sky maps',
  "⚔️ No teams, no safe zones",
  "🕒 Season resets on the 1st",
];

function renderFeed(s) {
  const feed = SOS.el("feed");
  if (!feed) return;
  const lines = [];

  if (s && typeof s.online === "number") {
    lines.push(`<b>${s.online}</b> player${s.online === 1 ? "" : "s"} online right now`);
  }
  if (s?.modes) {
    if (typeof s.modes.sword === "number") lines.push(`🗡️ Sword Arena: <b>${s.modes.sword}</b>`);
    if (typeof s.modes.elytra === "number") lines.push(`🪽 Elytra FFA: <b>${s.modes.elytra}</b>`);
  }
  if (s?.tps && s.tps > 0) {
    lines.push(`⚡ Server TPS: <b class="gold">${Number(s.tps).toFixed(1)}</b>`);
  }
  if (s?.version) lines.push(`🔧 Version: <b>${s.version}</b>`);

  // Top up with honest mode facts instead of invented players
  for (const fact of MODE_FACTS) {
    if (lines.length >= 4) break;
    if (!lines.includes(fact)) lines.push(fact);
  }

  feed.innerHTML = lines.slice(0, 4).map((l) => `<li>${l}</li>`).join("");
}

/* ---------- Polling ---------- */
async function refreshStats() {
  // 1) Your Worker (richest data)
  let data = await fetchProxyStatus();

  // 2) Public API fallback — total count only
  if (!data) {
    const pub = await fetchPublicStatus();
    if (pub) data = pub;
  }

  if (!data) {
    renderUnknown();
    return;
  }

  SOS.data = data;
  renderStats(data);
  window.SOS_LIVE = window.SOS_LIVE || {};
  window.SOS_LIVE.data = data;
  window.SOS_LIVE.boards = data.boards || null;
  window.dispatchEvent(new CustomEvent("sosstats", { detail: data }));
}

refreshStats();
setInterval(refreshStats, SOS_CONFIG.pollMs);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshStats();
});
