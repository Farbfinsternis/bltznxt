---
id: plugin.bltzsteam.steamscorevalue
kind: command
title: SteamScoreValue
symbol: SteamScoreValue
category: plugins/steam
plugin: bltzsteam
summary: The score itself
compat: new
see: [topic.steam.scores, plugin.bltzsteam.steamscorecount, plugin.bltzsteam.steamscorerank]
samples: [samples/steam/steam480_scores.bb]
---

## Syntax

```blitz
result% = SteamScoreValue(index)
```

## Parameters

| Parameter | Description |
| --- | --- |
| index | Integer. Zero-based row in the current download. |

## Returns

The integer score for a row of the current event. An invalid index returns 0, which can also be a valid score. Check the row count first.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamScoreValue(i)
```
