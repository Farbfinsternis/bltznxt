---
id: plugin.bltzsteam.steamachievement
kind: command
title: SteamAchievement
symbol: SteamAchievement
category: plugins/steam
plugin: bltzsteam
summary: 1 unlocked, 0 locked, -1 unknown
compat: new
see: [topic.steam.stats, plugin.bltzsteam.steamsetachievement, plugin.bltzsteam.steamachievementprogress]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamAchievement(name$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | String. Achievement API name. |

## Returns

1 if unlocked, 0 if locked and -1 if the key is unknown or Steam cannot read it. Compare explicitly with 1 because -1 also tests true in a condition.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If SteamAchievement(key$) = 1 Then Print "Unlocked"
```
