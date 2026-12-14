---
id: command.tcpstreamip
kind: command
title: TCPStreamIP
symbol: TCPStreamIP
category: commands/networking/tcp
summary: Get the remote IPv4 address of a connected TCP stream.
compat: original
see: [topic.network.streams, command.tcpstreamport, command.dottedip]
---

## Syntax

```blitz
ip = TCPStreamIP(tcp_stream)
```

## Parameters

| Parameter | Description |
| --- | --- |
| tcp_stream | Connected stream returned by [OpenTCPStream](help:command.opentcpstream) or [AcceptTCPStream](help:command.accepttcpstream). |

## Returns

The peer address as an integer, or 0 if unavailable. On the client this identifies the server. On an accepted stream it identifies the connecting client.

## Usage example

```blitz
Print DottedIP(TCPStreamIP(peer))
```
