---
id: topic.ide.migration
kind: topic
title: Move a Blitz3D game to BLTZNXT
category: ide
summary: Check compatibility of old source files, libraries, networking and graphics before distribution.
aliases: [Migration, compatibility, Kompatibilität, Blitz3D, Windows-1252, Umlaute, known issues]
see: [topic.ide.projects, topic.ide.debugger, topic.ide.game-folder, topic.plugins.migration, topic.network.multiplayer, command.loadmesh, keyword.int]
---

## Start with the original files

Work on a copy. Open the main source and keep its relative paths and existing encoding. The IDE preserves Windows-1252 and CRLF files. Converting strings to UTF-8 can change byte lengths and offsets. Check accented text, saved data and file names on the target system.

## Check dependencies

- Run F7. Replace legacy UserLibs declarations with [plugin commands](help:topic.plugins.migration). CallDLL returns zero without calling the library.
- Test old DirectPlay games on two machines. BLTZNXT uses [UDP multiplayer](help:topic.network.multiplayer). Use matching builds on both ends.
- Check objects before using them. Invalid entity handles can stop even a release build. Inspect the failing line and its caller in the [debugger](help:topic.ide.debugger).

## Compare results

Full screen keeps the desktop resolution and scales the game image. Check aspect ratio, input coordinates and lighting on a representative scene. Compare integer conversions near half values with [Int](help:keyword.int).

See `KNOWN_ISSUES.md` in the source tree for the detailed compatibility list. Test the final [game folder](help:topic.ide.game-folder) on a clean machine.
