---
id: plugin.bltzsteam.steamcloudfree
kind: command
title: SteamCloudFree
symbol: SteamCloudFree
category: plugins/steam
plugin: bltzsteam
summary: Free space in the cloud in bytes
compat: new
see: [topic.steam.cloud, plugin.bltzsteam.steamcloudtotal, plugin.bltzsteam.steamcloudsave]
samples: [samples/steam/steam480_cloud.bb]
---

## Syntax

```blitz
result% = SteamCloudFree()
```

## Returns

Remaining quota in bytes, capped at 2147483647. Zero also covers query failure. A positive result does not guarantee a particular upload will succeed.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamCloudFree()
```
