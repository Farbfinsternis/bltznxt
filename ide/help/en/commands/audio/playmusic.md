---
id: command.playmusic
kind: command
title: PlayMusic
symbol: PlayMusic
category: commands/audio
summary: Plays a music file and returns its channel.
compat: changed
see: [command.stopmusic, command.musicplaying, command.channelplaying]
aliases: [background music, play mp3, play ogg, midi]
---

## Syntax

```blitz
channel = PlayMusic(midifile$[, flags])
```

## Parameters

| Parameter | Description |
|---|---|
| midifile$ | A music file: WAV (also with MP3 data inside), MP3 or OGG Vorbis, or MIDI (.mid, .midi, .rmi) on Windows. |
| flags | Optional, as in BlitzPlus: 1 = repeat a MIDI file, 2 = start paused (`ResumeChannel` starts it). Without flags the Blitz3D rules below apply. |

## Returns

The channel, for `ChannelPlaying`, `PauseChannel`, `ChannelVolume` and the other channel commands; 0 if the file cannot be played. Only one piece of music plays at a time: `PlayMusic` stops the previous one.

As in Blitz3D, a WAV, MP3 or OGG file plays once. A MIDI file repeats, but `ChannelPlaying` reports 0 after the first time through. Volume, position and rate do not apply to MIDI.

## Differences to Blitz3D

The `flags` parameter comes from BlitzPlus. MIDI is played by Windows; on Linux `PlayMusic` returns 0 for a MIDI file.

## Example

```blitz
music = PlayMusic("music.ogg")
If music = 0 Then Print "music.ogg not found" : End
ChannelVolume music, 0.5
Delay 3000
StopMusic
```
