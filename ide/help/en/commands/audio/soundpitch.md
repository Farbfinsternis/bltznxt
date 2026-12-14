---
id: command.soundpitch
kind: command
title: SoundPitch
symbol: SoundPitch
category: commands/audio
summary: Sets the playback rate that new channels of a sound start with.
compat: original
see: [command.channelpitch, command.soundvolume]
aliases: [default pitch, frequency, sample rate]
---

## Syntax

```blitz
SoundPitch sound, pitch
```

## Parameters

| Parameter | Description |
|---|---|
| sound | A sound from `LoadSound` or `Load3DSound`. |
| pitch | Playback rate in Hertz. The rate of the file, often 22050 or 44100, plays normally; double the rate plays an octave higher and twice as fast. |

## Returns

Nothing. Channels that already play keep their rate; change those with [ChannelPitch](help:command.channelpitch).

## Example

```blitz
shot = LoadSound("shot.wav")
If shot = 0 Then Print "shot.wav not found" : End
SoundPitch shot, 11025
PlaySound shot
Delay 1000
```
