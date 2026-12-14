---
id: command.netgameserverstatus
kind: command
title: NetGameServerStatus
symbol: NetGameServerStatus
category: commands/networking/multiplayer
summary: Read the HTTP status of the latest list request.
compat: new
see: [topic.network.diagnostics, command.netgameserver, command.findnetgames, command.netgamelog]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
status = NetGameServerStatus()
```

## Returns

-1 before the first request, 0 if no response arrived or the HTTP status code. A 200 response can still contain no matching games. This value describes the listing request, not the success of a join.

## Differences to Blitz3D

Programs can distinguish an unavailable directory from an empty search result.

## Usage example

```blitz
count = FindNetGames()
Print NetGameServerStatus()
```
