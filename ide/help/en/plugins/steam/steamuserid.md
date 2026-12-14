---
id: plugin.bltzsteam.steamuserid
kind: command
title: SteamUserID
symbol: SteamUserID
category: plugins/steam
plugin: bltzsteam
summary: The player's Steam ID (64 bits, so a string)
compat: new
see: [topic.steam.setup, plugin.bltzsteam.steamusername, plugin.bltzsteam.steamscoreuserid]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result$ = SteamUserID()
```

## Returns

The decimal Steam ID as a string, or an empty string without Steam. Converting it to a Blitz integer loses information because the ID is 64 bits wide.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
userID$ = SteamUserID()
```
