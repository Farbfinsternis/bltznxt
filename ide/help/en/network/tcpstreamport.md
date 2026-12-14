---
id: command.tcpstreamport
kind: command
title: TCPStreamPort
symbol: TCPStreamPort
category: commands/networking/tcp
summary: Get the remote port of a TCP connection.
compat: original
see: [topic.network.streams, command.tcpstreamip, command.opentcpstream]
---

## Syntax

```blitz
port = TCPStreamPort(tcp_stream)
```

## Parameters

| Parameter | Description |
| --- | --- |
| tcp_stream | Connected stream returned by [OpenTCPStream](help:command.opentcpstream) or [AcceptTCPStream](help:command.accepttcpstream). |

## Returns

The peer port, or 0 if unavailable. For an outgoing connection this is the server port. For an accepted connection it is the client’s source port, often assigned by the operating system.

## Usage example

```blitz
Print TCPStreamPort(client)
```
