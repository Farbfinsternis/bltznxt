---
id: plugin.bltzsteam.steamusername
kind: command
title: SteamUserName
symbol: SteamUserName
category: plugins/steam
plugin: bltzsteam
summary: The player's persona name
compat: new
see: [topic.steam.setup, plugin.bltzsteam.steamuserid]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result$ = SteamUserName()
```

## Returns

The current persona name or an empty string when unavailable. Names can change and need not be unique. For a stable key keep the ID string.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamUserName()
```
