---
id: command.antialias
kind: command
title: AntiAlias
symbol: AntiAlias
category: commands/3d/global
summary: Has no effect in BLTZNXT; it switched full screen anti-aliasing.
compat: changed
see: [command.graphics3d]
aliases: [render setting, quality]
---

## Syntax

```blitz
AntiAlias enable
```

## Parameters

| Parameter | Description |
|---|---|
| enable | True or False; ignored. |

## Returns

Nothing.

## Differences to Blitz3D

Blitz3D asked Direct3D for anti-aliasing. BLTZNXT draws without it; the graphics driver settings can force it.

## Example

```blitz
Graphics3D 640, 480, 0, 2
AntiAlias True
Text 10, 10, "AntiAlias has no effect"
Flip
WaitKey
End
```
