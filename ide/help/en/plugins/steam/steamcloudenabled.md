---
id: plugin.bltzsteam.steamcloudenabled
kind: command
title: SteamCloudEnabled
symbol: SteamCloudEnabled
category: plugins/steam
plugin: bltzsteam
summary: 1 if the player and the game use the cloud
compat: new
see: [topic.steam.cloud, plugin.bltzsteam.steamcloudtotal, plugin.bltzsteam.steamcloudfree]
samples: [samples/steam/steam480_cloud.bb]
---

## Syntax

```blitz
result% = SteamCloudEnabled()
```

## Returns

1 only when cloud storage is enabled for both the account and the game. A result of 0 also covers an unavailable storage interface. Keep local saving usable.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If SteamCloudEnabled() Then Print SteamCloudFree()
```
