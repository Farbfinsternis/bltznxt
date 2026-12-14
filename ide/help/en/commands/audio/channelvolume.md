---
id: command.channelvolume
kind: command
title: ChannelVolume
symbol: ChannelVolume
category: commands/audio
summary: Sets the volume of a playing channel.
compat: original
see: [command.soundvolume, command.channelpan]
aliases: [volume, fade, loudness]
---

## Syntax

```blitz
ChannelVolume channel, volume#
```

## Parameters

| Parameter | Description |
|---|---|
| channel | A channel from `PlaySound`, `PlayMusic`, `EmitSound` or `PlayCDTrack`. |
| volume# | 0 is silent, 1 is full volume. |

## Returns

Nothing. A channel that has finished is ignored. For a 3D channel the volume is multiplied by the one the listener calculates. Music in a MIDI file does not change.

## Example

```blitz
shot = LoadSound("shot.wav")
If shot = 0 Then Print "shot.wav not found" : End
LoopSound shot
ch = PlaySound(shot)
For v = 10 To 0 Step -1
    ChannelVolume ch, v / 10.0
    Delay 100
Next
StopChannel ch
```
