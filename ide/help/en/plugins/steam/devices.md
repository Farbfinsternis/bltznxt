---
id: topic.steam.devices
kind: topic
title: Steam hardware and keyboard
category: plugins/steam
summary: Choose graphics defaults, handle controller input and clear rich presence.
see: [plugin.bltzsteam.steamhardware, plugin.bltzsteam.steamhardwareconfig, plugin.bltzsteam.steamproton, plugin.bltzsteam.steambigpicture, plugin.bltzsteam.steamkeyboard, plugin.bltzsteam.steamhidekeyboard, plugin.bltzsteam.steamsetpresence, plugin.bltzsteam.steamclearpresence, topic.steam.events]
samples: [samples/steam/steam480.bb]
---

## Offer defaults

After initialization, use SteamHardware for a device name and SteamHardwareConfig for the recommended preset. Preserve the player's settings on unknown devices.

```blitz
If SteamHardware() = SteamHardwareDeck Then Print "Steam Deck"
If SteamHardwareConfig() = SteamConfigLow Then Print "Suggest low detail"
```

## Enter text

Pass the focused field rectangle to SteamKeyboard. Continue to accept ordinary keyboard input if it returns zero. SteamEventKeyboard reports dismissal. Read entered characters through the game's normal input path.

## Update friends

SteamSetPresence can expose status text to friends. Clear obsolete keys on leaving a lobby. Avoid including private information.

## Sample

See `samples/steam/steam480.bb` in the BLTZNXT source tree.
