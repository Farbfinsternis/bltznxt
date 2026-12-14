---
id: keyword.include
kind: keyword
title: Include
symbol: Include
category: language/declarations
summary: Compile another source file at this point.
compat: original
aliases: [source files]
see: [keyword.function, topic.ide.projects, topic.ide.editing]
---

## Usage

Use a quoted path and keep shared definitions in one place. Including the same declarations twice can cause duplicate names. The example requires a file named helpers.bb alongside the main file.

## Example

```text
Include "helpers.bb"
```
