---
id: command.udpstreamip
kind: command
title: UDPStreamIP
symbol: UDPStreamIP
category: commands/networking/udp
summary: Query the local address of a UDP stream bound to all IPv4 interfaces.
compat: original
see: [topic.network.streams, command.udpstreamport, command.udpmsgip]
---

## Syntax

```blitz
ip = UDPStreamIP(udp_stream)
```

## Parameters

| Parameter | Description |
| --- | --- |
| udp_stream | Open handle returned by [CreateUDPStream](help:command.createudpstream). |

## Returns

Always 0 for a valid stream. This wildcard binding does not identify a particular network adapter. For a reply, use the sender address reported by [RecvUDPMsg](help:command.recvudpmsg).

## Errors

A closed or invalid handle raises `UDP Stream does not exist`.

## Usage example

```blitz
Print DottedIP(UDPStreamIP(socket)) ; 0.0.0.0
```
