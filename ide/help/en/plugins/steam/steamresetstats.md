---
id: plugin.bltzsteam.steamresetstats
kind: command
title: SteamResetStats
symbol: SteamResetStats
category: plugins/steam
plugin: bltzsteam
summary: Sets all stats back, with 1 also the achievements (for tests)
compat: new
see: [topic.steam.stats, plugin.bltzsteam.steamstorestats, plugin.bltzsteam.steamclearachievement]
samples: [samples/steam/steam480_stats.bb]
---

## Syntax

```blitz
result% = SteamResetStats([achievements])
```

## Parameters

| Parameter | Description |
| --- | --- |
| achievements | Integer. Use 1 to reset achievements too. Default is `0`. |

## Returns

1 when the reset request succeeds, otherwise 0. This affects every stat for the current player and can also clear achievements. Restrict it to a disposable test account and app.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If testing Then resetOK = SteamResetStats(0)
```
