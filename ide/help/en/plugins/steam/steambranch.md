---
id: plugin.bltzsteam.steambranch
kind: command
title: SteamBranch
symbol: SteamBranch
category: plugins/steam
plugin: bltzsteam
summary: Name of the beta branch, "" on the default branch
compat: new
see: [topic.steam.setup, plugin.bltzsteam.steambuildid, plugin.bltzsteam.steamrunning]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
result$ = SteamBranch()
```

## Returns

The beta branch name. An empty string can mean the default branch or an unavailable interface. Check SteamRunning before interpreting it.

## Differences to Blitz3D

Requires the experimental [Steam plugin](help:topic.steam.setup) for BLTZNXT.

## Usage example

```blitz
Print SteamBranch()
```
