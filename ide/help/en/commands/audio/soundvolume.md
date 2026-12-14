---
id: command.soundvolume
kind: command
title: SoundVolume
symbol: SoundVolume
category: commands/audio
summary: Sets the volume that new channels of a sound start with.
compat: original
see: [command.channelvolume, command.soundpan, command.soundpitch]
aliases: [default volume]
---

## Syntax

```blitz
SoundVolume sound, volume#
```

## Parameters

| Parameter | Description |
|---|---|
| sound | A sound from `LoadSound` or `Load3DSound`. |
| volume# | 0 is silent, 1 is full volume. |

## Returns

Nothing. Channels that already play keep their volume; change those with [ChannelVolume](help:command.channelvolume).

## Example

```blitz
shot = LoadSound("shot.wav")
If shot = 0 Then Print "shot.wav not found" : End
SoundVolume shot, 0.3
PlaySound shot
Delay 500
```
