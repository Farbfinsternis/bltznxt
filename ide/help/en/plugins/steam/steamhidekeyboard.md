---
id: plugin.bltzsteam.steamhidekeyboard
kind: command
title: SteamHideKeyboard
symbol: SteamHideKeyboard
category: plugins/steam
plugin: bltzsteam
summary: Closes the on-screen keyboard
compat: new
see: [topic.steam.devices, plugin.bltzsteam.steamkeyboard, plugin.bltzsteam.steamnextevent]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
SteamHideKeyboard
```

## Usage

Dismisses the floating keyboard when the Steam utilities interface is available. The dismissal event does not contain typed text.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
SteamHideKeyboard
```
