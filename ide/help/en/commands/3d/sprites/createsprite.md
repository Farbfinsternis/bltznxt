---
id: command.createsprite
kind: command
title: CreateSprite
symbol: CreateSprite
category: commands/3d/sprites
summary: Creates a sprite, a square that faces the camera.
compat: original
see: [command.loadsprite, command.spriteviewmode, command.scalesprite, command.entitytexture]
aliases: [billboard, particle, flare, impostor]
---

## Syntax

```blitz
sprite = CreateSprite([parent])
```

## Parameters

| Parameter | Description |
|---|---|
| parent | Optional. Parent entity; default 0. |

## Returns

The sprite: a square from -1 to 1, without texture, drawn full bright (`EntityFX 1`). It always faces the camera (see `SpriteViewMode`); give it a texture with `EntityTexture`.

## Errors

Runtime error `Parent entity does not exist` if `parent` is not 0 and not valid.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
spr = CreateSprite() : PositionEntity spr, 0, 0, 4
EntityColor spr, 255, 200, 0
While Not KeyHit(1)
    TurnEntity cam, 0, 0.5, 0
    PositionEntity cam, 0, 0, 0
    MoveEntity cam, 0, 0, -2
    RenderWorld
    Flip
Wend
End
```
