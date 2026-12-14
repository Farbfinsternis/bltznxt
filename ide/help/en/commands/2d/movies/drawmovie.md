---
id: command.drawmovie
kind: command
title: DrawMovie
symbol: DrawMovie
category: commands/2d/movies
summary: Draws the next picture of a movie into the current buffer.
compat: original
see: [command.openmovie, command.movieplaying]
aliases: [play video, video frame, cutscene]
---

## Syntax

```blitz
playing = DrawMovie(movie[, x][, y][, w][, h])
```

## Parameters

| Parameter | Description |
|---|---|
| movie | A handle from [OpenMovie](help:command.openmovie). |
| x, y | Optional. Top left corner in the buffer. Default 0, 0. |
| w, h | Optional. Size of the picture; the video is scaled to it. Default: the size of the video. |

## Returns

1 while the movie is playing, 0 after its last picture. Each call waits until the next picture is due and draws it, so the video keeps its own speed; no picture is skipped. After the last picture nothing more is drawn. `Origin` and `Viewport` apply as for images.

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
