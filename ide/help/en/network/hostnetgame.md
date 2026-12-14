---
id: command.hostnetgame
kind: command
title: HostNetGame
symbol: HostNetGame
category: commands/networking/multiplayer
summary: Start a named multiplayer session as the host.
compat: original
see: [topic.network.multiplayer, command.joinnetgame, command.netgameport, command.netgamehost, command.stopnetgame]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
result = HostNetGame(game_name$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| game_name$ | Room name advertised to other players. |

## Returns

2 on success or 0 on failure, for example when the UDP game port is already in use. Set the application ID and port first. Create local players only after success. Starting a second session raises Multiplayer game already started.

## Usage example

```blitz
If HostNetGame("Workshop") = 2 Then Print "Hosting"
```
