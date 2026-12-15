---
id: plugin.bltzsteam.steamrestart
kind: command
title: SteamRestart
symbol: SteamRestart
category: plugins/steam
plugin: bltzsteam
summary: Before SteamInit: 1 if Steam starts the game again, then End the program
compat: new
see: [topic.steam.setup, plugin.bltzsteam.steaminit]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result% = SteamRestart(appid)
```

## Parameters

| Parameter | Description |
| --- | --- |
| appid | Integer. Positive ID of the game to launch. |

## Returns

A positive app ID lets Steam relaunch a standalone game. End this process if the result is 1. IDE runs return 0. Calling after SteamInit raises a runtime error.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If SteamRestart(myAppID) Then End
```
