---
id: plugin.bltzsteam.steamappid
kind: command
title: SteamAppID
symbol: SteamAppID
category: plugins/steam
plugin: bltzsteam
summary: The app ID of the game
compat: new
see: [topic.steam.setup, plugin.bltzsteam.steaminit, plugin.bltzsteam.steamowned]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamAppID()
```

## Returns

The numeric ID of the current application, or 0 without Steam. Check it before diagnosing unexpected achievements or cloud files.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamAppID()
```
