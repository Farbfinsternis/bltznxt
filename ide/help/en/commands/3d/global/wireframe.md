---
id: command.wireframe
kind: command
title: Wireframe
symbol: Wireframe
category: commands/3d/global
summary: Draws the 3D scene as lines instead of filled triangles.
compat: original
see: [command.entityfx, command.renderworld]
aliases: [wire, debug view, edges]
---

## Syntax

```blitz
Wireframe enable
```

## Parameters

| Parameter | Description |
|---|---|
| enable | True draws only the edges of triangles, False draws them filled. |

## Returns

Nothing. Applies to all following `RenderWorld` calls.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
Wireframe True
While Not KeyHit(1)
    TurnEntity cube, 1, 1, 0
    RenderWorld
    Flip
Wend
End
```
