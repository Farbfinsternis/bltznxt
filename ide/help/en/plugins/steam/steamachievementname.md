---
id: plugin.bltzsteam.steamachievementname
kind: command
title: SteamAchievementName
symbol: SteamAchievementName
category: plugins/steam
plugin: bltzsteam
summary: API name of an achievement, from 0
compat: new
see: [topic.steam.stats, plugin.bltzsteam.steamachievementcount, plugin.bltzsteam.steamachievementtitle, plugin.bltzsteam.steamachievement]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result$ = SteamAchievementName(index)
```

## Parameters

| Parameter | Description |
| --- | --- |
| index | Integer. Zero-based achievement number. |

## Returns

The API key at the supplied zero-based position. Use this key for queries and updates. The localized title is display text only.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If SteamAchievementCount() > 0 Then Print SteamAchievementName(0)
```
