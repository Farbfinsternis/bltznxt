---
id: plugin.bltzsteam.steamclearpresence
kind: command
title: SteamClearPresence
symbol: SteamClearPresence
category: plugins/steam
plugin: bltzsteam
summary: Deletes everything set with SteamSetPresence
compat: new
see: [topic.steam.devices, plugin.bltzsteam.steamsetpresence]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
SteamClearPresence
```

## Usage

Clears every rich presence key set by this game. To remove just one key, pass its name and an empty value to SteamSetPresence.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
SteamClearPresence
```
