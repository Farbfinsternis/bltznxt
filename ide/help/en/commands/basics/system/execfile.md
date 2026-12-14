---
id: command.execfile
kind: command
title: ExecFile
symbol: ExecFile
category: commands/basics/system
summary: Starts another program, or opens a document or web address with its usual program.
compat: original
see: [command.commandline, command.setenv]
aliases: [run, execute, shell, open url, browser]
---

## Syntax

```blitz
ExecFile command$
```

## Parameters

| Parameter | Description |
|---|---|
| command$ | A program with optional parameters, a document or a web address. The first word is the program. If its path contains spaces, put it in quotation marks with `Chr(34)`: `ExecFile Chr(34) + "C:\My Tools\edit.exe" + Chr(34) + " level1.txt"`. |

## Returns

Nothing. `ExecFile` does not wait: the started program runs alongside, and your program continues at once.

Windows opens documents and addresses such as `https://...` with the program that is set for them. On Linux, a program is started directly (also from the `PATH`), everything else goes to `xdg-open`. A path written with `\` and a name ending in `.exe` also work on Linux, as long as the file exists without the ending.

## Example

```blitz
; Open the project page in the browser when the user asks for it
If CommandLine() = "-web"
    ExecFile "https://github.com/Farbfinsternis/bltznxt"
EndIf
Print "Start with -web to open the project page"
```
