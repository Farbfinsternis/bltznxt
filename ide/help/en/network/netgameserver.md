---
id: command.netgameserver
kind: command
title: NetGameServer
symbol: NetGameServer
category: commands/networking/multiplayer
summary: Choose a list server for advertising and finding internet games.
compat: new
see: [topic.network.internet, command.findnetgames, command.netgameserverstatus, command.netgameapp]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
NetGameServer url$
```

## Parameters

| Parameter | Description |
| --- | --- |
| url$ | List server endpoint. An empty string disables the list service by default. |

## Usage

Set this before hosting or searching. The host publishes a listing and clients request the list. Game messages still travel between the programs. An unreachable list server can leave LAN results available.

## Differences to Blitz3D

An application can publish rooms in its own directory instead of relying on the DirectPlay dialog.

## Usage example

```blitz
NetGameServer "" ; LAN discovery only
```
