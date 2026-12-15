---
id: plugin.bltzsteam.steamcloudexists
kind: command
title: SteamCloudExists
symbol: SteamCloudExists
category: plugins/steam
plugin: bltzsteam
summary: 1 if the file is in the cloud
compat: new
see: [topic.steam.cloud, plugin.bltzsteam.steamcloudsize, plugin.bltzsteam.steamcloudload]
samples: [samples/steam/steam480_cloud.bb]
---

## Syntax

```blitz
result% = SteamCloudExists(name$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | String. Cloud file name. |

## Returns

1 for an existing cloud file, otherwise 0. Call this before interpreting a zero size because empty files can exist.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamCloudExists("slot.dat")
```
