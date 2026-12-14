---
id: command.movieplaying
kind: command
title: MoviePlaying
symbol: MoviePlaying
category: commands/2d/movies
summary: Returns 1 while a movie still has pictures to show, otherwise 0.
compat: original
see: [command.drawmovie, command.openmovie]
aliases: [video finished, movie end]
---

## Syntax

```blitz
playing = MoviePlaying(movie)
```

## Parameters

| Parameter | Description |
|---|---|
| movie | A handle from [OpenMovie](help:command.openmovie). |

## Returns

1 until [DrawMovie](help:command.drawmovie) has drawn the last picture, then 0. An invalid handle stops the program with "Movie does not exist".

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
