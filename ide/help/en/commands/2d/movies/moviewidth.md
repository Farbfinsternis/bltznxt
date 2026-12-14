---
id: command.moviewidth
kind: command
title: MovieWidth
symbol: MovieWidth
category: commands/2d/movies
summary: Returns the width of a movie in pixels.
compat: original
see: [command.movieheight, command.drawmovie]
aliases: [video size, resolution]
---

## Syntax

```blitz
w = MovieWidth(movie)
```

## Parameters

| Parameter | Description |
|---|---|
| movie | A handle from [OpenMovie](help:command.openmovie). |

## Returns

The width of the video pictures in pixels. An invalid handle stops the program with "Movie does not exist".

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
movie = OpenMovie("intro.avi")
If movie = 0 Then RuntimeError "Cannot play intro.avi"
; Centre the video at its own size
x = (640 - MovieWidth(movie)) / 2
y = (480 - MovieHeight(movie)) / 2
While MoviePlaying(movie) And (Not KeyHit(1))
    Cls
    DrawMovie movie, x, y
    Flip
Wend
CloseMovie movie
End
```
