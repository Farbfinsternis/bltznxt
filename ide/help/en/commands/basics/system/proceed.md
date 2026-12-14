---
id: command.proceed
kind: command
title: Proceed
symbol: Proceed
category: commands/basics/system
summary: Asks a question with Yes, No and Cancel and returns 1, 0 or -1.
compat: new
since: 0.11.0
see: [command.confirm, command.notify, command.apptitle]
aliases: [message box, yes no cancel, question, dialog, save changes]
---

## Syntax

```blitz
answer = Proceed(msg$[, serious])
```

## Parameters

| Parameter | Description |
|---|---|
| msg$ | The question. |
| serious | Optional. Not 0 shows a warning symbol instead of the information symbol. Default 0. |

## Returns

| Value | Meaning |
|---|---|
| 1 | Yes |
| 0 | No |
| -1 | Cancel, or the box was closed |

## Differences to Blitz3D

`Proceed` comes from BlitzPlus; Blitz3D does not have it. It works as in BlitzPlus. Before BLTZNXT 0.11.0 it showed only OK and Cancel, returned 1 or 0 and had no `serious` parameter.

## Example

```blitz
AppTitle "Editor"
Select Proceed("Save the changes before closing?")
    Case 1
        Print "Saving and closing"
    Case 0
        Print "Closing without saving"
    Case -1
        Print "Staying in the editor"
End Select
```
