---
id: plugin.bltzsteam.steameventkeyboard
kind: constant
title: SteamEventKeyboard
symbol: SteamEventKeyboard
category: plugins/steam
plugin: bltzsteam
summary: The floating keyboard closed.
see: [topic.steam.events, plugin.bltzsteam.steamnextevent, plugin.bltzsteam.steameventvalue, plugin.bltzsteam.steameventtext]
---

## Value

`Const SteamEventKeyboard = 9`

## Usage

The floating keyboard closed. Its text arrives through the normal input path. Compare the result of SteamNextEvent before polling again.
