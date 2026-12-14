---
id: command.loadsound
kind: command
title: LoadSound
symbol: LoadSound
category: commands/audio
summary: Loads a sound file for playing.
compat: original
see: [command.playsound, command.freesound, command.load3dsound]
aliases: [load wav, load mp3, load ogg, sound effect]
---

## Syntax

```blitz
sound = LoadSound(filename$)
```

## Parameters

| Parameter | Description |
|---|---|
| filename$ | A sound file: WAV (also with MP3 data inside), MP3 or OGG Vorbis. |

## Returns

The sound, or 0 if the file is missing or cannot be read; a line on the error output says why. Up to 4095 sounds can be loaded at the same time.

## Example

```blitz
shot = LoadSound("shot.wav")
If shot = 0 Then Print "shot.wav not found" : End
PlaySound shot
Delay 500
```
