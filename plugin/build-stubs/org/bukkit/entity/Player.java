package org.bukkit.entity;
import org.bukkit.World;
import org.bukkit.command.CommandSender;
public interface Player extends Entity, CommandSender {
  String getName();
  World getWorld();
  Player getKiller();
}
