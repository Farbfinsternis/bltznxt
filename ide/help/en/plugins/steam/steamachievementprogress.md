---
id: plugin.bltzsteam.steamachievementprogress
kind: command
title: SteamAchievementProgress
symbol: SteamAchievementProgress
category: plugins/steam
plugin: bltzsteam
summary: Shows "value of max" to the player. does not unlock
compat: new
see: [topic.steam.stats, plugin.bltzsteam.steamsetachievement, plugin.bltzsteam.steamsetstat]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamAchievementProgress(name$,value,max)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | String. Achievement API name. |
| value | Integer. Progress greater than zero and below max. |
| max | Integer. Target for completion. |

## Returns

1 if Steam accepts a progress notice. Requires a value above 0 and below max. This neither unlocks the achievement nor stores a progress counter.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
shown = SteamAchievementProgress(key$,3,10)
```
