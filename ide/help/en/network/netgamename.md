---
id: command.netgamename
kind: command
title: NetGameName
symbol: NetGameName
category: commands/networking/multiplayer
summary: Get the advertised name of a discovered session.
compat: new
see: [topic.network.multiplayer, command.findnetgames, command.netgameip, command.joinnetgame]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
room$ = NetGameName(index)
```

## Parameters

| Parameter | Description |
| --- | --- |
| index | Entry from 1 through the number returned by the latest [FindNetGames](help:command.findnetgames) call. |

## Returns

The room name, or an empty string for an invalid index. Names need not be unique. Pass both the name and address from the same search result to [JoinNetGame](help:command.joinnetgame).

## Differences to Blitz3D

The program can display the names that the DirectPlay dialog used to present.

## Usage example

```blitz
Print NetGameName(i) + " at " + NetGameIP(i)
```
