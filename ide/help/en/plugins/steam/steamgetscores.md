---
id: plugin.bltzsteam.steamgetscores
kind: command
title: SteamGetScores
symbol: SteamGetScores
category: plugins/steam
plugin: bltzsteam
summary: Asks for scores (SteamScores...). they come with SteamEventScores
compat: new
see: [topic.steam.scores, plugin.bltzsteam.steamscorecount, plugin.bltzsteam.steamnextevent, plugin.bltzsteam.steameventvalue]
samples: [samples/steam/steam480_scores.bb]
---

## Syntax

```blitz
result% = SteamGetScores(board$[,mode][,count][,start])
```

## Parameters

| Parameter | Description |
| --- | --- |
| board$ | String. Leaderboard API name. |
| mode | Integer. SteamScoresTop, SteamScoresAround or SteamScoresFriends. Default is `0`. |
| count | Integer. Requested rows, limited to 1 through 1000. Default is `10`. |
| start | Integer. First global rank for SteamScoresTop, starting at 1. Default is `1`. |

## Returns

1 when a request starts, 0 if it cannot start. An invalid mode raises a runtime error. Read rows during SteamEventScores. The result count may differ from the requested count.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
asked = SteamGetScores("Feet Traveled",SteamScoresTop,5,1)
```
