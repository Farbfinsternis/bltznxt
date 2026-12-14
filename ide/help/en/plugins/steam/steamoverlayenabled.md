---
id: plugin.bltzsteam.steamoverlayenabled
kind: command
title: SteamOverlayEnabled
symbol: SteamOverlayEnabled
category: plugins/steam
plugin: bltzsteam
summary: 1 once the overlay has hooked the window
compat: new
see: [topic.steam.setup, plugin.bltzsteam.steamoverlay, plugin.bltzsteam.steamnextevent]
samples: [samples/steam/steam480_overlay.bb]
---

## Syntax

```blitz
result% = SteamOverlayEnabled()
```

## Returns

1 once the Steam overlay is available for the game window. Initialization can succeed before the overlay attaches. Check again on later frames.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If SteamOverlayEnabled() Then SteamOverlay "friends"
```
