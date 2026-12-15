---
id: command.flipmesh
kind: command
title: FlipMesh
symbol: FlipMesh
category: commands/3d/meshes
summary: Turns all triangles of a mesh inside out.
compat: original
see: [command.entityfx, command.updatenormals]
aliases: [invert normals, inside out, sky sphere]
---

## Syntax

```blitz
FlipMesh mesh
```

## Parameters

| Parameter | Description |
|---|---|
| mesh | A mesh. |

## Returns

Nothing. The order of the corners and the normals of all triangles are reversed, so the former back sides become the visible front. Use it to look at a sphere or cube from inside, for a sky or a room.

## Errors

Runtime error `Entity does not exist` if `mesh` is not valid, and `Entity is not a mesh` if it is another kind of entity.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
sky = CreateSphere(16) : ScaleEntity sky, 20, 20, 20
FlipMesh sky
EntityColor sky, 90, 150, 255
While Not KeyHit(1)
    TurnEntity cam, 0, 0.5, 0
    RenderWorld
    Flip
Wend
End
```
