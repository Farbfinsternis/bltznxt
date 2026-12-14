---
id: command.createudpstream
kind: command
title: CreateUDPStream
symbol: CreateUDPStream
category: commands/networking/udp
summary: Bind an IPv4 UDP socket with separate incoming and outgoing message buffers.
compat: original
see: [topic.network.streams, command.udpstreamport, command.sendudpmsg, command.recvudpmsg, command.closeudpstream]
---

## Syntax

```blitz
socket = CreateUDPStream([port])
```

## Parameters

| Parameter | Description |
| --- | --- |
| port | Optional local port. The default 0 lets the system choose a free port. |

## Returns

A stream handle, or 0 if socket creation or binding fails. Use [UDPStreamPort](help:command.udpstreamport) to find the assigned port. Collect outgoing bytes with Write commands and send them as one datagram.

## Usage example

```blitz
socket = CreateUDPStream()
If socket Then Print UDPStreamPort(socket)
```
