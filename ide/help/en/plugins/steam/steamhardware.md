---
id: plugin.bltzsteam.steamhardware
kind: command
title: SteamHardware
symbol: SteamHardware
category: plugins/steam
plugin: bltzsteam
summary: The Steam device (SteamHardware...), 0 on other computers
compat: new
see: [topic.steam.devices, plugin.bltzsteam.steamhardwareconfig, plugin.bltzsteam.steamproton]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamHardware()
```

## Returns

The device identifier, or 0 on other computers or without Steam. Compare it to a SteamHardware constant. For graphics defaults use the recommended configuration.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If SteamHardware() = SteamHardwareDeck Then Print "Deck"
```
