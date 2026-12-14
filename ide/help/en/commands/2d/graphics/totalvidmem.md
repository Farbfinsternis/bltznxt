---
id: command.totalvidmem
kind: command
title: TotalVidMem
symbol: TotalVidMem
category: commands/2d/graphics
summary: Returns the total video memory; always 512 MB in BLTZNXT.
compat: changed
see: [command.availvidmem]
aliases: [video memory, vram]
---

## Syntax

```blitz
bytes = TotalVidMem()
```

## Returns

Always 536870912 (512 MB).

## Differences to Blitz3D

Current systems do not report the video memory in a way that would mean anything to an old program, and Blitz3D itself returns negative numbers with more than 2 GB. 512 MB lets every check of the form "enough memory?" pass.

## Example

```blitz
Print "TotalVidMem: " + (TotalVidMem() / 1048576) + " MB"
```
