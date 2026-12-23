---
id: command.freeentity
kind: command
title: FreeEntity
symbol: FreeEntity
category: commands/3d/entity-control
summary: Deletes an entity and all its children.
compat: original
see: [command.copyentity, command.hideentity, command.clearworld]
aliases: [delete, destroy, remove]
---

## Syntax

```blitz
FreeEntity entity
```

## Parameters

| Parameter | Description |
|---|---|
| entity | Any entity. 0 does nothing. |

## Returns

Nothing. The entity and its children, grandchildren and so on are removed; their handles are invalid afterwards, so set your variables to 0. Textures and brushes the entity used stay; free them with `FreeTexture` and `FreeBrush`.

## Errors

Runtime error `Entity does not exist` if `entity` is neither 0 nor a valid entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
cube = CreateCube() : PositionEntity cube, 0, 0, 5
While Not KeyHit(1)
    If KeyHit(57) And cube
        FreeEntity cube
        cube = 0
    EndIf
    RenderWorld
    Text 10, 10, "Space: free the cube"
    Flip
Wend
End
```
