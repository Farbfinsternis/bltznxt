---
id: command.freesound
kind: command
title: FreeSound
symbol: FreeSound
category: commands/audio
summary: Frees a sound and stops every channel that plays it.
compat: original
see: [command.loadsound]
aliases: [delete sound, unload]
---

## Syntax

```blitz
FreeSound sound
```

## Parameters

| Parameter | Description |
|---|---|
| sound | A sound from `LoadSound` or `Load3DSound`. |

## Returns

Nothing. The sound must not be used afterwards.

## Example

```blitz
shot = LoadSound("shot.wav")
If shot = 0 Then Print "shot.wav not found" : End
PlaySound shot
Delay 200
FreeSound shot
```
