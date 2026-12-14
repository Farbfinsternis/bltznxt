---
id: command.apptitle
kind: command
title: AppTitle
symbol: AppTitle
category: commands/basics/system
summary: Sets the title of the program window and an optional question shown when the window is closed.
compat: original
see: [command.notify, command.confirm]
aliases: [window title, caption, close prompt]
---

## Syntax

```blitz
AppTitle title$[, close_prompt$]
```

## Parameters

| Parameter | Description |
|---|---|
| title$ | Text in the title bar of the window. It is also the title of the boxes from [Notify](help:command.notify), [Confirm](help:command.confirm) and [Proceed](help:command.proceed). |
| close_prompt$ | Optional. If it is set, closing the window shows this text with OK and Cancel, and only OK ends the program. Default: no question. |

## Returns

Nothing. `AppTitle` works before and after `Graphics`; called later, it changes the title of the open window.

Without `AppTitle` the window is called "BLTZNXT"; Blitz3D leaves the title empty.

## Example

```blitz
AppTitle "Space Miner", "Quit the game? Unsaved progress is lost."
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    Text 10, 10, "Close the window to see the question, or press Escape."
    Flip
Wend
End
```
