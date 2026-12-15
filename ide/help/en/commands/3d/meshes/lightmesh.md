---
id: command.lightmesh
kind: command
title: LightMesh
symbol: LightMesh
category: commands/3d/meshes
summary: Adds light to the vertex colors of a mesh, once, as baked lighting.
compat: original
see: [command.vertexcolor, command.entityfx, command.createlight]
aliases: [bake lighting, vertex lighting, lightmap]
---

## Syntax

```blitz
LightMesh mesh, red#, green#, blue#[, range#][, x#][, y#][, z#]
```

## Parameters

| Parameter | Description |
|---|---|
| mesh | A mesh. |
| red#, green#, blue# | The light color, 0 to 255; negative values darken. |
| range# | Optional. 0 (default): the color is added to every vertex evenly. Otherwise a point light at `x#, y#, z#`: each vertex gets `color * range / distance`, weighted by how much it faces the light. |
| x#, y#, z# | Optional. Position of the point light in mesh coordinates. Default 0, 0, 0. |

## Returns

Nothing. The result is visible only with `EntityFX entity, 2` (vertex colors), usually with 1 (full bright) as well. `LightMesh mesh, -255, -255, -255` resets the colors to black.

## Errors

Runtime error `Entity does not exist` if `mesh` is not valid, and `Entity is not a mesh` if it is another kind of entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
room = CreateCube() : FlipMesh room : ScaleEntity room, 5, 3, 5
LightMesh room, -255, -255, -255
LightMesh room, 255, 200, 120, 3, 0, 0.5, 0
EntityFX room, 1 Or 2
While Not KeyHit(1)
    TurnEntity cam, 0, 0.5, 0
    RenderWorld
    Flip
Wend
End
```
