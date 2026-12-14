---
id: command.systemproperty
kind: command
title: SystemProperty
symbol: SystemProperty
category: commands/basics/system
summary: Returns information about the system, such as the program folder or the temporary folder.
compat: extended
see: [command.getenv, command.commandline]
aliases: [appdir, tempdir, program folder, language]
---

## Syntax

```blitz
value$ = SystemProperty(prop$)
```

## Parameters

| Parameter | Description |
|---|---|
| prop$ | Name of the property; upper and lower case do not matter. See the table below. |

## Returns

The value as a string, or an empty string for an unknown name.

| Property | Value |
|---|---|
| `appdir` | Folder of the running program, with a `\` at the end (Linux: `/`). |
| `tempdir` | Folder for temporary files, with a `\` at the end (Linux: `/`). |
| `windowsdir`, `systemdir` | Windows folder and system folder, with a `\` at the end. Empty on Linux. |
| `language` | Language of the user interface as a two-letter code such as `"en"` or `"de"`; empty if unknown. |
| `cpu` | Always `"Intel"`, as in Blitz3D. |
| `os` | Empty on Windows 8 and later and on Linux, as in Blitz3D on current Windows. |
| `apphwnd`, `apphinstance` | Window and module handle of the program as numbers (Windows); `"0"` on Linux. |
| `direct3d7`, `direct3ddevice7`, `directdraw7`, `directinput7` | Always `"0"`: BLTZNXT does not use DirectX. |

## Differences to Blitz3D

`language` is new in BLTZNXT. On Linux the folders end with `/`. The DirectX properties are `"0"` because there are no DirectX objects to return.

## Example

```blitz
Print "Program folder: " + SystemProperty("appdir")
Print "Temporary folder: " + SystemProperty("tempdir")
If SystemProperty("language") = "de"
    Print "Hallo!"
Else
    Print "Hello!"
EndIf
```
