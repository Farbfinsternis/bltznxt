---
id: command.stopnetgame
kind: command
title: StopNetGame
symbol: StopNetGame
category: commands/networking/multiplayer
summary: Leave the current session and release its network resources.
compat: original
see: [topic.network.migration, command.startnetgame, command.netgamehost, command.deletenetplayer]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
StopNetGame
```

## Usage

This ends participation for every local player. Discard all player IDs. Remaining peers may elect a new host. Calling this with no session is harmless. Call it before switching rooms or recovering from event 200.

## Usage example

```blitz
StopNetGame
```
