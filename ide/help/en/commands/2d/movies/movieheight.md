---
id: command.movieheight
kind: command
title: MovieHeight
symbol: MovieHeight
category: commands/2d/movies
summary: Returns the height of a movie in pixels.
compat: original
see: [command.moviewidth, command.drawmovie]
aliases: [video size, resolution]
---

## Syntax

```blitz
h = MovieHeight(movie)
```

## Parameters

| Parameter | Description |
|---|---|
| movie | A handle from [OpenMovie](help:command.openmovie). |

## Returns

The height of the video pictures in pixels. An invalid handle stops the program with "Movie does not exist".

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
movie = OpenMovie("intro.avi")
If movie = 0 Then RuntimeError "Cannot play intro.avi"
; Fill the width of the screen and keep the proportions
h = 640 * MovieHeight(movie) / MovieWidth(movie)
While MoviePlaying(movie) And (Not KeyHit(1))
    Cls
    DrawMovie movie, 0, (480 - h) / 2, 640, h
    Flip
Wend
CloseMovie movie
End
```
