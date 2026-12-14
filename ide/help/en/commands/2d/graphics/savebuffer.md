---
id: command.savebuffer
kind: command
title: SaveBuffer
symbol: SaveBuffer
category: commands/2d/graphics
summary: Saves the contents of a buffer as a BMP file.
compat: original
see: [command.loadbuffer]
aliases: [screenshot, save picture]
---

## Syntax

```blitz
ok = SaveBuffer(buffer, bmpfile$)
```

## Parameters

| Parameter | Description |
|---|---|
| buffer | The buffer to save, for example `FrontBuffer()`. |
| bmpfile$ | Name of the file. |

## Returns

1 on success, 0 if the file cannot be written. The file is always a 24-bit BMP, whatever the ending of the name says.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    Oval MouseX() - 20, MouseY() - 20, 40, 40
    If KeyHit(88) Then SaveBuffer BackBuffer(), "screenshot.bmp"   ; F12
    Flip
Wend
End
```
