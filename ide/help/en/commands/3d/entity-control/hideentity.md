---
id: command.hideentity
kind: command
title: HideEntity
symbol: HideEntity
category: commands/3d/entity-control
summary: Hides an entity: it is not drawn and takes no part in collisions and picks.
compat: original
see: [command.showentity, command.freeentity, command.entityalpha]
aliases: [invisible, disable, deactivate]
---

## Syntax

```blitz
HideEntity entity
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. |

## Returns

Nothing. A hidden entity and all its children are not drawn, cannot be picked, do not collide and do not animate. A hidden camera draws nothing, a hidden light does not light. The children keep their own setting: showing the parent again shows only the children that were not hidden themselves. Moving and turning still work.

## Errors

Runtime error `Entity does not exist` if `entity` is not a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
While Not KeyHit(1)
    If KeyHit(57)
        hidden = 1 - hidden
        If hidden Then HideEntity cube Else ShowEntity cube
    EndIf
    TurnEntity cube, 0, 1, 0
    RenderWorld
    Text 10, 10, "Space: hide or show"
    Flip
Wend
End
```
