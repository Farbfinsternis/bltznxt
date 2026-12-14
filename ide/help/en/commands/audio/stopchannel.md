---
id: command.stopchannel
kind: command
title: StopChannel
symbol: StopChannel
category: commands/audio
summary: Stops a channel.
compat: original
see: [command.pausechannel, command.playsound]
aliases: [stop sound, silence]
---

## Syntax

```blitz
StopChannel channel
```

## Parameters

| Parameter | Description |
|---|---|
| channel | A channel from `PlaySound`, `PlayMusic`, `EmitSound` or `PlayCDTrack`. |

## Returns

Nothing. The channel cannot be resumed; its number is no longer valid. A finished or invalid channel is ignored.

## Example

```blitz
shot = LoadSound("shot.wav")
If shot = 0 Then Print "shot.wav not found" : End
LoopSound shot
ch = PlaySound(shot)
Delay 1000
StopChannel ch
```
