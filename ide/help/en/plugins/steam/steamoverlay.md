---
id: plugin.bltzsteam.steamoverlay
kind: command
title: SteamOverlay
symbol: SteamOverlay
category: plugins/steam
plugin: bltzsteam
summary: Opens the overlay: "friends", "achievements" ...
compat: new
see: [topic.steam.setup, plugin.bltzsteam.steamoverlayenabled, plugin.bltzsteam.steamoverlayweb, plugin.bltzsteam.steamoverlaystore]
samples: [samples/steam/steam480_overlay.bb]
---

## Syntax

```blitz
SteamOverlay [dialog$]
```

## Parameters

| Parameter | Description |
| --- | --- |
| dialog$ | String. Overlay page such as "achievements". Empty opens friends. Default is `""`. |

## Usage

Opens the requested overlay panel. The empty default selects friends. Track SteamEventOverlay to pause and resume input when the overlay actually changes state.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
SteamOverlay "achievements"
```
