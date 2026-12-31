package org.bukkit.configuration;
import java.util.Set;
public interface ConfigurationSection {
  String getString(String path);
  String getString(String path, String def);
  int getInt(String path, int def);
  long getLong(String path, long def);
  boolean getBoolean(String path, boolean def);
  Set<String> getKeys(boolean deep);
  ConfigurationSection getConfigurationSection(String path);
}
