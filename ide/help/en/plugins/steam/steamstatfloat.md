---
id: plugin.bltzsteam.steamstatfloat
kind: command
title: SteamStatFloat
symbol: SteamStatFloat
category: plugins/steam
plugin: bltzsteam
summary: Value of a stat as a float
compat: new
see: [topic.steam.stats, plugin.bltzsteam.steamstattype, plugin.bltzsteam.steamsetstatfloat]
samples: [samples/steam/steam480_stats.bb]
---

## Syntax

```blitz
result# = SteamStatFloat(name$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | String. Stat API name. |

## Returns

The floating-point stat value. Integer stats are converted to float. An unknown stat yields zero. Check the type if precision matters.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
distance# = SteamStatFloat("FeetTraveled")
```
