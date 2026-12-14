---
id: plugin.bltzsteam.steamclouddelete
kind: command
title: SteamCloudDelete
symbol: SteamCloudDelete
category: plugins/steam
plugin: bltzsteam
summary: Deletes a file from the cloud
compat: new
see: [topic.steam.cloud, plugin.bltzsteam.steamcloudexists, plugin.bltzsteam.steamcloudcount]
samples: [samples/steam/steam480_cloud.bb]
---

## Syntax

```blitz
result% = SteamCloudDelete(name$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | String. Cloud file name. |

## Returns

1 if Steam accepts deletion of this cloud file, otherwise 0. Confirm the selected slot with the player first. This operation does not remove a separate local copy.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If confirmed Then removed = SteamCloudDelete("slot.dat")
```
