---
id: command.recvudpmsg
kind: command
title: RecvUDPMsg
symbol: RecvUDPMsg
category: commands/networking/udp
summary: Fetch one UDP datagram and make its bytes available to the stream read commands.
compat: original
see: [topic.network.streams, command.sendudpmsg, command.udptimeouts, command.udpmsgip, command.udpmsgport]
---

## Syntax

```blitz
ip = RecvUDPMsg(udp_stream)
```

## Parameters

| Parameter | Description |
| --- | --- |
| udp_stream | Open handle returned by [CreateUDPStream](help:command.createudpstream). |

## Returns

The sender’s IPv4 integer, or 0 if no datagram arrived or the receive failed. Success replaces unread input, even for an empty datagram. Failure leaves the previous input and sender intact. Check the return value before reading.

## Errors

A closed or invalid handle raises `UDP Stream does not exist`.

## Usage example

```blitz
ip = RecvUDPMsg(socket)
If ip <> 0 Then Print DottedIP(ip) + ":" + UDPMsgPort(socket)
```
