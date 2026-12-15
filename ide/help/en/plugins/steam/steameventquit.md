---
id: plugin.bltzsteam.steameventquit
kind: constant
title: SteamEventQuit
symbol: SteamEventQuit
category: plugins/steam
plugin: bltzsteam
summary: Steam requested shutdown.
see: [topic.steam.events, plugin.bltzsteam.steamnextevent, plugin.bltzsteam.steameventvalue, plugin.bltzsteam.steameventtext]
---

## Value

`Const SteamEventQuit = 5`

## Usage

Steam requested shutdown. Finish local cleanup and leave the main loop. Compare the result of SteamNextEvent before polling again.
