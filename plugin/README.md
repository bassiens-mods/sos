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

Requires **JDK 21+** and Maven (Minecraft 1.20.5+ runs on Java 21).

```bash
cd plugin
mvn package
```

Output: `plugin/target/SosStats-1.0.0.jar`

### Minecraft version

The plugin targets **Paper 1.21.11**. To move it to a different release, change one
line in `pom.xml`:

```xml
<paper.version>1.21.11-R0.1-SNAPSHOT</paper.version>
```

or without editing the file:

```bash
mvn package -Dpaper.version=1.21.11-R0.1-SNAPSHOT
```

If Maven can't resolve that snapshot, the version hasn't been published to
[repo.papermc.io](https://repo.papermc.io) yet — check the newest `1.21.x-R0.1-SNAPSHOT`
there and use that.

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
- Built against Paper API **1.21.11** (`api-version: '1.21'`), Java 21. TPS is read
  via the Paper API; on plain Spigot it simply reports 20.0.
