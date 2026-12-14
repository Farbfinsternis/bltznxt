---
id: command.graphicsmode
kind: command
title: GraphicsMode
symbol: GraphicsMode
category: commands/2d/graphics
summary: Opens a graphics mode like Graphics; the refresh rate is ignored.
compat: new
see: [command.graphics]
aliases: [screen mode, refresh rate]
---

## Syntax

```blitz
GraphicsMode width, height, depth, rate
```

## Parameters

| Parameter | Description |
|---|---|
| width, height | Size of the picture in pixels. |
| depth | Colour depth, as for `Graphics`. |
| rate | Refresh rate; ignored. |

## Returns

Nothing. Same as `Graphics width, height, depth`, that is mode 0: full screen, or a window in a debug build.

## Differences to Blitz3D

Blitz3D does not have `GraphicsMode`. Use `Graphics` for programs that should also run there.

## Example

```blitz
GraphicsMode 800, 600, 32, 60
Text 10, 10, "800 x 600"
WaitKey
End
```
