---
id: plugin.bltzsteam.steamscorerank
kind: command
title: SteamScoreRank
symbol: SteamScoreRank
category: plugins/steam
plugin: bltzsteam
summary: Rank of a score of the current event, index from 0
compat: new
see: [topic.steam.scores, plugin.bltzsteam.steamscorecount, plugin.bltzsteam.steamscorevalue]
samples: [samples/steam/steam480_scores.bb]
---

## Syntax

```blitz
result% = SteamScoreRank(index)
```

## Parameters

| Parameter | Description |
| --- | --- |
| index | Integer. Zero-based row in the current download. |

## Returns

The global rank of a downloaded row. Index 0 is the first returned row and may have a rank greater than one. Invalid indices return 0.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamScoreRank(i)
```
