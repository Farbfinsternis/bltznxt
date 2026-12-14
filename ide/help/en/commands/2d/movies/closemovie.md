---
id: command.closemovie
kind: command
title: CloseMovie
symbol: CloseMovie
category: commands/2d/movies
summary: Stops a movie and frees it.
compat: original
see: [command.openmovie]
aliases: [stop video, free movie]
---

## Syntax

```blitz
CloseMovie movie
```

## Parameters

| Parameter | Description |
|---|---|
| movie | A handle from [OpenMovie](help:command.openmovie). |

## Returns

Nothing. Picture and sound stop; the handle is invalid afterwards. An unknown handle is ignored.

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
