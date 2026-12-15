---
id: command.bspambientlight
kind: command
title: BSPAmbientLight
symbol: BSPAmbientLight
category: commands/3d/bsp
summary: Sets the ambient light of a BSP map.
compat: original
see: [command.loadbsp, command.bsplighting, command.ambientlight]
aliases: [map brightness]
---

## Syntax

```blitz
BSPAmbientLight bsp, red#, green#, blue#
```

## Parameters

| Parameter | Description |
|---|---|
| bsp | A map from `LoadBSP`. |
| red#, green#, blue# | The color added to the light maps, 0 to 255. Default 0, 0, 0. |

## Returns

Nothing. It brightens dark corners of the map; `AmbientLight` does not affect the map.

## Errors

Runtime error `Entity does not exist` if `bsp` is not valid, and `Entity is not a BSP Model` for another entity.

## Example

Needs a Quake 3 map `level.bsp` with its textures.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
map = LoadBSP("level.bsp")
If map = 0 Then RuntimeError "Cannot load level.bsp"
BSPAmbientLight map, 60, 60, 60
While Not KeyHit(1)
    If KeyDown(200) Then MoveEntity cam, 0, 0, 4
    If KeyDown(208) Then MoveEntity cam, 0, 0, -4
    TurnEntity cam, 0, (KeyDown(203) - KeyDown(205)) * 2, 0
    RenderWorld
    Flip
Wend
End
```
