---
id: command.loadanimtexture
kind: command
title: LoadAnimTexture
symbol: LoadAnimTexture
category: commands/3d/textures
summary: Loads a strip of equal frames from an image as an animated texture.
compat: original
see: [command.entitytexture, command.loadtexture, command.loadanimimage]
aliases: [animated texture, frames, sprite sheet, flipbook]
---

## Syntax

```blitz
texture = LoadAnimTexture(file$, flags, width, height, first, count)
```

## Parameters

| Parameter | Description |
|---|---|
| file$ | The image file. |
| flags | 1 = color (default), 2 = alpha, 4 = masked: black becomes transparent, 8 = mipmapped, 16 = clamp u, 32 = clamp v, 64 = sphere map (environment reflection), 128 = cube map, 256 = keep in video memory, 512 = force 16 bit. Combine them with `Or`. |
| width, height | Size of one frame in pixels. |
| first | The first frame to use, counted from 0, left to right and then top to bottom. |
| count | The number of frames. |

## Returns

The texture with `count` frames, or 0 if the file cannot be loaded or does not hold all requested frames; the reason is written to the console. If `width`, `height` or `count` is 0 or less, or `first` is negative, the whole image is loaded as a single frame. Choose the frame with the `frame` parameter of `EntityTexture` or `BrushTexture`. Loading the same frames of the same file with the same flags again gives a new handle to the same images, as with `LoadTexture`. With flag 128 the image is loaded as one cube map, as `LoadTexture` does, and the frame parameters are ignored.

## Errors

None; check the result for 0.

## Example

Needs an image `fire.png` with 8 frames of 64 x 64 pixels side by side.

```blitz
Graphics3D 640, 480, 0, 2
SetBuffer BackBuffer()
cam = CreateCamera()
light = CreateLight()
spr = CreateSprite() : PositionEntity spr, 0, 0, 4
tex = LoadAnimTexture("fire.png", 2, 64, 64, 0, 8)
If tex = 0 Then RuntimeError "Cannot load fire.png"
frame# = 0
While Not KeyHit(1)
    frame = (frame + 0.25) Mod 8
    EntityTexture spr, tex, Int(frame)
    RenderWorld
    Flip
Wend
End
```
