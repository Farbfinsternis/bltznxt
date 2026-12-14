---
id: command.loopsound
kind: command
title: LoopSound
symbol: LoopSound
category: commands/audio
summary: Makes a sound repeat whenever it is played from now on.
compat: original
see: [command.playsound, command.stopchannel]
aliases: [repeat sound, loop, background noise]
---

## Syntax

```blitz
LoopSound sound
```

## Parameters

| Parameter | Description |
|---|---|
| sound | A sound from `LoadSound` or `Load3DSound`. |

## Returns

Nothing. `LoopSound` does not play anything: every channel that `PlaySound` or `EmitSound` starts afterwards repeats the sound until [StopChannel](help:command.stopchannel).

## Example

```blitz
engine = LoadSound("engine.wav")
If engine = 0 Then Print "engine.wav not found" : End
LoopSound engine
ch = PlaySound(engine)
Delay 2000
StopChannel ch
```
