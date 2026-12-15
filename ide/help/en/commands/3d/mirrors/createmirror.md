---
id: command.createmirror
kind: command
title: CreateMirror
symbol: CreateMirror
category: commands/3d/mirrors
summary: Creates a mirror plane that reflects the scene.
compat: original
see: [command.createplane, command.entityalpha]
aliases: [reflection, water reflection, shiny floor]
---

## Syntax

```blitz
mirror = CreateMirror([parent])
```

## Parameters

| Parameter | Description |
|---|---|
| parent | Optional. Parent entity; default 0. |

## Returns

The mirror: the endless plane y = 0 in its own space. It draws nothing itself: `RenderWorld` draws the scene a second time, reflected at that plane. Put a half transparent plane or floor over it for water or polished stone. Each mirror costs a whole extra pass.

## Errors

Runtime error `Parent entity does not exist` if `parent` is not 0 and not valid.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
PositionEntity cam, 0, 2, -5 : RotateEntity cam, 20, 0, 0
mirror = CreateMirror()
floor = CreatePlane() : EntityColor floor, 0, 0, 150 : EntityAlpha floor, 0.5
cube = CreateCube() : PositionEntity cube, 0, 1.5, 3
While Not KeyHit(1)
    TurnEntity cube, 0.5, 1, 0
    RenderWorld
    Flip
Wend
End
```
