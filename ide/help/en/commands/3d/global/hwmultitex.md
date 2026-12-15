---
id: command.hwmultitex
kind: command
title: HWMultiTex
symbol: HWMultiTex
category: commands/3d/global
summary: Has no effect in BLTZNXT; it switched hardware multitexturing.
compat: changed
see: [command.graphics3d]
aliases: [render setting, quality]
---

## Syntax

```blitz
HWMultiTex enable
```

## Parameters

| Parameter | Description |
|---|---|
| enable | True or False; ignored. |

## Returns

Nothing.

## Differences to Blitz3D

Blitz3D could fall back to drawing texture layers one by one. BLTZNXT always mixes them in one pass.

## Example

```blitz
Graphics3D 640, 480, 0, 2
HWMultiTex True
Text 10, 10, "HWMultiTex has no effect"
Flip
WaitKey
End
```
