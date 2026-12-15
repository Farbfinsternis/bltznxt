---
id: plugin.bltzsteam.steamhardwareconfig
kind: command
title: SteamHardwareConfig
symbol: SteamHardwareConfig
category: plugins/steam
plugin: bltzsteam
summary: Suggested graphics settings (SteamConfig...), 0 if none
compat: new
see: [topic.steam.devices, plugin.bltzsteam.steamhardware, plugin.bltzsteam.steambigpicture]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamHardwareConfig()
```

## Returns

The recommended graphics configuration, or 0 if unavailable. Compare it with SteamConfig constants and keep a fallback for new values. Let players override the preset.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
preset = SteamHardwareConfig()
```
