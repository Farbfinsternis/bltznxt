---
id: command.udpstreamport
kind: command
title: UDPStreamPort
symbol: UDPStreamPort
category: commands/networking/udp
summary: Read the actual local port assigned to a UDP socket.
compat: original
see: [topic.network.streams, command.createudpstream, command.udpmsgport]
---

## Syntax

```blitz
port = UDPStreamPort(udp_stream)
```

## Parameters

| Parameter | Description |
| --- | --- |
| udp_stream | Open handle returned by [CreateUDPStream](help:command.createudpstream). |

## Returns

The bound UDP port, or 0 if the operating system cannot report it. This is especially useful after CreateUDPStream() chose a free port. Pass the result explicitly to a sender.

## Errors

A closed or invalid handle raises `UDP Stream does not exist`.

## Usage example

```blitz
Print UDPStreamPort(socket)
```
