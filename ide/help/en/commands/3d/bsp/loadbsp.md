---
id: command.loadbsp
kind: command
title: LoadBSP
symbol: LoadBSP
category: commands/3d/bsp
summary: Loads a Quake 3 map.
compat: changed
see: [command.bsplighting, command.bspambientlight, command.entitytype]
aliases: [quake 3 map, level, bsp]
---

## Syntax

```blitz
bsp = LoadBSP(file$[, gamma_adj#][, parent])
```

## Parameters

| Parameter | Description |
|---|---|
| file$ | A Quake 3 .bsp file. The textures are looked for relative to the map, as in the game folder layout. |
| gamma_adj# | Optional. Brightens the light maps: 0 (default) leaves them, values toward 1 make them brighter. |
| parent | Optional. Parent entity; default 0. |

## Returns

The map, or 0 if it cannot be loaded. It is drawn with its light maps; give it an `EntityType` and use collision method 2 to walk in it. Quake 3 units are large: a player is about 50 units tall.

## Errors

Runtime error `Parent entity does not exist` if `parent` is not 0 and not valid.

## Differences to Blitz3D

The visibility data of the map is not used, so hidden rooms are drawn too, and point lights stored in the map do not light models. The picture looks the same.

## Example

Needs a Quake 3 map `level.bsp` with its textures.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
map = LoadBSP("level.bsp")
If map = 0 Then RuntimeError "Cannot load level.bsp"
While Not KeyHit(1)
    If KeyDown(200) Then MoveEntity cam, 0, 0, 4
    If KeyDown(208) Then MoveEntity cam, 0, 0, -4
    TurnEntity cam, 0, (KeyDown(203) - KeyDown(205)) * 2, 0
    RenderWorld
    Flip
Wend
End
```
