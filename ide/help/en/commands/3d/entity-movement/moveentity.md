---
id: command.moveentity
kind: command
title: MoveEntity
symbol: MoveEntity
category: commands/3d/entity-movement
summary: Moves an entity along its own axes, for example forward in the direction it faces.
compat: original
see: [command.translateentity, command.turnentity, command.positionentity]
aliases: [move forward, walk, strafe, drive]
---

## Syntax

```blitz
MoveEntity entity, x#, y#, z#
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |
| x# | Distance to the right of the entity (negative: left). |
| y# | Distance upwards along the entity's own up axis. |
| z# | Distance forwards along the direction the entity faces (negative: backwards). |

## Returns

Nothing. The step is turned by the entity's own rotation, so `MoveEntity cam, 0, 0, 1` always goes one unit in the direction of view. The scale of the entity does not change the distance. To move along the axes of the parent or the world instead, use [TranslateEntity](help:command.translateentity).

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

Arrow keys: up and down move, left and right turn.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
For i = 1 To 20
    cube = CreateCube()
    PositionEntity cube, Rnd(-20, 20), 0, Rnd(-20, 20)
Next
While Not KeyHit(1)
    If KeyDown(200) Then MoveEntity cam, 0, 0, 0.2
    If KeyDown(208) Then MoveEntity cam, 0, 0, -0.2
    If KeyDown(203) Then TurnEntity cam, 0, 2, 0
    If KeyDown(205) Then TurnEntity cam, 0, -2, 0
    RenderWorld
    Flip
Wend
End
```
