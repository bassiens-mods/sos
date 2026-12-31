# SosStats — Paper plugin

Pushes real numbers from the Minecraft server to the SOS website:

- total players online / max
- **per-mode counts** (`sword`, `elytra`) based on which world each player is in
- TPS, uptime, server version
- kill leaderboards per mode + K/D, tracked from player deaths

No database, no dependencies — it just POSTs JSON to a Cloudflare Worker every 60s.

> Without this plugin the site still works: `stats.js` falls back to public
> Minecraft status APIs and shows the **total** count only (no mode split).

## Build

Requires **JDK 17+** and Maven.

```bash
cd plugin
mvn package
```

Output: `plugin/target/SosStats-1.0.0.jar`

## Install

1. Drop the jar in `plugins/`
2. Start the server once to generate `plugins/SosStats/config.yml`
3. Edit it:

```yaml
api-url: "https://sos-stats.YOUR-SUBDOMAIN.workers.dev/ingest"
secret: "the-same-secret-you-set-with-wrangler"
mode-worlds:
  sword_arena: sword
  colosseum: sword
  skyfall: elytra
  cloudwar: elytra
```

4. `/sosstats reload` — no restart needed

## Commands

| Command | Permission | What it does |
|---|---|---|
| `/sosstats` | `sosstats.admin` | Show endpoint, tracked players, uptime |
| `/sosstats reload` | `sosstats.admin` | Re-read config.yml |

## How the mode split works

Every push, the plugin walks all loaded worlds and counts players in each.
Any world listed under `mode-worlds` is added to that mode's total, so:

```yaml
mode-worlds:
  sword_arena: sword    # players in world "sword_arena" count as Sword Arena
  skyfall: elytra       # players in world "skyfall" count as Elytra FFA
```

Players in worlds that aren't listed still count toward `online`, they just
don't appear in a mode. Rename these to match your actual world names — check
with `/worlds` or your `bukkit.yml`.

## Important notes

- **Kill stats are in memory** and reset on server restart. If you want them to
  survive restarts, replace the `Tally` map with your existing stats plugin
  (or a database) — the JSON shape the website expects is tiny:
  `[{name, mode, value, kd}, ...]`.
- Bossbar/MOTD are untouched; the plugin only reads data.
- Works on Paper/Purpur 1.20+. TPS is read via the Paper API; on Spigot it
  simply reports 20.0.
