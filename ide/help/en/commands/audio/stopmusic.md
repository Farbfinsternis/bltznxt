---
id: command.stopmusic
kind: command
title: StopMusic
symbol: StopMusic
category: commands/audio
summary: Stops the music started with PlayMusic.
compat: new
see: [command.playmusic, command.musicplaying]
aliases: [stop background music]
---

## Syntax

```blitz
StopMusic
```

## Returns

Nothing. Without music it does nothing.

## Differences to Blitz3D

Blitz3D does not have `StopMusic`; there you write `StopChannel` with the channel from `PlayMusic`, which works in BLTZNXT as well.

## Example

```blitz
PlayMusic "music.ogg"
Delay 2000
StopMusic
```
