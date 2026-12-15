---
id: command.showentity
kind: command
title: ShowEntity
symbol: ShowEntity
category: commands/3d/entity-control
summary: Shows an entity hidden with HideEntity.
compat: original
see: [command.hideentity]
aliases: [visible, enable, activate]
---

## Syntax

```blitz
ShowEntity entity
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |

## Returns

Nothing. The entity is drawn and takes part in collisions and picks again, together with its children that are not hidden themselves. It is also reset like `ResetEntity`, so collisions start from its present position.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
HideEntity cube
While Not KeyHit(1)
    If KeyDown(57) Then ShowEntity cube Else HideEntity cube
    RenderWorld
    Text 10, 10, "Hold Space to show the cube"
    Flip
Wend
End
```
