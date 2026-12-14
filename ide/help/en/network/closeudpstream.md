---
id: command.closeudpstream
kind: command
title: CloseUDPStream
symbol: CloseUDPStream
category: commands/networking/udp
summary: Release a UDP socket and discard its buffered data.
compat: original
see: [topic.network.streams, command.createudpstream, command.sendudpmsg]
---

## Syntax

```blitz
CloseUDPStream udp_stream
```

## Parameters

| Parameter | Description |
| --- | --- |
| udp_stream | Open handle returned by [CreateUDPStream](help:command.createudpstream). |

## Usage

Send any pending message first. Closing the stream discards both unread bytes and unsent output. Closing an invalid or already closed handle raises the runtime error UDP Stream does not exist.

## Usage example

```blitz
CloseUDPStream socket
```
