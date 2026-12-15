---
id: plugin.bltzsteam.steameventoverlay
kind: constant
title: SteamEventOverlay
symbol: SteamEventOverlay
category: plugins/steam
plugin: bltzsteam
summary: Overlay visibility changed.
see: [topic.steam.events, plugin.bltzsteam.steamnextevent, plugin.bltzsteam.steameventvalue, plugin.bltzsteam.steameventtext]
---

## Value

`Const SteamEventOverlay = 1`

## Usage

Overlay visibility changed. Value 1 means active and 0 means closed. Compare the result of SteamNextEvent before polling again.
