---
id: command.addanimseq
kind: command
title: AddAnimSeq
symbol: AddAnimSeq
category: commands/3d/entity-animation
summary: Turns the keys set with SetAnimKey into a new animation sequence.
compat: original
see: [command.setanimkey, command.animate, command.extractanimseq]
aliases: [create animation, new sequence]
---

## Syntax

```blitz
sequence = AddAnimSeq(entity, length)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| length | Number of frames of the sequence. |

## Returns

The number of the new sequence, counted from 0. The first call gives the entity its animation and takes in its children as they are now; children added later are not animated.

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
    Flip
Wend
End
```
