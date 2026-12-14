---
id: command.loadbuffer
kind: command
title: LoadBuffer
symbol: LoadBuffer
category: commands/2d/graphics
summary: Loads a picture file into a buffer, scaled to its size.
compat: original
see: [command.savebuffer]
aliases: [load picture, background image]
---

## Syntax

```blitz
ok = LoadBuffer(buffer, bmpfile$)
```

## Parameters

| Parameter | Description |
|---|---|
| buffer | The buffer to fill. |
| bmpfile$ | A picture file: BMP, PNG, JPG and the other formats of `LoadImage`. |

## Returns

1 if the picture was loaded, 0 if the file is missing or cannot be read. The picture is scaled to the size of the buffer.

## Example

```blitz
Graphics 640, 480, 0, 2
If LoadBuffer(FrontBuffer(), "title.png") = 0 Then Text 10, 10, "title.png not found"
WaitKey
End
```
