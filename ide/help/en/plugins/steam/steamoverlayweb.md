---
id: plugin.bltzsteam.steamoverlayweb
kind: command
title: SteamOverlayWeb
symbol: SteamOverlayWeb
category: plugins/steam
plugin: bltzsteam
summary: Opens a web page in the overlay (with https://)
compat: new
see: [topic.steam.setup, plugin.bltzsteam.steamoverlayenabled, plugin.bltzsteam.steamoverlay]
samples: [samples/steam/steam480_overlay.bb]
---

## Syntax

```blitz
SteamOverlayWeb url$
```

## Parameters

| Parameter | Description |
| --- | --- |
| url$ | String. Full web address including https://. |

## Usage

Opens the supplied page through the Steam overlay. With no friends interface the request has no effect. Pass a complete address including the scheme.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
SteamOverlayWeb "https://store.steampowered.com/"
```
