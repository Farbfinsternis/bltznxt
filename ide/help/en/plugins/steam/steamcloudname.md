---
id: plugin.bltzsteam.steamcloudname
kind: command
title: SteamCloudName
symbol: SteamCloudName
category: plugins/steam
plugin: bltzsteam
summary: Name of a file in the cloud, from 0
compat: new
see: [topic.steam.cloud, plugin.bltzsteam.steamcloudcount, plugin.bltzsteam.steamcloudsize]
samples: [samples/steam/steam480_cloud.bb]
---

## Syntax

```blitz
result$ = SteamCloudName(index)
```

## Parameters

| Parameter | Description |
| --- | --- |
| index | Integer. Zero-based cloud file number. |

## Returns

The cloud name at a zero-based position. An invalid index or unavailable service yields an empty string. Save the name before changing the file list.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
If SteamCloudCount() > 0 Then Print SteamCloudName(0)
```
