---
id: command.netgameip
kind: command
title: NetGameIP
symbol: NetGameIP
category: commands/networking/multiplayer
summary: Get a discovered game’s address in the form expected by JoinNetGame.
compat: new
see: [topic.network.internet, command.findnetgames, command.netgamelan, command.joinnetgame]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
address$ = NetGameIP(index)
```

## Parameters

| Parameter | Description |
| --- | --- |
| index | Entry from 1 through the number returned by the latest [FindNetGames](help:command.findnetgames) call. |

## Returns

An address string, or an empty string outside the list. A nondefault port appears after a colon, with brackets around IPv6 addresses. Pass the string unchanged so the runtime can try the other addresses for this listing too.

## Differences to Blitz3D

The program can retain the selected IPv4 or IPv6 destination from its own room picker.

## Usage example

```blitz
joined = JoinNetGame(NetGameName(i),NetGameIP(i))
```
