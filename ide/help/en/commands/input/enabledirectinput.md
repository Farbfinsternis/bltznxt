---
id: command.enabledirectinput
kind: command
title: EnableDirectInput
symbol: EnableDirectInput
category: commands/input
summary: Has no effect in BLTZNXT; the value is only remembered for DirectInputEnabled.
compat: original
see: [command.directinputenabled]
aliases: [directinput, directx input]
---

## Syntax

```blitz
EnableDirectInput enable
```

## Parameters

| Parameter | Description |
|---|---|
| enable | True to switch DirectInput on, False to switch it off. |

## Returns

Nothing. BLTZNXT does not use DirectInput: keyboard, mouse and joystick are always read the same way, on Windows and Linux. The value is kept so that [DirectInputEnabled](help:command.directinputenabled) returns it.

## Example

```blitz
EnableDirectInput True
Print "DirectInput: " + DirectInputEnabled()
```
