# SOS — Diamond SMP FFA Server Website

A single-page advertising site for **SOS**, a Diamond SMP FFA Minecraft server with two game modes:

- **Sword Arena** — grounded, blade-only combat (elytra and rockets disabled server-side)
- **Elytra FFA** — airborne combat on floating sky maps

**Server IP:** `sos.mcsh.gg` (Java 1.20+ & Bedrock)

## Run it locally

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

Or just open `index.html` in a browser — no build step needed.

## Change the server IP

Edit one line at the top of `script.js`:

```js
const SERVER_IP = "sos.mcsh.gg";
```

Every IP shown on the page (hero, join buttons, footer, page title) updates automatically.

## Files

| File | What it is |
|---|---|
| `index.html` | Page structure — hero, game modes, maps, how-to-join, leaderboard, FAQ |
| `styles.css` | All styling (dark Minecraft theme, responsive) |
| `script.js` | Copy-IP button, mode leaderboard tabs, live player counter |
| `assets/logo-mark.png` | SOS logo, transparent background — nav, hero, footer |
| `assets/logo-new.png` | Original full-size logo source (kept for re-exports) |
| `assets/favicon.png` | Favicon (green SOS on dark rounded square) |
| `assets/hero.jpg` | Hero background artwork |
| `assets/sword-arena.jpg` | Sword Arena mode card image |
| `assets/arena.jpg` | Arena banner artwork |

## Swapping images

Drop a new file over `assets/hero.jpg` (top background), `assets/sword-arena.jpg` (Sword Arena card), `assets/arena.jpg` (Elytra FFA card) or `assets/logo-mark.png` (logo — keep it a transparent PNG). Keep the same filenames and nothing else needs changing.

## Notes

- Player count and leaderboard are demo data — swap in a real server-status API (e.g. `api.mcsrvstat.us`) in `script.js` when the server is live.
- Replace `assets/hero.jpg` / `assets/arena.jpg` with your own screenshots anytime.
