---
id: command.netplayername
kind: command
title: NetPlayerName
symbol: NetPlayerName
category: commands/networking/multiplayer
summary: Look up the display name for a multiplayer player ID.
compat: changed
see: [topic.network.multiplayer, command.netplayerlocal, command.recvnetmsg, command.netmsgfrom]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
name$ = NetPlayerName(player)
```

## Parameters

| Parameter | Description |
| --- | --- |
| player | Player ID from [CreateNetPlayer](help:command.createnetplayer) or a player event. |

## Returns

The name, the string `<all>` for 0 or `<unknown>` for an unknown ID. Save a departing player’s name while handling event 101. The next [RecvNetMsg](help:command.recvnetmsg) removes that saved name, even if the queue is empty.

## Differences to Blitz3D

A remote player's name remains available while processing event 101.

## Usage example

```blitz
If NetMsgType() = 101 Then Print NetPlayerName(NetMsgFrom()) + " left"
```
