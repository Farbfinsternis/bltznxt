---
id: plugin.bltzsteam.steamcloudwritebank
kind: command
title: SteamCloudWriteBank
symbol: SteamCloudWriteBank
category: plugins/steam
plugin: bltzsteam
summary: Writes a bank into the cloud, 1 if it worked
compat: new
see: [topic.steam.cloud, plugin.bltzsteam.steamcloudreadbank, plugin.bltzsteam.steamcloudsize]
samples: [samples/steam/steam480_cloud.bb]
---

## Syntax

```blitz
result% = SteamCloudWriteBank(name$,bank)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | String. Cloud file name. |
| bank | Integer. Handle of the source bank. |

## Returns

1 after writing the entire bank, otherwise 0. An invalid bank raises Bank does not exist. The caller still owns the original bank and must free it.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
saved = SteamCloudWriteBank("slot.dat",buffer)
```
