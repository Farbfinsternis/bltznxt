---
id: plugin.bltzsteam.steamsetachievement
kind: command
title: SteamSetAchievement
symbol: SteamSetAchievement
category: plugins/steam
plugin: bltzsteam
summary: Unlocks an achievement. SteamStoreStats sends it
compat: new
see: [topic.steam.stats, plugin.bltzsteam.steamachievement, plugin.bltzsteam.steamstorestats]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamSetAchievement(name$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | String. Achievement API name. |

## Returns

1 if Steam accepts the unlock locally, otherwise 0. This changes player data. Call SteamStoreStats to submit the change and process its completion event.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If SteamSetAchievement(key$) Then SteamStoreStats
```
