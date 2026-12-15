---
id: command.copystream
kind: command
title: CopyStream
symbol: CopyStream
category: commands/networking/general
summary: Copies everything that can be read from one stream into another.
compat: changed
see: [command.readfile, command.writefile, command.readbytes, command.opentcpstream]
aliases: [copy file, pipe, transfer]
---

## Syntax

```blitz
CopyStream src_stream, dest_stream[, buffer_size]
```

## Parameters

| Parameter | Description |
|---|---|
| src_stream | A stream to read from: a file, TCP or UDP stream. |
| dest_stream | A stream to write to. |
| buffer_size | Optional. Size of the chunks in bytes. Default 1024. |

## Returns

Nothing. It reads until the source has nothing more and writes everything to the target.

## Errors

Runtime error `Stream does not exist` if one of the streams is not valid, and `Illegal buffer size` if `buffer_size` is not between 1 and 1048576.

## Differences to Blitz3D

Blitz3D checks the end of the target stream as well and therefore copies nothing into a file; BLTZNXT copies into files too.

## Example

```blitz
out = WriteFile("copy_source.txt")
WriteLine out, "Hello"
CloseFile out
src = ReadFile("copy_source.txt")
dst = WriteFile("copy_target.txt")
CopyStream src, dst
CloseFile src : CloseFile dst
Print "Copied " + FileSize("copy_target.txt") + " bytes"
DeleteFile "copy_source.txt" : DeleteFile "copy_target.txt"
End
```
