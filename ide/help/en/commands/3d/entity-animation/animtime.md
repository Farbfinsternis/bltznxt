---
id: command.animtime
kind: command
title: AnimTime
symbol: AnimTime
category: commands/3d/entity-animation
summary: Returns the current frame of the animation of an entity.
compat: original
see: [command.setanimtime, command.animlength, command.animate]
aliases: [current frame, animation position]
---

## Syntax

```blitz
frame# = AnimTime(entity)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |

## Returns

The current frame as a float, from 0 to the length of the sequence; -1 if the entity has no animation.

## Errors

Runtime error `Entity does not exist` if `entity` is not valid.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
PositionEntity cube, -3, 0, 6 : SetAnimKey cube, 0
PositionEntity cube, 3, 0, 6 : TurnEntity cube, 0, 180, 0 : SetAnimKey cube, 60
slide = AddAnimSeq(cube, 60)
Animate cube, 1, 0.5, slide
While Not KeyHit(1)
    UpdateWorld
    RenderWorld
    Text 10, 10, "Frame " + AnimTime(cube) + " of " + AnimLength(cube)
    Flip
Wend
End
```
