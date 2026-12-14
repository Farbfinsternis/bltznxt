---
id: command.netgameupnp
kind: command
title: NetGameUPnP
symbol: NetGameUPnP
category: commands/networking/multiplayer
summary: Control whether a host requests UDP port forwarding from the router.
compat: new
see: [topic.network.internet, command.netgameforwarded, command.netgameport, command.netgamestun]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
NetGameUPnP enable
```

## Parameters

| Parameter | Description |
| --- | --- |
| enable | Use 0 to disable automatic port mapping or 1 to request it. Enabled by default. |

## Usage

Set this before hosting. The runtime also requests a mapping after host migration when enabled. It tries to remove the mapping on shutdown. Disabling UPnP leaves LAN discovery and the list server settings unchanged.

## Differences to Blitz3D

BLTZNXT exposes automatic router mapping as a per-program setting.

## Usage example

```blitz
NetGameUPnP 0
```
