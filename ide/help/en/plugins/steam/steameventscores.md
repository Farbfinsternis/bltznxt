---
id: plugin.bltzsteam.steameventscores
kind: constant
title: SteamEventScores
symbol: SteamEventScores
category: plugins/steam
plugin: bltzsteam
summary: A leaderboard download completed.
see: [topic.steam.events, plugin.bltzsteam.steamnextevent, plugin.bltzsteam.steameventvalue, plugin.bltzsteam.steameventtext]
---

## Value

`Const SteamEventScores = 7`

## Usage

A leaderboard download completed. Text is the board name. Value is the row count, -1 for an unknown board or -2 for a failed request. Compare the result of SteamNextEvent before polling again.
