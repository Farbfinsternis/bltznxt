---
id: plugin.bltzsteam.steamsubmitscore
kind: command
title: SteamSubmitScore
symbol: SteamSubmitScore
category: plugins/steam
plugin: bltzsteam
summary: Sends a score, only a better one counts. force 1 = always
compat: new
see: [topic.steam.scores, plugin.bltzsteam.steamgetscores, plugin.bltzsteam.steamnextevent]
samples: [samples/steam/steam480_scores.bb]
---

## Syntax

```blitz
result% = SteamSubmitScore(board$,score[,force])
```

## Parameters

| Parameter | Description |
| --- | --- |
| board$ | String. Leaderboard API name. |
| score | Integer. Integer result to submit. |
| force | Integer. Use 1 to overwrite even a better score. Default is `0`. |

## Returns

1 when a submission starts, 0 if it cannot start. SteamEventScoreSent reports the new rank or 0 for an unchanged score. Force mode may replace a better result.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
asked = SteamSubmitScore("Feet Traveled",points)
```
