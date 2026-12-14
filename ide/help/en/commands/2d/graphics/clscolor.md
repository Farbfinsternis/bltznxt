---
id: command.clscolor
kind: command
title: ClsColor
symbol: ClsColor
category: commands/2d/graphics
summary: Sets the colour that Cls uses.
compat: original
see: [command.cls, command.color]
aliases: [background colour, clear colour]
---

## Syntax

```blitz
ClsColor red, green, blue
```

## Parameters

| Parameter | Description |
|---|---|
| red, green, blue | Colour components from 0 to 255. |

## Returns

Nothing. The colour applies to every buffer until the next `ClsColor` or `Graphics`. It is also the colour of the space that `Print` scrolls in.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
ClsColor 0, 0, 80
Cls
Text 10, 10, "Dark blue background"
Flip
WaitKey
End
```
