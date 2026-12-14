---
id: plugin.bltzsteam.steamachievementcount
kind: command
title: SteamAchievementCount
symbol: SteamAchievementCount
category: plugins/steam
plugin: bltzsteam
summary: Number of achievements
compat: new
see: [topic.steam.stats, plugin.bltzsteam.steamachievementname]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamAchievementCount()
```

## Returns

The number of achievements exposed by this app. Iterate from 0 through count minus one and use SteamAchievementName to get each API key.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamAchievementCount()
```
