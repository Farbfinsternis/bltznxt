---
id: command.netmsgtype
kind: command
title: NetMsgType
symbol: NetMsgType
category: commands/networking/multiplayer
summary: Identify the current message or multiplayer event.
compat: changed
see: [topic.network.migration, command.recvnetmsg, command.netmsgfrom, command.netgamehost]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
kind = NetMsgType()
```

## Returns

The integer supplied by the sender or a runtime event code. Use 1–99 for game data. Event 100 announces a remote player, 101 a departure, 102 local promotion to host and 200 loss of the session.

## Differences to Blitz3D

The type retains the full integer value instead of wrapping as a signed byte.

## Usage example

```blitz
If RecvNetMsg() Then Print NetMsgType()
```
