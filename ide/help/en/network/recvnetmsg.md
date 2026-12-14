---
id: command.recvnetmsg
kind: command
title: RecvNetMsg
symbol: RecvNetMsg
category: commands/networking/multiplayer
summary: Take one queued multiplayer message or session event without waiting.
compat: original
see: [topic.network.multiplayer, command.netmsgtype, command.netmsgfrom, command.netmsgto, command.netmsgdata, command.sendnetmsg]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
received = RecvNetMsg()
```

## Returns

1 if a message is ready, otherwise 0. Read its type, sender, destination and payload before calling again. An empty poll leaves the last message fields unchanged. Drain the queue each frame to keep the roster current.

## Errors

Calling this without an active session raises `Multiplayer game not started`.

## Usage example

```blitz
While RecvNetMsg()
    If NetMsgType() = 1 Then Print NetMsgData()
Wend
```
