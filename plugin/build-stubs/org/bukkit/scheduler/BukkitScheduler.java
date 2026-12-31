package org.bukkit.scheduler;
import org.bukkit.plugin.Plugin;
public interface BukkitScheduler {
  BukkitTask runTaskTimerAsynchronously(Plugin plugin, Runnable task, long delay, long period);
}
