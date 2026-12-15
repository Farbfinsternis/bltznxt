---
id: plugin.bltzsteam.steambigpicture
kind: command
title: SteamBigPicture
symbol: SteamBigPicture
category: plugins/steam
plugin: bltzsteam
summary: 1 if Steam is in Big Picture mode
compat: new
see: [topic.steam.devices, plugin.bltzsteam.steamhardware, plugin.bltzsteam.steamkeyboard]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamBigPicture()
```

## Returns

1 if the Steam client is in Big Picture mode, otherwise 0. This can guide controller-friendly menus independently of the physical device.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamBigPicture()
```
