---
id: command.directinputenabled
kind: command
title: DirectInputEnabled
symbol: DirectInputEnabled
category: commands/input
summary: Returns the value last set with EnableDirectInput; 0 at the start.
compat: original
see: [command.enabledirectinput]
aliases: [directinput, directx input]
---

## Syntax

```blitz
on = DirectInputEnabled()
```

## Returns

1 after `EnableDirectInput True`, otherwise 0, as in Blitz3D, where DirectInput is off at the start. In BLTZNXT the value changes nothing; see [EnableDirectInput](help:command.enabledirectinput).

## Example

```blitz
Print "DirectInput at the start: " + DirectInputEnabled()
```
