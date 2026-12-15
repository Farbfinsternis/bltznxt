---
id: plugin.bltzsteam.steamsetstatfloat
kind: command
title: SteamSetStatFloat
symbol: SteamSetStatFloat
category: plugins/steam
plugin: bltzsteam
summary: Sets a float stat, 0 if Steam refuses
compat: new
see: [topic.steam.stats, plugin.bltzsteam.steamstattype, plugin.bltzsteam.steamsetstat, plugin.bltzsteam.steamstorestats]
samples: [samples/steam/steam480_stats.bb]
---

## Syntax

```blitz
result% = SteamSetStatFloat(name$,value#)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | String. Stat API name. |
| value# | Float. New absolute value of the stat. |

## Returns

1 if the float stat accepted the value, otherwise 0. Integer stats reject float writes. Submit accepted changes with SteamStoreStats.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
ok = SteamSetStatFloat("FeetTraveled",distance#)
```
