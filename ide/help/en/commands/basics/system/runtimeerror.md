---
id: command.runtimeerror
kind: command
title: RuntimeError
symbol: RuntimeError
category: commands/basics/system
summary: Ends the program with an error message.
compat: changed
see: [command.debuglog, command.notify]
aliases: [error, abort, fatal, exit]
---

## Syntax

```blitz
RuntimeError msg$
```

## Parameters

| Parameter | Description |
|---|---|
| msg$ | The message. |

## Returns

Does not return. In the IDE the message appears in the output and, with the debugger, at the line that called `RuntimeError`. Outside the IDE it goes to the error output as `Runtime Error: <msg$>`, and the program ends with exit code 1.

## Differences to Blitz3D

Blitz3D shows the message in a dialog box. BLTZNXT writes it to the error output instead, so that automatic runs and tests are never stopped by a window. A program that should show the message to the player calls [Notify](help:command.notify) first.

## Example

```blitz
Function LoadLevel(number)
    If number < 1 Or number > 10 Then RuntimeError "No level " + number
    Print "Loading level " + number
End Function

LoadLevel 3
```
