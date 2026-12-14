---
id: plugin.bltzsteam.steameventscoresent
kind: constant
title: SteamEventScoreSent
symbol: SteamEventScoreSent
category: plugins/steam
plugin: bltzsteam
summary: A score submission completed.
see: [topic.steam.events, plugin.bltzsteam.steamnextevent, plugin.bltzsteam.steameventvalue, plugin.bltzsteam.steameventtext]
---

## Value

`Const SteamEventScoreSent = 8`

## Usage

A score submission completed. Text is the board name. Value is the new rank, 0 if unchanged, -1 for an unknown board or -2 on failure. Compare the result of SteamNextEvent before polling again.
