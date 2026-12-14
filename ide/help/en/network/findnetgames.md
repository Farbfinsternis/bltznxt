---
id: command.findnetgames
kind: command
title: FindNetGames
symbol: FindNetGames
category: commands/networking/multiplayer
summary: Discover matching sessions on the LAN and through the configured list server.
compat: new
see: [topic.network.multiplayer, command.netgamename, command.netgameplayers, command.netgamelan, command.netgameip, command.joinnetgame]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
count = FindNetGames([timeout])
```

## Parameters

| Parameter | Description |
| --- | --- |
| timeout | Optional search time in milliseconds. The default is 1,000. |

## Returns

The number of entries in a new 1-based result list. Zero means no sessions were found. The search blocks, so run it on a refresh action rather than every frame. Results are snapshots and a host may leave before you join.

## Differences to Blitz3D

The DirectPlay session picker is gone. Build a custom list from these results.

## Usage example

```blitz
For i = 1 To FindNetGames(1000)
    Print NetGameName(i) + " " + NetGameIP(i)
Next
```
