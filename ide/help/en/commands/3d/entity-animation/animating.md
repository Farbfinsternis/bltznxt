---
id: command.animating
kind: command
title: Animating
symbol: Animating
category: commands/3d/entity-animation
summary: Returns 1 if an entity is animating.
compat: original
see: [command.animate, command.animtime]
aliases: [is playing, animation finished]
---

## Syntax

```blitz
playing = Animating(entity)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |

## Returns

1 while an animation or a transition runs, 0 if it was stopped, played to the end in mode 3, or the entity has no animation.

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
Animate cube, 3, 0.5, slide
While Not KeyHit(1)
    UpdateWorld
    RenderWorld
    If Animating(cube) Then Text 10, 10, "Moving" Else Text 10, 10, "Arrived"
    Flip
Wend
End
```
