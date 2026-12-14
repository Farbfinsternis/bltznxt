---
id: command.createlistener
kind: command
title: CreateListener
symbol: CreateListener
category: commands/audio/3d
summary: Creates the listener that hears 3D sounds, usually attached to the camera.
compat: original
see: [command.emitsound, command.load3dsound]
aliases: [ears, 3d audio, doppler, rolloff]
---

## Syntax

```blitz
listener = CreateListener(parent[, rolloff_factor#][, doppler_scale#][, distance_scale#])
```

## Parameters

| Parameter | Description |
|---|---|
| parent | The entity the listener is attached to, usually the camera; 0 for none. |
| rolloff_factor# | Optional. How fast sounds get quieter with distance; 2 is twice as fast. Default 1. |
| doppler_scale# | Optional. Strength of the Doppler effect for moving sources; 0 turns it off. Default 1. |
| distance_scale# | Optional. How many world units make one metre for the speed of sound. Default 1. |

## Returns

The listener, an entity that hears from its position and in its direction. Only one listener can exist; a second `CreateListener` stops with "Listener already created". Free it with `FreeEntity`.

The positions are updated by `RenderWorld`, speeds by `UpdateWorld`. As in Blitz3D, a speed is a distance per `UpdateWorld`, not per second: a program with 60 updates per second gets a realistic Doppler effect with a doppler scale of about 60.

## Example

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
CreateListener cam, 1, 0
bell = Load3DSound("bell.wav")
If bell = 0 Then RuntimeError "bell.wav not found"
LoopSound bell
src = CreateCube() : PositionEntity src, 0, 0, 10
EmitSound bell, src
While Not KeyHit(1)
    TurnEntity cam, 0, 1, 0   ; the bell wanders between the speakers
    UpdateWorld : RenderWorld : Flip
Wend
End
```
