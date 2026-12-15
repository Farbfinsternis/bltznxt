---
id: plugin.bltzsteam.steambuildid
kind: command
title: SteamBuildID
symbol: SteamBuildID
category: plugins/steam
plugin: bltzsteam
summary: Build number on Steam, 0 if not started from there
compat: new
see: [topic.steam.setup, plugin.bltzsteam.steambranch]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamBuildID()
```

## Returns

The Steam build number, or 0 if unavailable. Record it with the branch when comparing two test installations.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamBuildID()
```
