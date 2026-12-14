---
id: command.playsound
kind: command
title: PlaySound
symbol: PlaySound
category: commands/audio
summary: Plays a sound and returns its channel.
compat: original
see: [command.loadsound, command.loopsound, command.stopchannel, command.channelvolume]
aliases: [play effect, play wav]
---

## Syntax

```blitz
channel = PlaySound(sound)
```

## Parameters

| Parameter | Description |
|---|---|
| sound | A sound from `LoadSound` or `Load3DSound`. |

## Returns

The channel, to control or stop the playing sound with the channel commands; 0 if the sound is invalid or no channel is free. Every call starts a new channel, so one sound can play several times at once; up to 255 channels play at the same time. After [LoopSound](help:command.loopsound) the sound repeats until `StopChannel`.

## Example

```blitz
shot = LoadSound("shot.wav")
If shot = 0 Then Print "shot.wav not found" : End
For i = 1 To 3
    PlaySound shot
    Delay 300
Next
```
