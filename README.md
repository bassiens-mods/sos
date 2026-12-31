# SOS — Diamond SMP FFA Server Website

A single-page advertising site for **SOS**, a Diamond SMP FFA Minecraft server with two game modes:

- **Sword Arena** — grounded, blade-only combat (elytra and rockets disabled server-side)
- **Elytra FFA** — airborne combat on floating sky maps

**Server IP:** `sos.mcsh.gg` (Java 1.21+ & Bedrock)

## Run it locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

No build step, no dependencies. Plain HTML/CSS/JS.

## Live stats — no more fake numbers

The site shows **real** player counts. Three levels, pick how far you want to go:

| Setup | What you get |
|---|---|
| **Nothing** (default) | Total players online via public status APIs. Works immediately |
| **Cloudflare Worker** (`worker/`) | + real uptime %, cached stats, safe ingest endpoint |
| **Worker + plugin** (`worker/` + `plugin/`) | + per-mode counts (Sword vs Elytra), TPS, live leaderboards |

```
Paper plugin ──POST /ingest (secret)──▶ Worker ──KV──▶ GET /stats ──▶ stats.js ──▶ the page
Uptime cron  ──every 5 min────────────▶ Worker ──KV──▶ (30-day uptime %)
```

**If every source fails, the site hides the numbers.** It never invents players.
`stats.js` shows "—" and a mode fact list instead of a fake count.

### Turn on the full pipeline

1. Deploy the Worker → [`worker/README.md`](worker/README.md)
2. Paste its `/stats` URL into `proxyUrl` at the top of **`stats.js`**
3. Build + install the plugin → [`plugin/README.md`](plugin/README.md)

## Change the server IP

One line at the top of `script.js`:

```js
const SERVER_IP = "sos.mcsh.gg";
```

Every IP on the page (hero, buttons, footer, page title) updates automatically.

## Files

| File | What it is |
|---|---|
| `index.html` | Page structure — hero, game modes, maps, how-to-join, leaderboard, FAQ |
| `styles.css` | All styling (dark Minecraft theme, gold = Sword, cyan = Elytra) |
| `stats.js` | Live data layer — Worker + public API fallback, honest "unknown" states |
| `script.js` | UI — copy IP, nav, counters, scroll reveal, leaderboard |
| `worker/` | Cloudflare Worker: `/ingest`, `/stats`, uptime cron |
| `plugin/` | Paper plugin: pushes real per-mode numbers + leaderboards |
| `plugin/dist/SosStats-1.0.0.jar` | **Ready-to-use plugin jar** (Java 21, Paper 1.21.11) |
| `tests/smoke.cjs` | jsdom smoke test for the live-stats wiring |
| `assets/` | Logo, favicon, hero + mode artwork |

## Building the plugin jar

The prebuilt jar lives in `plugin/dist/SosStats-1.0.0.jar`. To rebuild:

```bash
cd plugin && mvn package          # official build against paper-api
```

Or without Maven:

```bash
./plugin/build-offline.sh /path/to/ecj.jar
```

### Automatic builds (GitHub Actions)

`.github/workflows/build-jar.yml` runs on every push to `main` and every PR:

1. builds with **Maven** against `paper-api` 1.21.11 on JDK 21
2. if that fails (version not published yet), falls back to the **ECJ offline build**
3. verifies the jar — required entries, `api-version: '1.21'`, `version: 1.0.0`, **bytecode major 65**
4. uploads `SosStats-1.0.0.jar` as a downloadable artifact

Push a tag to also publish a GitHub Release with the jar attached:

```bash
git tag v1.0.0 && git push origin v1.0.0
```

## Tests

```bash
npm i -D jsdom
node tests/smoke.cjs
```

Covers three cases: Worker returns data, everything unreachable, public-API fallback.

## Notes

- Leaderboard falls back to clearly-labelled **sample data** until the plugin feeds it real boards.
- Map names in the Maps section are placeholders — swap for your real ones.
- Images are AI-generated placeholders — replace with real screenshots.
