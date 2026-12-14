---
id: plugin.bltzsteam.steamowned
kind: command
title: SteamOwned
symbol: SteamOwned
category: plugins/steam
plugin: bltzsteam
summary: 1 if the player owns the app. 0 = this game
compat: new
see: [topic.steam.setup, plugin.bltzsteam.steamdlcinstalled, plugin.bltzsteam.steamappid]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamOwned([appid])
```

## Parameters

| Parameter | Description |
| --- | --- |
| appid | Integer. App ID. Zero selects this game. Default is `0`. |

## Returns

1 for a subscribed app and 0 otherwise, including when Steam is unavailable. Omit the ID to query the running game. Use the DLC query to check installed content.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamOwned()
```
