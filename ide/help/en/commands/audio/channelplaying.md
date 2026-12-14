---
id: command.channelplaying
kind: command
title: ChannelPlaying
symbol: ChannelPlaying
category: commands/audio
summary: Returns 1 while a channel is still playing.
compat: original
see: [command.playsound, command.stopchannel]
aliases: [is playing, sound finished]
---

## Syntax

```blitz
playing = ChannelPlaying(channel)
```

## Parameters

| Parameter | Description |
|---|---|
| channel | A channel from `PlaySound`, `PlayMusic`, `EmitSound` or `PlayCDTrack`. |

## Returns

1 while the channel plays or is paused, 0 when it has finished or was stopped. A finished channel number stays 0, even when a new sound gets the same place. For music from a MIDI file see [PlayMusic](help:command.playmusic).

## Example

```blitz
shot = LoadSound("shot.wav")
If shot = 0 Then Print "shot.wav not found" : End
ch = PlaySound(shot)
While ChannelPlaying(ch)
    Delay 10
Wend
Print "Done"
```
