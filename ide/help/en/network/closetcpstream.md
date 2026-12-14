---
id: command.closetcpstream
kind: command
title: CloseTCPStream
symbol: CloseTCPStream
category: commands/networking/tcp
summary: Close one outgoing or accepted TCP connection.
compat: original
see: [topic.network.streams, command.accepttcpstream, command.closetcpserver]
---

## Syntax

```blitz
CloseTCPStream tcp_stream
```

## Parameters

| Parameter | Description |
| --- | --- |
| tcp_stream | Connected stream returned by [OpenTCPStream](help:command.opentcpstream) or [AcceptTCPStream](help:command.accepttcpstream). |

## Usage

The peer can detect end of stream after reading any remaining bytes. Closing an accepted connection leaves its listener and the other clients open. An unknown handle is ignored.

## Usage example

```blitz
CloseTCPStream peer
```
