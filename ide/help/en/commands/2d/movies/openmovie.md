---
id: command.openmovie
kind: command
title: OpenMovie
symbol: OpenMovie
category: commands/2d/movies
summary: Opens a video file for playing with DrawMovie and returns its handle.
compat: original
see: [command.drawmovie, command.closemovie, command.movieplaying]
aliases: [video, film, avi, cutscene, intro]
---

## Syntax

```blitz
movie = OpenMovie(file$)
```

## Parameters

| Parameter | Description |
|---|---|
| file$ | Path of the video file, relative to the current folder. |

## Returns

A movie handle, or 0 if the file cannot be opened or played. The sound of the video starts at once; the pictures appear with [DrawMovie](help:command.drawmovie).

On Windows the formats are those that DirectShow can play on the computer, as in Blitz3D: AVI and MPEG-1 always, other formats depending on the installed codecs. On Linux there is no video support, and `OpenMovie` always returns 0; check the result and skip the video.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
movie = OpenMovie("intro.avi")
If movie = 0 Then RuntimeError "Cannot play intro.avi"
While MoviePlaying(movie) And (Not KeyHit(1))
    Cls
    DrawMovie movie, 0, 0, 640, 480
    Flip
Wend
CloseMovie movie
End
```
