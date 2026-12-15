---
id: command.animate
kind: command
title: Animate
symbol: Animate
category: commands/3d/entity-animation
summary: Starts, changes or stops the animation of an entity.
compat: original
see: [command.animating, command.animtime, command.setanimtime, command.extractanimseq, command.loadanimmesh, command.updateworld]
aliases: [play animation, run cycle, walk animation, loop]
---

## Syntax

```blitz
Animate entity[, mode][, speed#][, sequence][, transition#]
```

## Parameters

| Parameter | Description |
|---|---|
| entity | An entity with an animation, for example from `LoadAnimMesh` or `AddAnimSeq`. |
| mode | Optional. 0 = stop, 1 = loop (default), 2 = ping-pong: forward, then backward, 3 = play once and stop at the end. |
| speed# | Optional. Frames per `UpdateWorld` step. Default 1; negative plays backward, from the end. |
| sequence | Optional. Number of the sequence. Default 0, the whole animation of the file. |
| transition# | Optional. Number of steps to blend from the present pose into the first frame of the sequence. Default 0, a hard cut. |

## Returns

Nothing. The animation advances in `UpdateWorld`, by `speed# * elapsed_time`. It moves the entity and its children, the bones of a skinned mesh, and changes morph weights. Mode 0, or speed 0 without a transition, stops it where it is. A hidden entity does not animate.

## Errors

Runtime error `Entity does not exist` if `entity` is not valid. Runtime error `Entity has no animation` if the entity has no animation.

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
