---
id: command.netgameplayers
kind: command
title: NetGamePlayers
symbol: NetGamePlayers
category: commands/networking/multiplayer
summary: Read the advertised player count for one search result.
compat: new
see: [topic.network.multiplayer, command.findnetgames, command.netgamename, command.createnetplayer]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
count = NetGamePlayers(index)
```

## Parameters

| Parameter | Description |
| --- | --- |
| index | Entry from 1 through the number returned by the latest [FindNetGames](help:command.findnetgames) call. |

## Returns

The player count at discovery time, or 0 outside the list. A host can have no players yet. Several players may share one program, so this is not a count of connections.

## Differences to Blitz3D

A custom room picker can display player counts before joining.

## Usage example

```blitz
Print NetGameName(i) + " has " + NetGamePlayers(i) + " players"
```
