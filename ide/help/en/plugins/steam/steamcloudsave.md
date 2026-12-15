---
id: plugin.bltzsteam.steamcloudsave
kind: command
title: SteamCloudSave
symbol: SteamCloudSave
category: plugins/steam
plugin: bltzsteam
summary: Copies a file into the cloud, 1 if it worked
compat: new
see: [topic.steam.cloud, plugin.bltzsteam.steamcloudload, plugin.bltzsteam.steamcloudexists, plugin.bltzsteam.steamcloudfree]
samples: [samples/steam/steam480_cloud.bb]
---

## Syntax

```blitz
result% = SteamCloudSave(file$[,name$])
```

## Parameters

| Parameter | Description |
| --- | --- |
| file$ | String. Local source path. |
| name$ | String. Cloud file name. Empty uses the local file name without its directory. Default is `""`. |

## Returns

1 after copying a regular local file to cloud storage. A matching cloud name is overwritten. Missing files, oversized writes and API failures return 0.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
saved = SteamCloudSave("save.dat","slot1.dat")
```
