---
id: command.resumechannel
kind: command
title: ResumeChannel
symbol: ResumeChannel
category: commands/audio
summary: Continues a paused channel.
compat: original
see: [command.pausechannel]
aliases: [unpause, continue sound]
---

## Syntax

```blitz
ResumeChannel channel
```

## Parameters

| Parameter | Description |
|---|---|
| channel | A channel from `PlaySound`, `PlayMusic`, `EmitSound` or `PlayCDTrack`. |

## Returns

Nothing. The channel plays on from where it was paused.

## Example

```blitz
music = PlayMusic("music.ogg")
If music = 0 Then Print "music.ogg not found" : End
PauseChannel music
Delay 500
ResumeChannel music
Delay 2000
StopMusic
```
