---
id: command.gfxmodeexists
kind: command
title: GfxModeExists
symbol: GfxModeExists
category: commands/2d/graphics
summary: Returns 1 if a full screen mode exists.
compat: original
see: [command.countgfxmodes]
aliases: [check resolution, supported mode]
---

## Syntax

```blitz
exists = GfxModeExists(width, height, depth)
```

## Parameters

| Parameter | Description |
|---|---|
| width, height | The resolution. |
| depth | The colour depth, 16 or 32. |

## Returns

1 if the mode is in the list of [CountGfxModes](help:command.countgfxmodes), otherwise 0.

## Example

```blitz
If GfxModeExists(1920, 1080, 32) Then Print "Full HD is available" Else Print "No Full HD"
```
