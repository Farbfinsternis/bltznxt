---
id: command.tformnormal
kind: command
title: TFormNormal
symbol: TFormNormal
category: commands/3d/entity-state
summary: Converts a surface normal from the space of one entity into another and gives it length 1.
compat: original
see: [command.tformvector, command.tformedx, command.vertexnx]
aliases: [transform normal, normal vector]
---

## Syntax

```blitz
TFormNormal x#, y#, z#, source_entity, dest_entity
```

## Parameters

| Parameter | Description |
|---|---|
| x#, y#, z# | The normal in the space of `source_entity`. |
| source_entity | The entity whose space the normal is given in, or 0 for the world. |
| dest_entity | The entity whose space is wanted, or 0 for the world. |

## Returns

Nothing. Read the result with [TFormedX](help:command.tformedx), `TFormedY` and `TFormedZ`; it has length 1. Use it for normals of vertices, for example from `VertexNX`. As long as the scale is the same on all axes it gives the same as `TFormVector` with the result shortened to length 1. Under a scale that differs per axis a normal has to be treated differently so it stays upright on the surface, and only `TFormNormal` does that. A normal of 0, 0, 0 gives invalid numbers (NaN).

## Errors

Runtime error `Entity does not exist` if a non-zero entity is not valid.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
box = CreateCube()
ScaleEntity box, 1, 2, 4
TurnEntity box, 0, 90, 0
TFormNormal 1, 1, 0, box, 0
Text 10, 10, "Normal: " + TFormedX() + ", " + TFormedY() + ", " + TFormedZ()
TFormVector 1, 1, 0, box, 0
Text 10, 30, "Vector: " + TFormedX() + ", " + TFormedY() + ", " + TFormedZ()
Flip
WaitKey
End
```
