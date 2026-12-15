---
id: command.collisions
kind: command
title: Collisions
symbol: Collisions
category: commands/3d/global
summary: Sets how entities of one type collide with entities of another type.
compat: original
see: [command.entitytype, command.updateworld, command.clearcollisions, command.entitycollided]
aliases: [collision rule, physics, slide, stop]
---

## Syntax

```blitz
Collisions source_type, destination_type, method, response
```

## Parameters

| Parameter | Description |
|---|---|
| source_type | The type of the moving entities (see `EntityType`), 0 to 999. |
| destination_type | The type they collide with, 0 to 999. |
| method | 1 = sphere against sphere, 2 = sphere against the triangles of a mesh, 3 = sphere against a box (`EntityBox`). The source is always a sphere (`EntityRadius`). |
| response | 1 = stop, 2 = slide along, 3 = slide, but do not slide down slopes. |

## Returns

Nothing. The rule applies at every `UpdateWorld` until [ClearCollisions](help:command.clearcollisions). Several rules can exist for one source type.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
ground = CreatePlane() : PositionEntity ground, 0, -2, 0 : EntityType ground, 2
ball = CreateSphere() : PositionEntity ball, 0, 3, 5 : EntityType ball, 1
Collisions 1, 2, 2, 2
While Not KeyHit(1)
    TranslateEntity ball, 0, -0.05, 0   ; falls and stops on the ground
    UpdateWorld
    RenderWorld
    Flip
Wend
End
```
