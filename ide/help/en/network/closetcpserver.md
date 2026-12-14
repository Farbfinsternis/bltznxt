---
id: command.closetcpserver
kind: command
title: CloseTCPServer
symbol: CloseTCPServer
category: commands/networking/tcp
summary: Stop listening and close all streams still owned by this TCP server.
compat: original
see: [topic.network.streams, command.createtcpserver, command.closetcpstream]
---

## Syntax

```blitz
CloseTCPServer tcp_server
```

## Parameters

| Parameter | Description |
| --- | --- |
| tcp_server | Listener handle returned by [CreateTCPServer](help:command.createtcpserver). |

## Usage

This also closes every connection accepted by this listener. Discard those stream handles. Outgoing streams opened with [OpenTCPStream](help:command.opentcpstream) have separate lifetimes. An unknown server handle is ignored.

## Usage example

```blitz
CloseTCPServer listener
```
