---
id: plugin.bltzsteam.steamscoreplayers
kind: command
title: SteamScorePlayers
symbol: SteamScorePlayers
category: plugins/steam
plugin: bltzsteam
summary: Players on a leaderboard, known after its first event
compat: new
see: [topic.steam.scores, plugin.bltzsteam.steamgetscores, plugin.bltzsteam.steamscorecount]
samples: [samples/steam/steam480_scores.bb]
---

## Syntax

```blitz
result% = SteamScorePlayers(board$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| board$ | String. Leaderboard API name. |

## Returns

The total entry count for a board whose handle is already known. A result of 0 before its first answer does not imply the board is empty.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamScorePlayers("Feet Traveled")
```
