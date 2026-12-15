---
id: command.clearcollisions
kind: command
title: ClearCollisions
symbol: ClearCollisions
category: commands/3d/global
summary: Removes all rules set with Collisions.
compat: original
see: [command.collisions]
aliases: [reset collisions]
---

## Syntax

```blitz
ClearCollisions
```

## Returns

Nothing. Entities keep their types, but nothing collides until new rules are set.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
Collisions 1, 2, 2, 2
ClearCollisions
While Not KeyHit(1)
    UpdateWorld
    RenderWorld
    Flip
Wend
End
```
