---
id: plugin.bltzsteam.steamstattype
kind: command
title: SteamStatType
symbol: SteamStatType
category: plugins/steam
plugin: bltzsteam
summary: 0 unknown, 1 integer, 2 float
compat: new
see: [topic.steam.stats, plugin.bltzsteam.steamstat, plugin.bltzsteam.steamstatfloat]
samples: [samples/steam/steam480_stats.bb]
---

## Syntax

```blitz
result% = SteamStatType(name$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | String. Stat API name. |

## Returns

0 for a missing or unreadable stat, 1 for an integer and 2 for a float. Use this to distinguish an actual zero from an unsuccessful read.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamStatType("NumGames")
```
