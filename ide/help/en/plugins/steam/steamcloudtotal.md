---
id: plugin.bltzsteam.steamcloudtotal
kind: command
title: SteamCloudTotal
symbol: SteamCloudTotal
category: plugins/steam
plugin: bltzsteam
summary: Space in the cloud in bytes
compat: new
see: [topic.steam.cloud, plugin.bltzsteam.steamcloudfree]
samples: [samples/steam/steam480_cloud.bb]
---

## Syntax

```blitz
result% = SteamCloudTotal()
```

## Returns

Total quota in bytes. The plugin caps the result at 2147483647 and returns 0 if the quota query fails. Check remaining capacity separately.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamCloudTotal()
```
