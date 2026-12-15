---
id: plugin.bltzsteam.steamstorestats
kind: command
title: SteamStoreStats
symbol: SteamStoreStats
category: plugins/steam
plugin: bltzsteam
summary: Sends stats and achievements to Steam
compat: new
see: [topic.steam.stats, plugin.bltzsteam.steamnextevent, plugin.bltzsteam.steameventvalue]
samples: [samples/steam/steam480_stats.bb]
---

## Syntax

```blitz
result% = SteamStoreStats()
```

## Returns

1 if Steam accepted the submission request. Wait for SteamEventStored to learn the result. A return of 0 means no request was accepted.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If SteamStoreStats() Then Print "Submission pending"
```
