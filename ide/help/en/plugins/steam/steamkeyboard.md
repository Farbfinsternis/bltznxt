---
id: plugin.bltzsteam.steamkeyboard
kind: command
title: SteamKeyboard
symbol: SteamKeyboard
category: plugins/steam
plugin: bltzsteam
summary: Opens Steam's on-screen keyboard for a text field, 1 if shown
compat: new
see: [topic.steam.devices, plugin.bltzsteam.steamhidekeyboard, plugin.bltzsteam.steamnextevent]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamKeyboard(x,y,width,height[,mode])
```

## Parameters

| Parameter | Description |
| --- | --- |
| x | Integer. Left edge in pixels. |
| y | Integer. Top edge in pixels. |
| width | Integer. Field width in pixels. |
| height | Integer. Field height in pixels. |
| mode | Integer. Single line (0), multiple lines (1), email (2) or numeric (3). Default is `0`. |

## Returns

1 if the floating keyboard was shown. Pass the rectangle of the focused field. Invalid modes raise a runtime error. Process text through normal input and watch for SteamEventKeyboard on dismissal.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
shown = SteamKeyboard(40,80,300,32,0)
```
