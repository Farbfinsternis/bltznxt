---
id: command.soundpan
kind: command
title: SoundPan
symbol: SoundPan
category: commands/audio
summary: Sets the stereo position that new channels of a sound start with.
compat: original
see: [command.channelpan, command.soundvolume]
aliases: [default pan, balance, stereo]
---

## Syntax

```blitz
SoundPan sound, pan#
```

## Parameters

| Parameter | Description |
|---|---|
| sound | A sound from `LoadSound` or `Load3DSound`. |
| pan# | -1 is left, 0 the middle, 1 right. |

## Returns

Nothing. Channels that already play keep their position; change those with [ChannelPan](help:command.channelpan).

## Example

```blitz
shot = LoadSound("shot.wav")
If shot = 0 Then Print "shot.wav not found" : End
SoundPan shot, -1
PlaySound shot
Delay 500
```
