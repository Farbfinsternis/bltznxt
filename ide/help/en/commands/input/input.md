---
id: command.input
kind: command
title: Input
symbol: Input
category: commands/input
summary: Shows a prompt and reads a line of text from the user.
compat: changed
since: 0.11.0
see: [command.getkey, command.waitkey]
aliases: [read line, ask, text entry, prompt, console input]
---

## Syntax

```blitz
answer$ = Input([prompt$])
```

## Parameters

| Parameter | Description |
|---|---|
| prompt$ | Optional text shown before the input. Default: none. |

## Returns

The text the user typed, without the Enter at the end.

With a graphics window open, `Input` works in the window, like `Print`: the prompt appears at the text cursor in the front buffer, followed by a blinking block. Left, Right, Home, End, Delete and Backspace edit the line, Escape clears it, Enter finishes it. The program waits meanwhile. The next `Print` or `Input` starts on the line below.

Without a window, `Input` reads a line from the console.

## Differences to Blitz3D

Before `Graphics`, Blitz3D shows its own text window, BLTZNXT uses the console. Before 0.11.0, `Input` also used the console after `Graphics`, and the window showed nothing.

## Example

```blitz
name$ = Input("What is your name? ")
age = Input("How old are you? ")
Print "Hello " + name + ", next year you are " + (age + 1) + "."
```
