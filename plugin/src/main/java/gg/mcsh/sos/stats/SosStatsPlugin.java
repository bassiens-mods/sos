package gg.mcsh.sos.stats;

import org.bukkit.Bukkit;
import org.bukkit.World;
import org.bukkit.configuration.ConfigurationSection;
import org.bukkit.entity.Player;
import org.bukkit.event.EventHandler;
import org.bukkit.event.EventPriority;
import org.bukkit.event.Listener;
import org.bukkit.event.entity.PlayerDeathEvent;
import org.bukkit.plugin.java.JavaPlugin;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * SosStats — pushes live server numbers to the SOS website.
 *
 * Sends every {@code interval-seconds}:
 *   online, max, per-mode counts, TPS, uptime, version,
 *   and leaderboards (kills per mode + K/D) tracked from deaths.
 *
 * The Worker (see /worker) stores the snapshot; the site reads it.
 */
public final class SosStatsPlugin extends JavaPlugin implements Listener {

    private final Map<String, String> worldMode = new HashMap<>();
    private final Map<String, Tally> tallies = new ConcurrentHashMap<>();

    private HttpClient http;
    private String apiUrl;
    private String secret;
    private long startedAt;

    @Override
    public void onEnable() {
        saveDefaultConfig();
        loadSettings();
        registerCommand();
        startedAt = System.currentTimeMillis();

        if (apiUrl.isEmpty() || apiUrl.contains("REPLACE_WITH_YOUR")) {
            getLogger().warning("No api-url set — nothing will be pushed.");
            getLogger().warning("Edit plugins/SosStats/config.yml then /sosstats reload");
            return;
        }
        if (secret.isEmpty() || secret.contains("REPLACE_WITH_YOUR")) {
            getLogger().warning("No ingest secret set — the Worker will reject pushes with 401.");
        }

        http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        getServer().getPluginManager().registerEvents(this, this);

        long seconds = Math.max(15L, getConfig().getLong("interval-seconds", 60L));
        Bukkit.getScheduler().runTaskTimerAsynchronously(this, this::push, 60L, seconds * 20L);

        getLogger().info("SosStats pushing to " + apiUrl + " every " + seconds + "s");

    }

    private void registerCommand() {
        if (getCommand("sosstats") == null) return;
        getCommand("sosstats").setExecutor((sender, command, label, args) -> {
            if (args.length > 0 && args[0].equalsIgnoreCase("reload")) {
                reloadConfig();
                loadSettings();
                sender.sendMessage("\u00a7a[SosStats] Config reloaded \u2014 pushing to " + apiUrl);
            } else {
                sender.sendMessage("\u00a7a[SosStats] endpoint: \u00a7f" + (apiUrl.isEmpty() ? "not configured" : apiUrl));
                sender.sendMessage("\u00a7a[SosStats] players tracked: \u00a7f" + tallies.size()
                        + " \u00a77| uptime: \u00a7f" + ((System.currentTimeMillis() - startedAt) / 1000L) + "s");
            }
            return true;
        });
    }

    /** Reads config into fields (used on enable and on /sosstats reload). */
    private void loadSettings() {
        apiUrl = getConfig().getString("api-url", "").trim();
        secret = getConfig().getString("secret", "").trim();
        worldMode.clear();

        ConfigurationSection modes = getConfig().getConfigurationSection("mode-worlds");
        if (modes != null) {
            for (String world : modes.getKeys(false)) {
                worldMode.put(world.toLowerCase(Locale.ROOT), modes.getString(world, "other"));
            }
        }
    }

    /* ------------------------------------------------------------------ */
    /*  Push                                                               */
    /* ------------------------------------------------------------------ */

