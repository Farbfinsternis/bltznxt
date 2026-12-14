---
id: command.netgameforwarded
kind: command
title: NetGameForwarded
symbol: NetGameForwarded
category: commands/networking/multiplayer
summary: Check the current host’s UPnP port mapping status.
compat: new
see: [topic.network.diagnostics, command.netgameupnp, command.netgamehost, command.netgamelog]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
state = NetGameForwarded()
```

## Returns

-1 while the request is pending, 1 for a successful mapping, 0 otherwise, including on clients. Poll later instead of waiting in a tight loop. A successful router mapping cannot guarantee a connection through an upstream NAT.

## Differences to Blitz3D

The program can report the outcome of an automatic UPnP request while hosting.

## Usage example

```blitz
If NetGameForwarded() = -1 Then Print "Checking router"
```
