---
id: plugin.bltzsteam.steamachievementtext
kind: command
title: SteamAchievementText
symbol: SteamAchievementText
category: plugins/steam
plugin: bltzsteam
summary: Description shown to the player
compat: new
see: [topic.steam.stats, plugin.bltzsteam.steamachievementname, plugin.bltzsteam.steamachievementtitle]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result$ = SteamAchievementText(name$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | String. Achievement API name. |

## Returns

The localized achievement description. An empty string may mean no description is available. Use the API key returned by SteamAchievementName.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamAchievementText(key$)
```
