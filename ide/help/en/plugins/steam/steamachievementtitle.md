---
id: plugin.bltzsteam.steamachievementtitle
kind: command
title: SteamAchievementTitle
symbol: SteamAchievementTitle
category: plugins/steam
plugin: bltzsteam
summary: Title shown to the player, in the game's language
compat: new
see: [topic.steam.stats, plugin.bltzsteam.steamachievementname, plugin.bltzsteam.steamachievementtext]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result$ = SteamAchievementTitle(name$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | String. Achievement API name. |

## Returns

The localized display name for an API key, or an empty string if unavailable. Keep the original API key for later queries.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamAchievementTitle(key$)
```
