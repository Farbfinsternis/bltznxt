---
id: command.udpmsgip
kind: command
title: UDPMsgIP
symbol: UDPMsgIP
category: commands/networking/udp
summary: Get the IPv4 address of the last successfully received datagram.
compat: original
see: [topic.network.streams, command.recvudpmsg, command.udpmsgport, command.sendudpmsg]
---

## Syntax

```blitz
ip = UDPMsgIP(udp_stream)
```

## Parameters

| Parameter | Description |
| --- | --- |
| udp_stream | Open handle returned by [CreateUDPStream](help:command.createudpstream). |

## Returns

The sender address as an integer. A subsequent receive timeout leaves it unchanged. Only use it after [RecvUDPMsg](help:command.recvudpmsg) reports success.

## Errors

A closed or invalid handle raises `UDP Stream does not exist`.

## Usage example

```blitz
If RecvUDPMsg(socket) Then Print DottedIP(UDPMsgIP(socket))
```
