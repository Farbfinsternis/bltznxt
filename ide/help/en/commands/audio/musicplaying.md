---
id: command.musicplaying
kind: command
title: MusicPlaying
symbol: MusicPlaying
category: commands/audio
summary: Returns 1 while the music started with PlayMusic plays.
compat: new
see: [command.playmusic, command.stopmusic]
aliases: [music finished]
---

## Syntax

```blitz
playing = MusicPlaying()
```

## Returns

1 while the music plays or is paused, otherwise 0. The same as `ChannelPlaying` with the channel from `PlayMusic`.

## Differences to Blitz3D

Blitz3D does not have `MusicPlaying`; use `ChannelPlaying` there.

## Example

```blitz
If PlayMusic("intro.ogg")
    While MusicPlaying()
        Delay 50
    Wend
EndIf
Print "Intro finished"
```
