---
id: command.setanimkey
kind: command
title: SetAnimKey
symbol: SetAnimKey
category: commands/3d/entity-animation
summary: Stores the present position, rotation and scale of an entity as a key frame.
compat: original
see: [command.addanimseq, command.animate]
aliases: [keyframe, record animation]
---

## Syntax

```blitz
SetAnimKey entity, frame[, pos_key][, rot_key][, scale_key]
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| frame | The frame number of the key. |
| pos_key, rot_key, scale_key | Optional. True (default) stores the local position, rotation or scale. |

## Returns

Nothing. Collect the keys first, then call `AddAnimSeq` to turn them into a sequence; frames between two keys are blended, rotations along the shortest way.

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
Animate cube, 2, 0.5, slide
While Not KeyHit(1)
    UpdateWorld
    RenderWorld
    Flip
Wend
End
```
