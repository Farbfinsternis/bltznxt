---
id: command.netmsgto
kind: command
title: NetMsgTo
symbol: NetMsgTo
category: commands/networking/multiplayer
summary: Read the destination player ID of the current message.
compat: original
see: [topic.network.multiplayer, command.sendnetmsg, command.netmsgfrom, command.netmsgtype]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
recipient = NetMsgTo()
```

## Returns

The destination supplied to [SendNetMsg](help:command.sendnetmsg). A broadcast uses 0. Check the message type first because system events also have a zero destination. Use the ID to route a private message to the right local player.

## Usage example

```blitz
If NetMsgTo() = me Then Print NetMsgData()
```
