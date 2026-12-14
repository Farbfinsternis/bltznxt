---
id: command.accepttcpstream
kind: command
title: AcceptTCPStream
symbol: AcceptTCPStream
category: commands/networking/tcp
summary: Accept one pending connection and return its bidirectional TCP stream.
compat: original
see: [topic.network.streams, command.createtcpserver, command.tcptimeouts, command.closetcpstream]
---

## Syntax

```blitz
peer = AcceptTCPStream(tcp_server)
```

## Parameters

| Parameter | Description |
| --- | --- |
| tcp_server | Listener handle returned by [CreateTCPServer](help:command.createtcpserver). |

## Returns

A new stream handle, or 0 for no pending connection, timeout, invalid listener or socket failure. By default this polls immediately. Call once per frame or repeat until the queue is empty.

## Usage example

```blitz
peer = AcceptTCPStream(listener)
If peer Then Print DottedIP(TCPStreamIP(peer))
```
