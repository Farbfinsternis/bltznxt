---
id: plugin.bltzsteam.steamscorecount
kind: command
title: SteamScoreCount
symbol: SteamScoreCount
category: plugins/steam
plugin: bltzsteam
summary: Number of scores that came with the current event
compat: new
see: [topic.steam.scores, plugin.bltzsteam.steamgetscores, plugin.bltzsteam.steamscorerank, plugin.bltzsteam.steamscorevalue]
samples: [samples/steam/steam480_scores.bb]
---

## Syntax

```blitz
result% = SteamScoreCount()
```

## Returns

The number of rows attached to the current SteamEventScores event. Returns 0 outside a result event. Read indices 0 through count minus one before polling again.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamScoreCount()
```
