---
id: command.deletenetplayer
kind: command
title: DeleteNetPlayer
symbol: DeleteNetPlayer
category: commands/networking/multiplayer
summary: Remove a local player while keeping the session open.
compat: original
see: [topic.network.multiplayer, command.createnetplayer, command.netplayerlocal, command.stopnetgame]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
DeleteNetPlayer player
```

## Parameters

| Parameter | Description |
| --- | --- |
| player | Player ID from [CreateNetPlayer](help:command.createnetplayer) or a player event. |

## Usage

Other programs receive event 101. Remove the player from your own roster too. The runtime ignores remote or unknown IDs and calls made outside a session.

## Usage example

```blitz
DeleteNetPlayer me
```
