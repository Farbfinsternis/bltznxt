---
id: command.opentcpstream
kind: command
title: OpenTCPStream
symbol: OpenTCPStream
category: commands/networking/tcp
summary: Connect to an IPv4 TCP server by host name or address.
compat: original
see: [topic.network.streams, command.createtcpserver, command.tcptimeouts, command.closetcpstream]
---

## Syntax

```blitz
client = OpenTCPStream(server$,server_port[,local_port])
```

## Parameters

| Parameter | Description |
| --- | --- |
| server$ | Host name or dotted IPv4 address. |
| server_port | TCP port on which the remote server listens. |
| local_port | Optional source port. The default 0 lets the system choose. |

## Returns

A connected stream handle, or 0 on lookup, bind or connection failure. The call waits for the connection attempt. [TCPTimeouts](help:command.tcptimeouts) controls reads and accepts, not this connection attempt.

## Usage example

```blitz
client = OpenTCPStream("127.0.0.1",28642)
If client Then WriteLine client,"hello"
```
