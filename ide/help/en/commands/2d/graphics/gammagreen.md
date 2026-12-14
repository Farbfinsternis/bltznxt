---
id: command.gammagreen
kind: command
title: GammaGreen
symbol: GammaGreen
category: commands/2d/graphics
summary: Returns the output value of the green gamma table for an input value.
compat: original
see: [command.setgamma, command.updategamma]
aliases: [gamma table]
---

## Syntax

```blitz
value# = GammaGreen(green)
```

## Parameters

| Parameter | Description |
|---|---|
| green | The input value from 0 to 255. |

## Returns

The output value set with [SetGamma](help:command.setgamma); at the start the table maps every value to itself.

## Example

```blitz
SetGamma 128, 128, 128, 200, 100, 50
Print GammaGreen(128)
```
