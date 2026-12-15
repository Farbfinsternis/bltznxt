---
id: topic.steam.cloud
kind: topic
title: Inspect Steam Cloud saves
category: plugins/steam
summary: List remote files and check space before copying a local save.
see: [plugin.bltzsteam.steamcloudenabled, plugin.bltzsteam.steamcloudsave, plugin.bltzsteam.steamcloudload, plugin.bltzsteam.steamcloudwritebank, plugin.bltzsteam.steamcloudreadbank, plugin.bltzsteam.steamclouddelete, plugin.bltzsteam.steamcloudfree, topic.steam.setup]
samples: [samples/steam/steam480_cloud.bb]
---

## List files without writing

After initialization, check availability before offering cloud storage.

```blitz
If SteamCloudEnabled()
    For i = 0 To SteamCloudCount() - 1
        slot$ = SteamCloudName(i)
        Print slot$
        Print SteamCloudSize(slot$)
    Next
EndIf
```

## Restore safely

Download into a temporary file with SteamCloudLoad. Check its result and validate the contents before replacing a local save. For in-memory data use SteamCloudReadBank and free the returned bank after use.

SteamCloudSave can overwrite remote progress. The cloud sample creates and deletes test files. Check its local and remote names before running it.

## Sample

See `samples/steam/steam480_cloud.bb` in the BLTZNXT source tree.
