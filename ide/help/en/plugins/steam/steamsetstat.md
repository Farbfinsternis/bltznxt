---
id: plugin.bltzsteam.steamsetstat
kind: command
title: SteamSetStat
symbol: SteamSetStat
category: plugins/steam
plugin: bltzsteam
summary: Sets a stat, 0 if Steam refuses. SteamStoreStats sends it
compat: new
see: [topic.steam.stats, plugin.bltzsteam.steamstattype, plugin.bltzsteam.steamsetstatfloat, plugin.bltzsteam.steamstorestats]
samples: [samples/steam/steam480_stats.bb]
---

## Syntax

```blitz
result% = SteamSetStat(name$,value)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | String. Stat API name. |
| value | Integer. New absolute value of the stat. |

## Returns

1 if the local change was accepted, otherwise 0. Integer input also works for a float stat. A stat configured to increase only can reject a lower value. Submit changes with SteamStoreStats.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
ok = SteamSetStat("NumGames",games + 1)
```
