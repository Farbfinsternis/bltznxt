---
id: plugin.bltzsteam.steamrunning
kind: command
title: SteamRunning
symbol: SteamRunning
category: plugins/steam
plugin: bltzsteam
summary: 1 while Steam runs
compat: new
see: [topic.steam.setup, plugin.bltzsteam.steaminit, plugin.bltzsteam.steamshutdown]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamRunning()
```

## Returns

1 after successful initialization and 0 before it, after failure or after shutdown. This tests plugin state, not the network connection.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If SteamRunning() Then Print SteamUserName()
```
