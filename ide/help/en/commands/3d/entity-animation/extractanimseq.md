---
id: command.extractanimseq
kind: command
title: ExtractAnimSeq
symbol: ExtractAnimSeq
category: commands/3d/entity-animation
summary: Creates a sequence from a range of frames of another sequence.
compat: original
see: [command.animate, command.loadanimseq, command.addanimseq]
aliases: [split animation, walk cycle, cut frames]
---

## Syntax

```blitz
sequence = ExtractAnimSeq(entity, first_frame, last_frame[, anim_seq])
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| first_frame, last_frame | The range of frames. |
| anim_seq | Optional. The sequence to take them from. Default 0, the whole animation of the file. |

## Returns

The number of the new sequence, or -1 if the entity has no animation. Models often store all movements one after the other in sequence 0; cut them into walk, run and jump this way.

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
firsthalf = ExtractAnimSeq(cube, 0, 30, slide)
Animate cube, 2, 0.5, firsthalf
While Not KeyHit(1)
    UpdateWorld
    RenderWorld
    Flip
Wend
End
```
