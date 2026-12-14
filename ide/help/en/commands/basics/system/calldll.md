---
id: command.calldll
kind: command
title: CallDLL
symbol: CallDLL
category: commands/basics/system
summary: Does nothing in BLTZNXT and returns 0; DLL calls are made with plugins instead.
compat: changed
see: [command.createbank]
aliases: [dll, userlib, decls, external library]
---

## Syntax

```blitz
result = CallDLL(dll$, func$[, in_bank][, out_bank])
```

## Parameters

| Parameter | Description |
|---|---|
| dll$ | Name of the DLL. |
| func$ | Name of the function. |
| in_bank | Optional bank with data for the function. |
| out_bank | Optional bank for the result. |

## Returns

Always 0. The call is written to the error output (`[stub] CallDLL ...`) so that you notice it.

## Differences to Blitz3D

Blitz3D called a function in a 32-bit Windows DLL. BLTZNXT is a 64-bit program for Windows and Linux and can load neither 32-bit DLLs nor userlibs (`.decls`). Extensions are written as plugins; the guide for plugin authors is `PLUGIN_AUTHORS.md` in the BLTZNXT folder.

## Example

```blitz
result = CallDLL("old.dll", "Hello")
Print "CallDLL returned " + result
```
