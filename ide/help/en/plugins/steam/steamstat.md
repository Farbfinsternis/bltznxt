---
id: plugin.bltzsteam.steamstat
kind: command
title: SteamStat
symbol: SteamStat
category: plugins/steam
plugin: bltzsteam
summary: Value of a stat as an integer
compat: new
see: [topic.steam.stats, plugin.bltzsteam.steamstattype, plugin.bltzsteam.steamstatfloat, plugin.bltzsteam.steamsetstat]
samples: [samples/steam/steam480_stats.bb]
---

## Syntax

```blitz
result% = SteamStat(name$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | String. Stat API name. |

## Returns

The integer stat value. Float stats are rounded to the nearest integer and clamped to the signed 32-bit range. An unknown stat yields 0.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamStat("NumGames")
```
