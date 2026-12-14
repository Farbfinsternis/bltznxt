---
id: plugin.bltzsteam.steameventtext
kind: command
title: SteamEventText
symbol: SteamEventText
category: plugins/steam
plugin: bltzsteam
summary: Text of the current event
compat: new
see: [topic.steam.events, plugin.bltzsteam.steamnextevent, plugin.bltzsteam.steameventvalue]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result$ = SteamEventText()
```

## Returns

The current achievement key or leaderboard name for events carrying text. Other events return an empty string. Save the text before polling again.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If ev = SteamEventScores Then Print SteamEventText()
```
