package org.bukkit;
import java.util.Collection;
import java.util.List;
import org.bukkit.entity.Player;
import org.bukkit.scheduler.BukkitScheduler;
public final class Bukkit {
  public static List<World> getWorlds() { return null; }
  public static Collection<? extends Player> getOnlinePlayers() { return null; }
  public static int getMaxPlayers() { return 0; }
  public static String getVersion() { return ""; }
  public static double[] getTPS() { return new double[0]; }
  public static Server getServer() { return null; }
  public static BukkitScheduler getScheduler() { return null; }
}
