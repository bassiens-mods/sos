package org.bukkit;
import java.util.List;
import org.bukkit.entity.Player;
public interface World {
  String getName();
  List<Player> getPlayers();
}
