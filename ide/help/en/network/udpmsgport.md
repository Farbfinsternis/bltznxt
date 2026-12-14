---
id: command.udpmsgport
kind: command
title: UDPMsgPort
symbol: UDPMsgPort
category: commands/networking/udp
summary: Read the source port of the last successfully received datagram.
compat: original
see: [topic.network.streams, command.udpmsgip, command.udpstreamport, command.sendudpmsg]
---

## Syntax

```blitz
port = UDPMsgPort(udp_stream)
```

## Parameters

| Parameter | Description |
| --- | --- |
| udp_stream | Open handle returned by [CreateUDPStream](help:command.createudpstream). |

## Returns

The sender’s UDP port. Before the first receive the stored value is the requested bind port. A timeout does not clear it. Pair it with [UDPMsgIP](help:command.udpmsgip) for replies.

## Errors

A closed or invalid handle raises `UDP Stream does not exist`.

## Usage example

```blitz
If RecvUDPMsg(socket) Then Print UDPMsgPort(socket)
```
