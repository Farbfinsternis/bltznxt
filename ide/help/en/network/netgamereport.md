---
id: command.netgamereport
kind: command
title: NetGameReport
symbol: NetGameReport
category: commands/networking/multiplayer
summary: Submit a diagnostic string to the configured list server and wait for confirmation.
compat: new
see: [topic.network.diagnostics, command.netgamelog, command.netgameserver, command.netgameserverstatus]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
sent = NetGameReport(text$)
```

## Parameters

| Parameter | Description |
| --- | --- |
| text$ | Report body, at most 16,384 bytes. Exclude private information. |

## Returns

1 for HTTP 200 with the reply ok, otherwise 0. The request can block for up to ten seconds. An unset server, oversized report or failed request produces a diagnostic on standard error. Review the text with the user before sending.

## Differences to Blitz3D

The BLTZNXT list server protocol accepts application-defined diagnostic reports.

## Usage example

```blitz
If approved Then sent = NetGameReport(reportText$)
```
