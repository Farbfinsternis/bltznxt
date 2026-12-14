---
id: command.hostip
kind: command
title: HostIP
symbol: HostIP
category: commands/networking/ipv4
summary: Read one IPv4 address from the most recent CountHostIPs lookup.
compat: original
see: [topic.network.streams, command.counthostips, command.dottedip]
---

## Syntax

```blitz
ip = HostIP(host_index)
```

## Parameters

| Parameter | Description |
| --- | --- |
| host_index | Position from 1 through the count returned by [CountHostIPs](help:command.counthostips). |

## Returns

An integer in host byte order, or 0 outside the list. Save the value before resolving a different host. Pass it directly to [SendUDPMsg](help:command.sendudpmsg) or format it with [DottedIP](help:command.dottedip).

## Usage example

```blitz
For i = 1 To CountHostIPs("localhost") : Print DottedIP(HostIP(i)) : Next
```
