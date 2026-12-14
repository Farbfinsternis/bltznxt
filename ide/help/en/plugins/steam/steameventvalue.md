---
id: plugin.bltzsteam.steameventvalue
kind: command
title: SteamEventValue
symbol: SteamEventValue
category: plugins/steam
plugin: bltzsteam
summary: Value of the current event
compat: new
see: [topic.steam.events, plugin.bltzsteam.steamnextevent, plugin.bltzsteam.steameventtext]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamEventValue()
```

## Returns

The integer attached to the current event. Interpret it according to the event kind. A score count, a result code and an overlay state all use this field.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If ev = SteamEventStored Then Print SteamEventValue()
```
