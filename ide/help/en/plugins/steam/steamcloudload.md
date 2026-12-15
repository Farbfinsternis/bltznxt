---
id: plugin.bltzsteam.steamcloudload
kind: command
title: SteamCloudLoad
symbol: SteamCloudLoad
category: plugins/steam
plugin: bltzsteam
summary: Copies a file from the cloud to the computer, 1 if it worked
compat: new
see: [topic.steam.cloud, plugin.bltzsteam.steamcloudsave, plugin.bltzsteam.steamcloudexists]
samples: [samples/steam/steam480_cloud.bb]
---

## Syntax

```blitz
result% = SteamCloudLoad(file$[,name$])
```

## Parameters

| Parameter | Description |
| --- | --- |
| file$ | String. Local destination path. Use a fresh path to protect existing saves. |
| name$ | String. Cloud file name. Empty uses the local file name without its directory. Default is `""`. |

## Returns

1 after replacing the local destination with the cloud file. The plugin writes a sibling .part file first. Failure returns 0. Choose a writable directory and keep a backup before replacing a save.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
loaded = SteamCloudLoad("restore.dat","slot1.dat")
```
