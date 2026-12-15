---
id: command.resetentity
kind: command
title: ResetEntity
symbol: ResetEntity
category: commands/3d/entity-collision
summary: Forgets the previous position of an entity, so the next UpdateWorld does not move it through collisions.
compat: original
see: [command.updateworld, command.entitytype, command.positionentity]
aliases: [teleport, warp, respawn]
---

## Syntax

```blitz
ResetEntity entity
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |

## Returns

Nothing. `UpdateWorld` moves an entity with a collision type along the line from its position at the last `UpdateWorld` to the new one and stops it at obstacles. After a jump, for example a respawn, call `ResetEntity` so it appears at the new place directly. It also clears the list of collisions. The position itself does not change.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
PositionEntity cam, 0, 8, -8 : RotateEntity cam, 45, 0, 0
ball = CreateSphere() : EntityType ball, 1
wall = CreateCube() : PositionEntity wall, 0, 0, 6 : ScaleEntity wall, 4, 1, 0.5 : EntityType wall, 2
Collisions 1, 2, 2, 2
While Not KeyHit(1)
    MoveEntity ball, (KeyDown(205) - KeyDown(203)) * 0.1, 0, (KeyDown(200) - KeyDown(208)) * 0.1
    If KeyHit(57)
        PositionEntity ball, 0, 0, 10   ; behind the wall
        ResetEntity ball
    EndIf
    UpdateWorld
    RenderWorld
    Text 10, 10, "Arrows: move, Space: jump behind the wall"
    Flip
Wend
End
```
