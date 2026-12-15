---
id: command.animlength
kind: command
title: AnimLength
symbol: AnimLength
category: commands/3d/entity-animation
summary: Returns the length of the current animation sequence of an entity.
compat: original
see: [command.animtime, command.animseq, command.addanimseq]
aliases: [frame count, number of frames]
---

## Syntax

```blitz
length = AnimLength(entity)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |

## Returns

The number of frames of the sequence last set with `Animate` or `SetAnimTime`; -1 if the entity has no animation.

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
Animate cube, 1, 1, slide
RenderWorld
Text 10, 10, "Length " + AnimLength(cube)
Flip
WaitKey
End
```
