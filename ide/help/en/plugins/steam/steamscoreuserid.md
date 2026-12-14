---
id: plugin.bltzsteam.steamscoreuserid
kind: command
title: SteamScoreUserID
symbol: SteamScoreUserID
category: plugins/steam
plugin: bltzsteam
summary: Steam ID of the player with this score
compat: new
see: [topic.steam.scores, plugin.bltzsteam.steamscorename, plugin.bltzsteam.steamuserid]
samples: [samples/steam/steam480_scores.bb]
---

## Syntax

```blitz
result$ = SteamScoreUserID(index)
```

## Parameters

| Parameter | Description |
| --- | --- |
| index | Integer. Zero-based row in the current download. |

## Returns

The player’s 64-bit Steam ID as decimal text, or an empty string for an invalid index. Keep it as a string.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
id$ = SteamScoreUserID(i)
```
