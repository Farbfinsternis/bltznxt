---
id: command.udptimeouts
kind: command
title: UDPTimeouts
symbol: UDPTimeouts
category: commands/networking/udp
summary: Set how long RecvUDPMsg waits for the next datagram.
compat: original
see: [topic.network.streams, command.recvudpmsg, command.tcptimeouts]
---

## Syntax

```blitz
UDPTimeouts recv_timeout
```

## Parameters

| Parameter | Description |
| --- | --- |
| recv_timeout | Milliseconds to wait. The default 0 returns immediately. |

## Usage

The setting applies to all UDP streams in this program. Use zero in a frame loop. A positive value lets a request wait briefly for a reply. Expiry returns 0 from [RecvUDPMsg](help:command.recvudpmsg) without discarding buffered input.

## Usage example

```blitz
UDPTimeouts 500
ip = RecvUDPMsg(socket)
UDPTimeouts 0
```
