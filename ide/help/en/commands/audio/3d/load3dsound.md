---
id: command.load3dsound
kind: command
title: Load3DSound
symbol: Load3DSound
category: commands/audio/3d
summary: Loads a sound that EmitSound places in the 3D world.
compat: original
see: [command.emitsound, command.createlistener, command.loadsound]
aliases: [3d sound, positional audio, spatial]
---

## Syntax

```blitz
sound = Load3DSound(filename$)
```

## Parameters

| Parameter | Description |
|---|---|
| filename$ | A sound file: WAV (also with MP3 data inside), MP3 or OGG Vorbis. |

## Returns

The sound, or 0 if the file cannot be read. Played with [EmitSound](help:command.emitsound), it gets quieter with distance and moves between the speakers; played with `PlaySound` it sounds like any other sound.

## Differences to Blitz3D

Blitz3D turns 3D sounds into mono. BLTZNXT keeps stereo files as they are; both sides then follow the same position.

## Example

```blitz
Graphics3D 640, 480, 0, 2
cam = CreateCamera()
CreateListener cam
bell = Load3DSound("bell.wav")
If bell = 0 Then RuntimeError "bell.wav not found"
src = CreatePivot() : PositionEntity src, 10, 0, 5
EmitSound bell, src
RenderWorld : Flip
WaitKey
End
```
