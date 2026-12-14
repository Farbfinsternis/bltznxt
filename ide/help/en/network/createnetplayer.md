---
id: command.createnetplayer
kind: command
title: CreateNetPlayer
symbol: CreateNetPlayer
category: commands/networking/multiplayer
summary: Register a player owned by this program in the active game.
compat: original
see: [topic.network.multiplayer, command.deletenetplayer, command.netplayerlocal, command.netplayername]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
player = CreateNetPlayer(name$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| name$ | Display name for this local player. Keep it within 1,024 bytes. |

## Returns

A nonzero session-specific player ID, or 0 if the session was lost or local IDs are exhausted. Other programs receive event 100. Add the player to your own roster immediately. You can have several local players.

## Errors

Calling this without an active session raises `Multiplayer game not started`.

## Usage example

```blitz
me = CreateNetPlayer("Robin")
If me = 0 Then RuntimeError "Cannot create player"
```
