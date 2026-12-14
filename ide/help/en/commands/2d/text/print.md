---
id: command.print
kind: command
title: Print
symbol: Print
category: commands/2d/text
summary: Writes a line of text, on the screen after Graphics, in the console before it.
compat: changed
since: 0.11.0
see: [command.write, command.locate, command.text, command.input]
aliases: [output, console, println, show text, debug output]
---

## Syntax

```blitz
Print [string$]
```

## Parameters

| Parameter | Description |
|---|---|
| string$ | Optional. The text; numbers are converted as with `Str`, so `Print 2.0` writes `2.0`. Without it, `Print` writes an empty line. |

## Returns

Nothing.

With a graphics window open, `Print` draws the text at the text cursor into the front buffer and moves the cursor to the start of the next line. It draws in the colour of `Color` with the current font, whatever buffer is set and whatever `Origin` and `Viewport` say. When the next line would not fit, the picture scrolls up and the new space is filled with the colour of `ClsColor`. `Graphics` puts the cursor at the top left, [Locate](help:command.locate) moves it.

Before `Graphics`, `Print` writes to the console. A program started from a terminal also writes every line there after `Graphics`, so the output can be read or redirected into a file.

For text in a game screen use [Text](help:command.text): it draws into the current buffer at a fixed place, which works with `Flip`.

## Differences to Blitz3D

Before `Graphics`, Blitz3D shows the text in a window of its own, BLTZNXT in the console. Before 0.11.0, `Print` did not draw into the graphics window at all.

## Example

```blitz
Print "Hello, world!"
Print
For i = 1 To 3
    Print "Line " + i + ": " + (i * i)
Next
```
