---
id: command.confirm
kind: command
title: Confirm
symbol: Confirm
category: commands/basics/system
summary: Asks a question in a box with OK and Cancel and returns 1 for OK, 0 for Cancel.
compat: new
since: 0.11.0
see: [command.proceed, command.notify, command.apptitle]
aliases: [message box, ok cancel, question, dialog]
---

## Syntax

```blitz
answer = Confirm(msg$[, serious])
```

## Parameters

| Parameter | Description |
|---|---|
| msg$ | The question. |
| serious | Optional. Not 0 shows a warning symbol instead of the information symbol. Default 0. |

## Returns

1 if the user chose OK, 0 for Cancel or when the box was closed. For three choices use [Proceed](help:command.proceed).

## Differences to Blitz3D

`Confirm` comes from BlitzPlus; Blitz3D does not have it. It works as in BlitzPlus. Before BLTZNXT 0.11.0 it showed Yes and No instead of OK and Cancel and had no `serious` parameter.

## Example

```blitz
AppTitle "Editor"
If Confirm("Delete all objects?", True)
    Print "Deleted"
Else
    Print "Nothing changed"
EndIf
```
