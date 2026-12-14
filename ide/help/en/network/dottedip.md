---
id: command.dottedip
kind: command
title: DottedIP
symbol: DottedIP
category: commands/networking/ipv4
summary: Format an integer IPv4 address as four decimal numbers separated by dots.
compat: original
see: [topic.network.streams, command.hostip, command.tcpstreamip, command.udpmsgip]
---

## Syntax

```blitz
address$ = DottedIP(ip)
```

## Parameters

| Parameter | Description |
| --- | --- |
| ip | IPv4 address as a 32-bit integer in host byte order. |

## Returns

A string such as 127.0.0.1. The high byte appears first. A negative integer still represents a valid bit pattern, so test received addresses against zero rather than testing their sign.

## Usage example

```blitz
Print DottedIP(2130706433) ; 127.0.0.1
```
