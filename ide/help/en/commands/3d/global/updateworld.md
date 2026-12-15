---
id: command.updateworld
kind: command
title: UpdateWorld
symbol: UpdateWorld
category: commands/3d/global
summary: Moves animations on and handles collisions.
compat: original
see: [command.renderworld, command.collisions, command.animate]
aliases: [update, physics step, collision check]
---

## Syntax

```blitz
UpdateWorld [elapsed_time#]
```

## Parameters

| Parameter | Description |
|---|---|
| elapsed_time# | Optional. How far animations move on: 1 is one step, 0.5 half a step. Default 1. |

## Returns

Nothing. First all animations move on, then every entity with an `EntityType` is moved from its position at the last `UpdateWorld` to the new one, and the rules of [Collisions](help:command.collisions) apply. Call it once per frame, before `RenderWorld`.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
EntityType cube, 2
ball = CreateSphere() : PositionEntity ball, -3, 0, 5 : EntityType ball, 1
Collisions 1, 2, 2, 1
While Not KeyHit(1)
    MoveEntity ball, 0.05, 0, 0
    UpdateWorld
    RenderWorld
    Flip
Wend
End
```
