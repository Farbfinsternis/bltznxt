---
id: plugin.bltzsteam.steamcloudsize
kind: command
title: SteamCloudSize
symbol: SteamCloudSize
category: plugins/steam
plugin: bltzsteam
summary: Size of a file in the cloud in bytes
compat: new
see: [topic.steam.cloud, plugin.bltzsteam.steamcloudexists, plugin.bltzsteam.steamcloudfree]
samples: [samples/steam/steam480_cloud.bb]
---

## Syntax

```blitz
result% = SteamCloudSize(name$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | String. Cloud file name. |

## Returns

File size in bytes. Zero can mean a missing file or an empty one. Use SteamCloudExists to distinguish the two.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamCloudSize("slot.dat")
```
