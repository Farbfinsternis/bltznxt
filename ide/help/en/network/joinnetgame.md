---
id: command.joinnetgame
kind: command
title: JoinNetGame
symbol: JoinNetGame
category: commands/networking/multiplayer
summary: Join a multiplayer session by name and address or search for a matching game.
compat: changed
see: [topic.network.multiplayer, command.findnetgames, command.netgameip, command.hostnetgame]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
joined = JoinNetGame(game_name$,ip_address$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| game_name$ | Room name, compared without case. An empty string accepts any name. |
| ip_address$ | Host name, IPv4 or IPv6 address. Use [2001:db8::1]:2351 for IPv6 with a port. An empty string or 0.0.0.0 triggers discovery. |

## Returns

1 on success, 0 on failure. The runtime reports the reason on standard error. Use a fresh result from [FindNetGames](help:command.findnetgames) to retain alternate addresses and list server connection information. Stop an existing session first.

## Differences to Blitz3D

An empty name accepts any game. Host names, explicit ports and IPv6 addresses are supported.

## Usage example

```blitz
If JoinNetGame("Workshop","127.0.0.1") Then Print "Joined"
```
