---
id: plugin.bltzsteam.steameventachievement
kind: constant
title: SteamEventAchievement
symbol: SteamEventAchievement
category: plugins/steam
plugin: bltzsteam
summary: An achievement update was stored.
see: [topic.steam.events, plugin.bltzsteam.steamnextevent, plugin.bltzsteam.steameventvalue, plugin.bltzsteam.steameventtext]
---

## Value

`Const SteamEventAchievement = 4`

## Usage

An achievement update was stored. Text gives its API name. Value 0 denotes an unlock and a positive value reports progress. Compare the result of SteamNextEvent before polling again.
