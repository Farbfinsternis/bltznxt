---
id: command.deltapitch
kind: command
title: DeltaPitch
symbol: DeltaPitch
category: commands/3d/entity-state
summary: Returns how far an entity has to turn up or down to face another entity.
compat: original
see: [command.deltayaw, command.pointentity, command.turnentity, command.vectorpitch]
aliases: [angle to target, aim, turn towards, pitch difference]
---

## Syntax

```blitz
angle# = DeltaPitch(src_entity, dest_entity)
```

## Parameters

| Parameter | Description |
|---|---|
| src_entity | The entity that looks. Its z axis is the line of view. |
| dest_entity | The entity it should look at. |

## Returns

The difference in degrees between the pitch of the line of view and the pitch of the direction to `dest_entity`, from -180 to below 180. Positive: the destination lies below the line of view, negative: above it. The same sign as the pitch of `RotateEntity`.

Unlike `PointEntity` this does not turn anything, so the entity can turn a little each frame.

## Errors

Runtime error `Entity does not exist` if one of the two is not a valid entity.

## Example

The cone slowly turns towards the moving cube.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
PositionEntity cam, 0, 12, 0
TurnEntity cam, 90, 0, 0
light = CreateLight()
guard = CreateCone()
RotateMesh guard, 90, 0, 0
target = CreateCube()
While Not KeyHit(1)
    t# = MilliSecs() / 20.0
    PositionEntity target, Sin(t) * 6, Sin(t * 0.7) * 2, Cos(t) * 4
    TurnEntity guard, DeltaPitch(guard, target) * 0.05, 0, 0
    RenderWorld
    Flip
Wend
End
```
