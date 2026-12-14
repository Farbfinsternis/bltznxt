---
id: command.channelpan
kind: command
title: ChannelPan
symbol: ChannelPan
category: commands/audio
summary: Sets the stereo position of a playing channel.
compat: original
see: [command.soundpan, command.channelvolume]
aliases: [pan, balance, stereo]
---

## Syntax

```blitz
ChannelPan channel, pan#
```

## Parameters

| Parameter | Description |
|---|---|
| channel | A channel from `PlaySound`, `PlayMusic`, `EmitSound` or `PlayCDTrack`. |
| pan# | -1 is left, 0 the middle, 1 right. |

## Returns

Nothing. In the middle both sides play at full volume; towards one side the other side gets quieter. For a 3D channel the listener decides the position.

## Example

```blitz
shot = LoadSound("shot.wav")
If shot = 0 Then Print "shot.wav not found" : End
LoopSound shot
ch = PlaySound(shot)
For p = -10 To 10
    ChannelPan ch, p / 10.0
    Delay 100
Next
StopChannel ch
```
