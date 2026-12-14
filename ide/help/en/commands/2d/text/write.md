---
id: command.write
kind: command
title: Write
symbol: Write
category: commands/2d/text
summary: Writes text without starting a new line.
compat: changed
since: 0.11.0
see: [command.print, command.locate]
aliases: [output, print without newline, console]
---

## Syntax

```blitz
Write string$
```

## Parameters

| Parameter | Description |
|---|---|
| string$ | The text; numbers are converted as with `Str`. |

## Returns

Nothing. Works like [Print](help:command.print), on the screen or in the console, but the cursor stays behind the text, so the next `Write` or `Print` continues on the same line.

## Differences to Blitz3D

As for `Print`: before `Graphics` the text goes to the console, and before 0.11.0 it did not appear in the graphics window.

## Example

```blitz
Write "Counting: "
For i = 1 To 5
    Write i + " "
Next
Print "done"
```
