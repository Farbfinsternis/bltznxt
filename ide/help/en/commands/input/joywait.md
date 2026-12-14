---
id: command.joywait
kind: command
title: JoyWait
symbol: JoyWait
category: commands/input
summary: Same as WaitJoy; waits for a joystick button and returns its number.
compat: original
see: [command.waitjoy]
aliases: [wait for button]
---

## Syntax

```blitz
button = JoyWait([port])
```

## Parameters

| Parameter | Description |
|---|---|
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

The number of the pressed button, exactly as [WaitJoy](help:command.waitjoy); 0 without a device.

## Example

```blitz
Graphics 640, 480, 0, 2
Text 10, 10, "Press a joystick button (or wait without one)."
b = JoyWait()
End
```