    private void push() {
        if (http == null) return;
        try {
            HttpRequest request = HttpRequest.newBuilder(URI.create(apiUrl))
                    .timeout(Duration.ofSeconds(8))
                    .header("content-type", "application/json")
                    .header("x-sos-secret", secret)
                    .POST(HttpRequest.BodyPublishers.ofString(buildPayload()))
                    .build();

            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() >= 300) {
                getLogger().warning("Push rejected (" + response.statusCode() + "): " + response.body());
            } else if (getConfig().getBoolean("debug", false)) {
                getLogger().info("Push ok: " + response.body());
            }
        } catch (Exception e) {
            getLogger().warning("Push failed: " + e.getClass().getSimpleName() + " — " + e.getMessage());
        }
    }

    private String buildPayload() {
        Map<String, Integer> modes = new HashMap<>();
        modes.put("sword", 0);
        modes.put("elytra", 0);

        Map<String, Integer> worlds = new HashMap<>();
        for (World world : Bukkit.getWorlds()) {
            int count = world.getPlayers().size();
            worlds.put(world.getName(), count);
            String mode = worldMode.get(world.getName().toLowerCase(Locale.ROOT));
            if (mode != null) {
                modes.merge(mode, count, Integer::sum);
            }
        }

        double tps = 20.0;
        try {
            double[] recent = Bukkit.getTPS();
            if (recent.length > 0) tps = recent[0];
        } catch (Throwable ignored) {
            // Spigot / Folia fallback — leave TPS at 20
        }

        long uptimeSeconds = (System.currentTimeMillis() - startedAt) / 1000L;

        return "{"
                + "\"online\":" + Bukkit.getOnlinePlayers().size() + ","
                + "\"max\":" + Bukkit.getMaxPlayers() + ","
                + "\"modes\":{"
                + "\"sword\":" + modes.getOrDefault("sword", 0) + ","
                + "\"elytra\":" + modes.getOrDefault("elytra", 0) + "},"
                + "\"tps\":" + String.format(Locale.ROOT, "%.2f", tps) + ","
                + "\"uptimeSeconds\":" + uptimeSeconds + ","
                + "\"version\":\"" + escape(Bukkit.getVersion()) + "\","
                + "\"worlds\":" + intMapJson(worlds) + ","
                + "\"boards\":" + boardsJson()
                + "}";
    }

    /* ------------------------------------------------------------------ */
    /*  Leaderboards                                                       */
    /* ------------------------------------------------------------------ */

    @EventHandler(priority = EventPriority.MONITOR, ignoreCancelled = true)
    public void onDeath(PlayerDeathEvent event) {
        Player victim = event.getEntity();
        String mode = worldMode.getOrDefault(victim.getWorld().getName().toLowerCase(Locale.ROOT), "other");

        Tally vTally = tallies.computeIfAbsent(victim.getName(), k -> new Tally());
        vTally.deathsAll++;
        if ("sword".equals(mode)) vTally.deathsSword++;
        if ("elytra".equals(mode)) vTally.deathsElytra++;

        Player killer = victim.getKiller();
        if (killer != null && !killer.equals(victim)) {
            Tally kTally = tallies.computeIfAbsent(killer.getName(), k -> new Tally());
            kTally.killsAll++;
            if ("sword".equals(mode)) kTally.killsSword++;
            if ("elytra".equals(mode)) kTally.killsElytra++;
        }
    }

    private String boardsJson() {
        return "{"
                + "\"sword\":" + topJson(t -> t.killsSword, "Sword") + ","
                + "\"elytra\":" + topJson(t -> t.killsElytra, "Elytra") + ","
                + "\"kd\":" + topJson(t -> t.killsAll, "Mixed")
                + "}";
    }

    private String topJson(java.util.function.ToIntFunction<Tally> value, String label) {
        int limit = getConfig().getInt("leaderboard-size", 8);

        List<Map.Entry<String, Tally>> entries = new ArrayList<>(tallies.entrySet());
        entries.removeIf(e -> value.applyAsInt(e.getValue()) <= 0);
        entries.sort(Comparator.comparingInt((Map.Entry<String, Tally> e) -> value.applyAsInt(e.getValue())).reversed());

        StringBuilder sb = new StringBuilder("[");
        int written = 0;
        for (Map.Entry<String, Tally> entry : entries) {
            if (written >= limit) break;
            if (written > 0) sb.append(',');
            Tally t = entry.getValue();
            sb.append("{\"name\":\"").append(escape(entry.getKey())).append("\",")
                    .append("\"mode\":\"").append(label).append("\",")
                    .append("\"value\":").append(value.applyAsInt(t)).append(',')
                    .append("\"kd\":\"").append(String.format(Locale.ROOT, "%.2f", t.kd())).append("\"}");
            written++;
        }
        return sb.append(']').toString();
    }

    private static String intMapJson(Map<String, Integer> map) {
        StringBuilder sb = new StringBuilder("{");
        boolean first = true;
        for (Map.Entry<String, Integer> e : map.entrySet()) {
            if (!first) sb.append(',');
            sb.append('"').append(escape(e.getKey())).append("\":").append(e.getValue());
            first = false;
        }
        return sb.append('}').toString();
    }

    private static String escape(String raw) {
        if (raw == null) return "";
        StringBuilder sb = new StringBuilder(raw.length() + 8);
        for (char c : raw.toCharArray()) {
            switch (c) {
                case '"' -> sb.append("\\\"");
                case '\\' -> sb.append("\\\\");
                case '\n' -> sb.append("\\n");
                case '\r' -> sb.append("\\r");
                case '\t' -> sb.append("\\t");
                default -> {
                    if (c < 0x20) sb.append(String.format(Locale.ROOT, "\\u%04x", (int) c));
                    else sb.append(c);
                }
            }
        }
        return sb.toString();
    }

    /** Per-player kill/death counters. Resets on restart — wire to your DB for persistence. */
    private static final class Tally {
        int killsAll, killsSword, killsElytra;
        int deathsAll, deathsSword, deathsElytra;

        double kd() {
            return deathsAll == 0 ? killsAll : (double) killsAll / deathsAll;
        }
    }
}
