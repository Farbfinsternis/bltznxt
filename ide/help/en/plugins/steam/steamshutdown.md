---
id: plugin.bltzsteam.steamshutdown
kind: command
title: SteamShutdown
symbol: SteamShutdown
category: plugins/steam
plugin: bltzsteam
summary: Shuts Steam down (also done at the end)
compat: new
see: [topic.steam.setup, plugin.bltzsteam.steamrunning, plugin.bltzsteam.steamnextevent]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
SteamShutdown
```

## Usage

Closes the Steam API and clears outstanding requests. The plugin also shuts down at program exit. Finish asynchronous work first. Initialization cannot be retried in this process.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If SteamRunning() Then SteamShutdown
```
