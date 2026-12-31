# SOS stats Worker (Cloudflare)

A ~200 line Cloudflare Worker that turns your Minecraft server into a data source
for the website. Free tier is plenty: this handles a few thousand requests a day.

```
Paper plugin ──POST /ingest (secret)──▶ Worker ──KV──▶ GET /stats ──▶ sos site
Uptime cron  ──every 5 min────────────▶ Worker ──KV──▶ (uptime %)
```

## What the website gets

| Field | Example | Comes from |
|---|---|---|
| `online` / `max` | `248` / `500` | plugin |
| `modes.sword` / `modes.elytra` | `142` / `106` | plugin (per-world counts) |
| `tps` | `19.98` | plugin |
| `uptime.percent` | `99.4` | cron checks, 30-day window |
| `boards` | top 10 per mode + K/D | plugin |
| `stale` | `true` when the plugin hasn't reported in 5 min | Worker |

`stale: true` returns zeroed stats so the site never advertises players who aren't there.

## Deploy

```bash
cd worker
npm install -g wrangler        # or use npx wrangler
wrangler login

# 1. create the KV namespace, copy the id into wrangler.toml
wrangler kv namespace create STATS

# 2. the shared secret the plugin must send
wrangler secret put INGEST_SECRET

# 3. ship it
wrangler deploy
```

You'll get a URL like:

```
https://sos-stats.YOUR-SUBDOMAIN.workers.dev
```

Then:

1. Put `https://sos-stats.YOUR-SUBDOMAIN.workers.dev/stats` into `proxyUrl` at the top of **`stats.js`**.
2. Put `https://sos-stats.YOUR-SUBDOMAIN.workers.dev/ingest` + the same secret into the plugin's `config.yml`.

## Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/stats` | none (public, CORS `*`) | website data, cached 20s |
| `POST` | `/ingest` | `x-sos-secret` header | plugin pushes a snapshot |
| `GET` | `/health` | none | `{"ok":true}` for uptime monitors |

## Security notes

- **Only `/ingest` is writeable** and it requires the secret. Rotate it with `wrangler secret put INGEST_SECRET` if it ever leaks.
- The public `/stats` endpoint exposes *only* the fields listed above — no IPs, no player UUIDs, no console.
- Payloads are capped at 8 KB and every field is clamped to a number before storage.
- If you want to lock it down further, add an IP allowlist for your server host in `fetch()`:

```js
const allowed = ["203.0.113.42"]; // your Minecraft host
if (!allowed.includes(request.headers.get("cf-connecting-ip"))) {
  return json({ error: "forbidden" }, 403);
}
```

## Local test

```bash
wrangler dev
curl -X POST localhost:8787/ingest \
  -H "x-sos-secret: test" -H "content-type: application/json" \
  -d '{"online":12,"max":100,"modes":{"sword":7,"elytra":5},"tps":19.9,"version":"1.21"}'
curl localhost:8787/stats
```
