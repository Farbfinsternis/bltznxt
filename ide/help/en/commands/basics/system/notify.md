---
id: command.notify
kind: command
title: Notify
symbol: Notify
category: commands/basics/system
summary: Shows a message in a box with an OK button and waits until it is closed.
compat: new
since: 0.11.0
see: [command.confirm, command.proceed, command.apptitle]
aliases: [message box, messagebox, alert, dialog]
---

## Syntax

```blitz
Notify msg$[, serious]
```

## Parameters

| Parameter | Description |
|---|---|
| msg$ | The message. |
| serious | Optional. Not 0 shows a warning symbol instead of the information symbol. Default 0. |

## Returns

Nothing. The program waits until the box is closed. Its title is the one set with [AppTitle](help:command.apptitle).

## Differences to Blitz3D

`Notify` comes from BlitzPlus; Blitz3D does not have it. It works as in BlitzPlus. Before BLTZNXT 0.11.0 it had no `serious` parameter.

## Example

```blitz
AppTitle "Backup"
Notify "The backup is complete."
Notify "The disk is almost full!", True
```
