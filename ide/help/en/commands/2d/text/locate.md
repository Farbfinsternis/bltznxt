---
id: command.locate
kind: command
title: Locate
symbol: Locate
category: commands/2d/text
summary: Moves the text cursor that Print, Write and Input use.
compat: changed
since: 0.11.0
see: [command.print, command.write, command.input]
aliases: [cursor position, text position, gotoxy]
---

## Syntax

```blitz
Locate x, y
```

## Parameters

| Parameter | Description |
|---|---|
| x, y | New position of the text cursor in pixels, from the top left of the screen. Values outside the screen are moved to its edge. |

## Returns

Nothing. The next [Print](help:command.print), [Write](help:command.write) or [Input](help:command.input) starts there. [Text](help:command.text) is not affected.

## Differences to Blitz3D

Before `Graphics` there is no screen in BLTZNXT, only the console: there `x` is the column and `y` the row, counted from 0, and `Locate` only works in a terminal that understands ANSI codes. Before 0.11.0 this was also the case after `Graphics`.

## Example

```blitz
Graphics 640, 480, 0, 2
Locate 250, 200
Print "GAME OVER"
Locate 250, 230
Print "Press any key"
WaitKey
End
```
