---
id: command.netmsgdata
kind: command
title: NetMsgData
symbol: NetMsgData
category: commands/networking/multiplayer
summary: Read the string payload of the current multiplayer message.
compat: original
see: [topic.network.multiplayer, command.netmsgtype, command.netmsgfrom, command.recvnetmsg]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
payload$ = NetMsgData()
```

## Returns

The sender’s message string. System events carry an empty payload. Read it after a successful [RecvNetMsg](help:command.recvnetmsg) and copy it if needed later. Check its length and contents before displaying or parsing remote input.

## Usage example

```blitz
If NetMsgType() = 1 Then Print Left(NetMsgData(),200)
```
