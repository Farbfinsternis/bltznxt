---
id: command.createtcpserver
kind: command
title: CreateTCPServer
symbol: CreateTCPServer
category: commands/networking/tcp
summary: Listen for incoming IPv4 TCP connections on a local port.
compat: original
see: [topic.network.streams, command.accepttcpstream, command.closetcpserver, command.opentcpstream]
---

## Syntax

```blitz
listener = CreateTCPServer(port)
```

## Parameters

| Parameter | Description |
| --- | --- |
| port | Local TCP port to listen on. Choose a free port from 1 to 65535. |

## Returns

A server handle, or 0 if the socket cannot bind or listen. Use [AcceptTCPStream](help:command.accepttcpstream) to get a separate stream for each connection. Read and write on those streams. The listener itself carries no application data.

## Usage example

```blitz
listener = CreateTCPServer(28642)
```
