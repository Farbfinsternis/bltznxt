---
id: plugin.bltzsteam.steameventstored
kind: constant
title: SteamEventStored
symbol: SteamEventStored
category: plugins/steam
plugin: bltzsteam
summary: A stats submission completed.
see: [topic.steam.events, plugin.bltzsteam.steamnextevent, plugin.bltzsteam.steameventvalue, plugin.bltzsteam.steameventtext]
---

## Value

`Const SteamEventStored = 3`

## Usage

A stats submission completed. Value 1 indicates success. Check other result codes before assuming the save succeeded. Compare the result of SteamNextEvent before polling again.
