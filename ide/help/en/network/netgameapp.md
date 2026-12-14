---
id: command.netgameapp
kind: command
title: NetGameApp
symbol: NetGameApp
category: commands/networking/multiplayer
summary: Choose which programs can discover and join one another.
compat: new
see: [topic.network.multiplayer, command.findnetgames, command.hostnetgame, command.joinnetgame]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
NetGameApp id$
```

## Parameters

| Parameter | Description |
| --- | --- |
| id$ | Application identifier. By default it is an empty string. |

## Usage

Set the same ID before discovery, hosting or joining on each machine. The comparison ignores case. Use different IDs for incompatible versions of your game. A room name only distinguishes sessions within the same application.

## Differences to Blitz3D

The ID separates compatible programs without a DirectPlay application registration.

## Usage example

```blitz
NetGameApp "workshop-v1"
```
