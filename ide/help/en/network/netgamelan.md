---
id: command.netgamelan
kind: command
title: NetGameLAN
symbol: NetGameLAN
category: commands/networking/multiplayer
summary: Check how a session was discovered.
compat: new
see: [topic.network.multiplayer, command.findnetgames, command.netgameip, command.netgameserver]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
lan = NetGameLAN(index)
```

## Parameters

| Parameter | Description |
| --- | --- |
| index | Entry from 1 through the number returned by the latest [FindNetGames](help:command.findnetgames) call. |

## Returns

1 for a LAN result, 0 for a list server result or invalid index. Check the index against the search count before using this flag. It describes discovery, not the address family of a later connection.

## Differences to Blitz3D

A single search can combine LAN results with listings from an internet directory.

## Usage example

```blitz
If NetGameLAN(i) Then Print "Local room"
```
