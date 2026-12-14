---
id: plugin.bltzsteam.steamcloudreadbank
kind: command
title: SteamCloudReadBank
symbol: SteamCloudReadBank
category: plugins/steam
plugin: bltzsteam
summary: A new bank with a file from the cloud, 0 if there is none
compat: new
see: [topic.steam.cloud, plugin.bltzsteam.steamcloudwritebank, plugin.bltzsteam.steamcloudexists]
samples: [samples/steam/steam480_cloud.bb]
---

## Syntax

```blitz
result% = SteamCloudReadBank(name$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | String. Cloud file name. |

## Returns

A newly allocated bank containing the cloud file, or 0 on failure. Check the handle before reading and release the bank after use.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
buffer = SteamCloudReadBank("slot.dat")
If buffer Then FreeBank buffer
```
