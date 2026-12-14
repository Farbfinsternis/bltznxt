---
id: command.channelpitch
kind: command
title: ChannelPitch
symbol: ChannelPitch
category: commands/audio
summary: Sets the playback rate of a playing channel.
compat: original
see: [command.soundpitch]
aliases: [pitch, frequency, speed, engine sound]
---

## Syntax

```blitz
ChannelPitch channel, pitch
```

## Parameters

| Parameter | Description |
|---|---|
| channel | A channel from `PlaySound`, `PlayMusic`, `EmitSound` or `PlayCDTrack`. |
| pitch | Playback rate in Hertz; see `SoundPitch`. 0 or less is ignored. |

## Returns

Nothing. Raising the rate makes the sound higher and faster, for example for an engine that speeds up.

## Example

```blitz
shot = LoadSound("shot.wav")
If shot = 0 Then Print "shot.wav not found" : End
LoopSound shot
ch = PlaySound(shot)
For hz = 11025 To 44100 Step 3000
    ChannelPitch ch, hz
    Delay 150
Next
StopChannel ch
```
