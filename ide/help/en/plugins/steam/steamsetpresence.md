---
id: plugin.bltzsteam.steamsetpresence
kind: command
title: SteamSetPresence
symbol: SteamSetPresence
category: plugins/steam
plugin: bltzsteam
summary: What friends see, for example key "status". "" deletes it
compat: new
see: [topic.steam.devices, plugin.bltzsteam.steamclearpresence]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamSetPresence(key$[,value$])
```

## Parameters

| Parameter | Description |
| --- | --- |
| key$ | String. Rich presence key such as "status". |
| value$ | String. Public text. Empty removes the key. Default is `""`. |

## Returns

1 if the presence update was accepted, otherwise 0. An empty value deletes this key. Other players may see the value, so avoid private data.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
ok = SteamSetPresence("status","In the lobby")
```
