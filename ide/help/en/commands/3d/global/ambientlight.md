---
id: command.ambientlight
kind: command
title: AmbientLight
symbol: AmbientLight
category: commands/3d/global
summary: Sets the light that reaches every surface from all sides.
compat: original
see: [command.createlight, command.entitycolor]
aliases: [ambient, base light, darkness]
---

## Syntax

```blitz
AmbientLight red#, green#, blue#
```

## Parameters

| Parameter | Description |
|---|---|
| red#, green#, blue# | The color, 0 to 255 each. Default 127, 127, 127. |

## Returns

Nothing. Surfaces that no light reaches show this color. 0, 0, 0 makes the unlit sides black.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
AmbientLight 20, 20, 60
While Not KeyHit(1)
    TurnEntity cube, 0, 1, 0
    RenderWorld
    Flip
Wend
End
```
