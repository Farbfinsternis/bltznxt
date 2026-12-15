---
id: plugin.bltzsteam.steamdlcinstalled
kind: command
title: SteamDLCInstalled
symbol: SteamDLCInstalled
category: plugins/steam
plugin: bltzsteam
summary: 1 if the DLC is owned and installed
compat: new
see: [topic.steam.setup, plugin.bltzsteam.steamowned, plugin.bltzsteam.steamnextevent]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamDLCInstalled(appid)
```

## Parameters

| Parameter | Description |
| --- | --- |
| appid | Integer. DLC app ID. |

## Returns

1 when the user owns the requested DLC and it is installed. Returns 0 for an invalid ID or unavailable service. Check again after SteamEventDLC.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If SteamDLCInstalled(dlcID) Then Print "Ready"
```
