---
id: command.setanimtime
kind: command
title: SetAnimTime
symbol: SetAnimTime
category: commands/3d/entity-animation
summary: Sets an entity to a frame of its animation and stops it there.
compat: original
see: [command.animtime, command.animate]
aliases: [goto frame, pose, scrub]
---

## Syntax

```blitz
SetAnimTime entity, time#[, sequence]
```

## Parameters

| Parameter | Description |
|---|---|
| entity | An entity with an animation. |
| time# | The frame; fractions are blended between the keys. Values beyond the length wrap around. |
| sequence | Optional. The sequence, default 0. |

## Returns

Nothing. The entity takes the pose of that frame at once, without `UpdateWorld`, and its animation is stopped. Use it to drive an animation by your own clock, for example from the mouse.

## Errors

Runtime error `Entity does not exist` if `entity` is not valid. Runtime error `Entity has not animation` if the entity has no animation.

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
While Not KeyHit(1)
    SetAnimTime cube, MouseX() / 640.0 * 60, slide
    RenderWorld
    Text 10, 10, "Move the mouse"
    Flip
Wend
End
```
