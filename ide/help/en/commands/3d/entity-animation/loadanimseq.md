---
id: command.loadanimseq
kind: command
title: LoadAnimSeq
symbol: LoadAnimSeq
category: commands/3d/entity-animation
summary: Adds the animation of a second file to an animated entity.
compat: original
see: [command.loadanimmesh, command.extractanimseq, command.animate]
aliases: [load animation, external animation]
---

## Syntax

```blitz
sequence = LoadAnimSeq(entity, file$)
```

## Parameters

| Parameter | Description |
|---|---|
| entity | An entity loaded with `LoadAnimMesh`. |
| file$ | A model file with the same hierarchy, for example a second export with another movement. |

## Returns

The number of the last added sequence, or -1 if the entity has no animation. The parts are matched by their names; parts the file does not have stay still.

## Errors

Runtime error `Entity does not exist` if `entity` is not valid.

## Example

Needs `man.b3d` and `wave.b3d`, exported from the same model.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
man = LoadAnimMesh("man.b3d")
If man = 0 Then RuntimeError "Cannot load man.b3d"
PositionEntity man, 0, 0, 10
wave = LoadAnimSeq(man, "wave.b3d")
Animate man, 1, 1, wave
While Not KeyHit(1)
    UpdateWorld
    RenderWorld
    Flip
Wend
End
```
