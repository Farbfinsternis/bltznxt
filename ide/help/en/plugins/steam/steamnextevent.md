---
id: plugin.bltzsteam.steamnextevent
kind: command
title: SteamNextEvent
symbol: SteamNextEvent
category: plugins/steam
plugin: bltzsteam
summary: Kind of the next event (SteamEvent...), 0 if none
compat: new
see: [topic.steam.events, plugin.bltzsteam.steameventvalue, plugin.bltzsteam.steameventtext]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamNextEvent()
```

## Returns

The next event kind, or 0 when empty. Every call replaces the current event, including its values and score rows. Copy anything needed later before polling again.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
ev = SteamNextEvent()
If ev = SteamEventOverlay Then Print SteamEventValue()
```
