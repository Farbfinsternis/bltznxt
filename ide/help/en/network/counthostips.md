---
id: command.counthostips
kind: command
title: CountHostIPs
symbol: CountHostIPs
category: commands/networking/ipv4
summary: Resolve a host name and replace the list of IPv4 addresses available through HostIP.
compat: original
see: [topic.network.streams, command.hostip, command.dottedip]
---

## Syntax

```blitz
count = CountHostIPs(host_name$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| host_name$ | Host name or numeric IPv4 string, for example localhost. |

## Returns

Number of entries, or 0 if resolution fails. A failed lookup also clears the previous list. A name can return more than one entry for the same address.

## Usage example

```blitz
If CountHostIPs("localhost") Then Print DottedIP(HostIP(1))
```
