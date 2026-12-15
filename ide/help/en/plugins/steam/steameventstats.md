---
id: plugin.bltzsteam.steameventstats
kind: constant
title: SteamEventStats
symbol: SteamEventStats
category: plugins/steam
plugin: bltzsteam
summary: User statistics arrived.
see: [topic.steam.events, plugin.bltzsteam.steamnextevent, plugin.bltzsteam.steameventvalue, plugin.bltzsteam.steameventtext]
---

## Value

`Const SteamEventStats = 2`

## Usage

User statistics arrived. Value is the Steam result code, with 1 for success. Compare the result of SteamNextEvent before polling again.
