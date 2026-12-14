---
id: command.joyxdir
kind: command
title: JoyXDir
symbol: JoyXDir
category: commands/input
summary: Returns the direction of the JoyX axis as -1, 0 or 1.
compat: original
see: [command.joyx, command.joyhat]
aliases: [direction, digital, dead zone, gamepad]
---

## Syntax

```blitz
dir = JoyXDir([port])
```

## Parameters

| Parameter | Description |
|---|---|
| port | Optional. Joystick number from 0 to 3, in the order the devices were connected. Default 0. |

## Returns

-1 (left) when [JoyX](help:command.joyx) is below -1/3, 1 (right) when it is above 1/3, otherwise 0. That turns an analog stick into a digital direction with a dead zone. A port without a device returns 0.

## Example

```blitz
Graphics 640, 480, 0, 2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    If JoyType() = 0
        Text 10, 10, "No joystick connected."
    Else
        Text 10, 10, "JoyXDir: " + JoyXDir()
    EndIf
    Flip
Wend
End
```
