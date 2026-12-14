---
id: command.netmsgfrom
kind: command
title: NetMsgFrom
symbol: NetMsgFrom
category: commands/networking/multiplayer
summary: Read the sender or affected player ID of the current message.
compat: original
see: [topic.network.multiplayer, command.netmsgtype, command.netplayername, command.netmsgto]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
sender = NetMsgFrom()
```

## Returns

For game data this is the sending player. For 100 and 101 it is the player entering or leaving. Event 102 uses -1 and 200 uses 0. Check the type before looking up a name.

## Usage example

```blitz
If NetMsgType() = 100 Then Print NetPlayerName(NetMsgFrom())
```
