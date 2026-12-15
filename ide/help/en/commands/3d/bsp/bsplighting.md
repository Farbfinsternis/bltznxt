---
id: command.bsplighting
kind: command
title: BSPLighting
symbol: BSPLighting
category: commands/3d/bsp
summary: Turns the light maps of a BSP map on or off.
compat: original
see: [command.loadbsp, command.bspambientlight]
aliases: [lightmaps, vertex lighting]
---

## Syntax

```blitz
BSPLighting bsp, use_lightmaps
```

## Parameters

| Parameter | Description |
|---|---|
| bsp | A map from `LoadBSP`. |
| use_lightmaps | True (default) uses the light maps; False the vertex colors of the map, plain and faster on old hardware. |

## Returns

Nothing.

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
BSPLighting map, False
While Not KeyHit(1)
    If KeyDown(200) Then MoveEntity cam, 0, 0, 4
    If KeyDown(208) Then MoveEntity cam, 0, 0, -4
    TurnEntity cam, 0, (KeyDown(203) - KeyDown(205)) * 2, 0
    RenderWorld
    Flip
Wend
End
```
