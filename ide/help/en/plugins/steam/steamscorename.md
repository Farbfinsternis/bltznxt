---
id: plugin.bltzsteam.steamscorename
kind: command
title: SteamScoreName
symbol: SteamScoreName
category: plugins/steam
plugin: bltzsteam
summary: Name of the player with this score
compat: new
see: [topic.steam.scores, plugin.bltzsteam.steamscorecount, plugin.bltzsteam.steamscoreuserid]
samples: [samples/steam/steam480_scores.bb]
---

## Syntax

```blitz
result$ = SteamScoreName(index)
```

## Parameters

| Parameter | Description |
| --- | --- |
| index | Integer. Zero-based row in the current download. |

## Returns

The persona name for a row of the current event, or an empty string if unavailable. Use the player ID when names are ambiguous.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamScoreName(i)
```
