---
id: command.netgamehost
kind: command
title: NetGameHost
symbol: NetGameHost
category: commands/networking/multiplayer
summary: Check whether this program currently hosts the session.
compat: new
see: [topic.network.migration, command.hostnetgame, command.netmsgtype, command.stopnetgame]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
hosting = NetGameHost()
```

## Returns

1 while hosting, including after a takeover. Returns 0 on a client, outside a session or after session loss. Check the current value for host-only work instead of caching the result of [StartNetGame](help:command.startnetgame).

## Differences to Blitz3D

The host role can be queried after a migration as well as at startup.

## Usage example

```blitz
If NetGameHost() Then Print "Host controls enabled"
```
