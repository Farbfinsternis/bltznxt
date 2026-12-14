---
id: plugin.bltzsteam.steameventdlc
kind: constant
title: SteamEventDLC
symbol: SteamEventDLC
category: plugins/steam
plugin: bltzsteam
summary: DLC installation finished.
see: [topic.steam.events, plugin.bltzsteam.steamnextevent, plugin.bltzsteam.steameventvalue, plugin.bltzsteam.steameventtext]
---

## Value

`Const SteamEventDLC = 6`

## Usage

DLC installation finished. Value is the DLC app ID. Compare the result of SteamNextEvent before polling again.
