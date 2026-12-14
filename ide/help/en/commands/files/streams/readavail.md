---
id: command.readavail
kind: command
title: ReadAvail
symbol: ReadAvail
category: commands/files/streams
summary: Returns how many bytes a TCP stream can read without waiting.
compat: original
see: [command.eof, command.opentcpstream]
aliases: [bytes available, waiting data]
---

## Syntax

```blitz
n = ReadAvail(stream)
```

## Parameters

| Parameter | Description |
|---|---|
| stream | A file from `ReadFile`, `WriteFile` or `OpenFile`, or a TCP stream. |

## Returns

For a TCP stream the number of bytes that have arrived and not been read. For a file always 0, as in Blitz3D; use `Eof` there.

## Example

```blitz
stream = OpenTCPStream("example.com", 80)
If stream = 0 Then Print "No connection" : End
WriteLine stream, "HEAD / HTTP/1.0" : WriteLine stream, ""
start = MilliSecs()
While ReadAvail(stream) = 0 And MilliSecs() - start < 3000 : Delay 10 : Wend
Print ReadAvail(stream) + " bytes waiting"
CloseTCPStream stream
```
