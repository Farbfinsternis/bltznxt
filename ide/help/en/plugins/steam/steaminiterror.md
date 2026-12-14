---
id: plugin.bltzsteam.steaminiterror
kind: command
title: SteamInitError
symbol: SteamInitError
category: plugins/steam
plugin: bltzsteam
summary: Why Steam did not start, "" when it runs
compat: new
see: [topic.steam.setup, plugin.bltzsteam.steaminit]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result$ = SteamInitError()
```

## Returns

The diagnostic string from the single initialization attempt. An empty string after success is normal. Read it immediately after SteamInit returns 0.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If Not SteamInit() Then Print SteamInitError()
```
