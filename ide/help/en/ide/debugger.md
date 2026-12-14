---
id: topic.ide.debugger
kind: topic
title: Debug a running program
category: ide
summary: Stop at a breakpoint, inspect variables and step through a function call.
aliases: [Debugger, Haltepunkt, breakpoint, watch, call stack, F9, F10, F11]
see: [topic.ide.projects, topic.ide.editing, keyword.function, keyword.local, keyword.type, topic.ide.migration]
---

## Stop before a statement

Press F9 on the line you want to inspect or click its margin. Press F5. When the highlighted line is reached, it has yet to execute. Inspect the variables and expand arrays or objects to see their contents.

## Follow a call

| Key | Action |
| --- | --- |
| F10 | Step over a call and inspect its result. |
| F11 | Step into a call to examine its arguments. |
| Shift+F11 | Step out to the caller. |
| F5 | Continue to the next stop. |
| Shift+F5 | End the run. |

Select a caller in the call stack to trace where an unexpected value came from. Add a watch expression for a value that changes each iteration. Editing a variable changes the running program. Restart to reproduce the original state.

## Try it

Set a breakpoint on the line that adds one. The first stop shows zero. Step over the addition and compare the value.

```blitz
counter = 0
While counter < 3
    counter = counter + 1
    Print counter
Wend
```

A runtime error stops at its source line. Inspect the arguments and stack there before ending the run.
