---
id: command.windowed3d
kind: command
title: Windowed3D
symbol: Windowed3D
category: commands/3d/graphics-mode
summary: Returns 1 if 3D works in a window.
compat: original
see: [command.graphics3d]
aliases: [windowed mode check]
---

## Syntax

```blitz
ok = Windowed3D()
```

## Returns

Always 1. Blitz3D returned 0 when the desktop color depth did not allow 3D in a window; programs used it to decide between window and full screen.

## Example

```blitz
If Windowed3D() Then Graphics3D 640, 480, 0, 2 Else Graphics3D 640, 480, 0, 1
Text 10, 10, "3D running"
Flip
WaitKey
End
```
