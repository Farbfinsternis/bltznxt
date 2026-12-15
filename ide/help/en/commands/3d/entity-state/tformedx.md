---
id: command.tformedx
kind: command
title: TFormedX
symbol: TFormedX
category: commands/3d/entity-state
summary: Returns the X part of the last result of TFormPoint, TFormVector or TFormNormal.
compat: original
see: [command.tformedy, command.tformedz, command.tformpoint]
aliases: [transformed, tform result]
---

## Syntax

```blitz
value# = TFormedX()
```

## Returns

The X coordinate of the last result of [TFormPoint](help:command.tformpoint), [TFormVector](help:command.tformvector) or [TFormNormal](help:command.tformnormal). The three results share one store, so read them before the next transformation.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
PositionEntity cam, 5, 0, 0
TFormPoint 0, 0, 0, 0, cam
Text 10, 10, "World origin seen from the camera: " + TFormedX() + ", " + TFormedY() + ", " + TFormedZ()
Flip
WaitKey
End
```
