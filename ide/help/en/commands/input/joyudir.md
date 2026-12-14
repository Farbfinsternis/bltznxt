---
id: command.joyudir
kind: command
title: JoyUDir
symbol: JoyUDir
category: commands/input
summary: Returns the direction of the JoyU axis as -1, 0 or 1.
compat: original
see: [command.joyu, command.joyhat]
aliases: [direction, digital, dead zone, gamepad]
---

## Syntax

```blitz
dir = JoyUDir([port])
```

## Parameters

| Parameter | Description |
|---|---|
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

-1 (negative) when [JoyU](help:command.joyu) is below -1/3, 1 (positive) when it is above 1/3, otherwise 0. That turns an analog stick into a digital direction with a dead zone. A port without a device returns 0.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    If JoyType() = 0
        Text 10, 10, "No joystick connected."
    Else
        Text 10, 10, "JoyUDir: " + JoyUDir()
    EndIf
    Flip
Wend
End
```
