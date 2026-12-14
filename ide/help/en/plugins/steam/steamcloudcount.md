---
id: plugin.bltzsteam.steamcloudcount
kind: command
title: SteamCloudCount
symbol: SteamCloudCount
category: plugins/steam
plugin: bltzsteam
summary: Number of files in the cloud
compat: new
see: [topic.steam.cloud, plugin.bltzsteam.steamcloudname]
samples: [samples/steam/steam480_cloud.bb]
---

## Syntax

```blitz
result% = SteamCloudCount()
```

## Returns

The number of cloud files available for enumeration, or 0 when unavailable. Rebuild the list after creating or deleting files.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamCloudCount()
```
