---
id: command.gfxmode3dexists
kind: command
title: GfxMode3DExists
symbol: GfxMode3DExists
category: commands/3d/graphics-mode
summary: Returns 1 if a full screen mode with 3D exists.
compat: original
see: [command.gfxmodeexists, command.graphics3d]
aliases: [check 3d resolution]
---

## Syntax

```blitz
exists = GfxMode3DExists(width, height, depth)
```

## Parameters

| Parameter | Description |
|---|---|
| width, height | The resolution. |
| depth | The color depth, 16 or 32. |

## Returns

The same as [GfxModeExists](help:command.gfxmodeexists): 1 if the mode is in the list, otherwise 0.

## Example

```blitz
If GfxMode3DExists(1280, 720, 32) Then Print "1280 x 720 works"
```
