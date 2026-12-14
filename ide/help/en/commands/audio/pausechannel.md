---
id: command.pausechannel
kind: command
title: PauseChannel
symbol: PauseChannel
category: commands/audio
summary: Pauses a channel.
compat: original
see: [command.resumechannel, command.stopchannel]
aliases: [pause sound]
---

## Syntax

```blitz
PauseChannel channel
```

## Parameters

| Parameter | Description |
|---|---|
| channel | A channel from `PlaySound`, `PlayMusic`, `EmitSound` or `PlayCDTrack`. |

## Returns

Nothing. The channel keeps its position; continue it with [ResumeChannel](help:command.resumechannel). `ChannelPlaying` reports 1 while it is paused.

## Example

```blitz
shot = LoadSound("shot.wav")
If shot = 0 Then Print "shot.wav not found" : End
LoopSound shot
ch = PlaySound(shot)
Delay 500
PauseChannel ch
Delay 500
ResumeChannel ch
Delay 500
StopChannel ch
```
