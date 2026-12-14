---
id: command.netgamestun
kind: command
title: NetGameStun
symbol: NetGameStun
category: commands/networking/multiplayer
summary: Choose the STUN servers used to discover public IPv4 port mappings for NAT traversal.
compat: new
see: [topic.network.internet, command.netgameserver, command.netgameupnp, command.netgamelog]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
NetGameStun servers$
```

## Parameters

| Parameter | Description |
| --- | --- |
| servers$ | Comma-separated host:port pairs. An empty string disables STUN. |

## Usage

Set this before the next host or join attempt. The runtime uses STUN only with a list server configured. The default servers are stun.l.google.com:19302 and stun.cloudflare.com:3478. A stable mapping can help peers connect through NAT. STUN does not relay game data.

## Differences to Blitz3D

The multiplayer runtime supports NAT traversal using configurable STUN servers.

## Usage example

```blitz
NetGameStun "" ; disable STUN
```
