---
id: command.playcdtrack
kind: command
title: PlayCDTrack
symbol: PlayCDTrack
category: commands/audio
summary: Would play a track of an audio CD; BLTZNXT does not support CDs.
compat: changed
see: [command.playmusic]
aliases: [cd audio, red book]
---

## Syntax

```blitz
channel = PlayCDTrack(track[, mode])
```

## Parameters

| Parameter | Description |
|---|---|
| track | Track number, from 1. |
| mode | Optional. In Blitz3D: 1 = play once, 2 = repeat the track, 3 = play to the end of the CD. |

## Returns

Always 0; a line on the error output says that CD audio is not supported.

## Differences to Blitz3D

Blitz3D played the track from the CD drive. Copy the music to OGG or MP3 files and use `PlayMusic` instead.

## Example

```blitz
If PlayCDTrack(2) = 0 Then Print "No CD audio: use PlayMusic"
```
