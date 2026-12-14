---
id: command.netgamelog
kind: command
title: NetGameLog
symbol: NetGameLog
category: commands/networking/multiplayer
summary: Write a local diagnostic timeline for discovery, connections and host changes.
compat: new
see: [topic.network.diagnostics, command.netgameserverstatus, command.netgameforwarded, command.netgamereport]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
NetGameLog file$
```

## Parameters

| Parameter | Description |
| --- | --- |
| file$ | Writable log path, or an empty string to stop logging. |

## Usage

Opening a log replaces its previous contents. An empty path closes it. A log path supplied by the environment or the .net file overrides this command. If opening fails, check standard error and the directory permissions.

## Differences to Blitz3D

The built-in log traces the BLTZNXT protocol, including both IPv4 and IPv6 attempts.

## Usage example

```blitz
NetGameLog "session.log"
count = FindNetGames()
NetGameLog ""
```
