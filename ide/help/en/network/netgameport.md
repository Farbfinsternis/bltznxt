---
id: command.netgameport
kind: command
title: NetGamePort
symbol: NetGamePort
category: commands/networking/multiplayer
summary: Set the UDP port used for hosting and LAN discovery.
compat: new
see: [topic.network.multiplayer, command.hostnetgame, command.findnetgames, command.netgameip]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
NetGamePort port
```

## Parameters

| Parameter | Description |
| --- | --- |
| port | Port from 1 to 65535. Out-of-range values restore the default of 2350 unless externally overridden. |

## Usage

Choose the same port on each machine before searching or starting a session. A port in a direct join address overrides the destination port for that join. A second host on the same machine needs a different free port.

## Differences to Blitz3D

BLTZNXT lets the program select its own UDP game port.

## Usage example

```blitz
NetGamePort 2351
```
