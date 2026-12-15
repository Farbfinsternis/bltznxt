---
id: plugin.bltzsteam.steamoverlaystore
kind: command
title: SteamOverlayStore
symbol: SteamOverlayStore
category: plugins/steam
plugin: bltzsteam
summary: Opens a store page in the overlay. 0 = this game
compat: new
see: [topic.steam.setup, plugin.bltzsteam.steamoverlayenabled, plugin.bltzsteam.steamappid]
samples: [samples/steam/steam480_overlay.bb]
---

## Syntax

```blitz
SteamOverlayStore [appid]
```

## Parameters

| Parameter | Description |
| --- | --- |
| appid | Integer. App ID. Zero selects this game. Default is `0`. |

## Usage

Requests a store page in the overlay. Omitting the argument selects this game. The request has no effect if the Steam interfaces are unavailable.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
SteamOverlayStore
```
