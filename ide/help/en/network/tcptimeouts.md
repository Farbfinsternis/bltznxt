---
id: command.tcptimeouts
kind: command
title: TCPTimeouts
symbol: TCPTimeouts
category: commands/networking/tcp
summary: Set separate time limits for TCP reads and accepting new connections.
compat: original
see: [topic.network.streams, command.accepttcpstream, command.opentcpstream]
---

## Syntax

```blitz
TCPTimeouts read_millis,accept_millis
```

## Parameters

| Parameter | Description |
| --- | --- |
| read_millis | Read timeout in milliseconds. The default 0 waits indefinitely. |
| accept_millis | Accept timeout in milliseconds. The default 0 polls without waiting. |

## Usage

These settings apply across TCP streams and listeners in this program. A read timeout marks the stream as failed. Use ReadAvail to check for buffered bytes before a read. An accept timeout simply returns 0 and permits another attempt.

## Usage example

```blitz
TCPTimeouts 2000,0 ; bounded reads, poll for connections
```
