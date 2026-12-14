---
id: command.netplayerlocal
kind: command
title: NetPlayerLocal
symbol: NetPlayerLocal
category: commands/networking/multiplayer
summary: Check whether a player belongs to this program.
compat: original
see: [topic.network.multiplayer, command.createnetplayer, command.netgamehost]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
localFlag = NetPlayerLocal(player)
```

## Parameters

| Parameter | Description |
| --- | --- |
| player | Player ID from [CreateNetPlayer](help:command.createnetplayer) or a player event. |

## Returns

1 for a current local player and 0 for remote, unknown or removed players, or when no session is active. Ownership and hosting are separate. A client can own multiple players.

## Usage example

```blitz
If NetPlayerLocal(player) Then Print "Use local input"
```
