---
id: command.emitsound
kind: command
title: EmitSound
symbol: EmitSound
category: commands/audio/3d
summary: Plays a 3D sound at the position of an entity.
compat: original
see: [command.load3dsound, command.createlistener, command.playsound]
aliases: [positional sound, play at entity]
---

## Syntax

```blitz
channel = EmitSound(sound, entity)
```

## Parameters

| Parameter | Description |
|---|---|
| sound | A sound from `Load3DSound`. A sound from `LoadSound` plays as a normal sound, as in Blitz3D. |
| entity | The entity the sound comes from. |

## Returns

The channel. While it plays, the sound follows the entity at every `RenderWorld`; if the entity is freed, it finishes where the entity was. Without a listener the program stops with "No Listener created".

## Example

```blitz
Graphics3D 640, 480, 0, 2
cam = CreateCamera()
CreateListener cam
shot = Load3DSound("shot.wav")
If shot = 0 Then RuntimeError "shot.wav not found"
enemy = CreateSphere() : PositionEntity enemy, -5, 0, 10
ch = EmitSound(shot, enemy)
RenderWorld : Flip
WaitKey
End
```
