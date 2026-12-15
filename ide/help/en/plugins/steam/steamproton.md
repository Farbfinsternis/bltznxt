---
id: plugin.bltzsteam.steamproton
kind: command
title: SteamProton
symbol: SteamProton
category: plugins/steam
plugin: bltzsteam
summary: 1 if the Windows program runs on Linux through Proton
compat: new
see: [topic.steam.devices, plugin.bltzsteam.steamhardware]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamProton()
```

## Returns

1 if the Windows build is running through Proton and 0 otherwise. A native Linux build and an unavailable Steam interface can both return 0.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamProton()
```
