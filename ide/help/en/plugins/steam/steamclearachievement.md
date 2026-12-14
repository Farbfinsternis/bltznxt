---
id: plugin.bltzsteam.steamclearachievement
kind: command
title: SteamClearAchievement
symbol: SteamClearAchievement
category: plugins/steam
plugin: bltzsteam
summary: Locks an achievement again (for tests)
compat: new
see: [topic.steam.stats, plugin.bltzsteam.steamachievement, plugin.bltzsteam.steamstorestats]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamClearAchievement(name$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | String. Achievement API name. |

## Returns

1 if the request to lock the achievement again was accepted, otherwise 0. Use only on test data. Submit with SteamStoreStats if you intend to persist the change.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If testing Then changed = SteamClearAchievement(key$)
```
