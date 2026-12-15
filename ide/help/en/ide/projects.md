---
id: topic.ide.projects
kind: topic
title: Create and run a project
category: ide
summary: Choose a main file, check compiler errors and keep build settings with the game.
aliases: [Projekte, Projekt, bltzprj, main file, Hauptdatei, F5, F6, F7]
see: [topic.ide.editing, topic.ide.debugger, topic.ide.game-folder, topic.ide.migration, keyword.include, topic.steam.setup]
---

## Choose the entry point

A single tab can run without a project. Once several files belong to one game, choose **File > New Project...** and save the `.bltzprj` next to the code. Check the main file in **File > Project Settings...**.

F5 builds that main file even while a helper is open. If a change seems to have no effect, check the selected main file and its [Include](help:keyword.include) statements. Opening a folder only selects the files shown in the sidebar.

## Check and run

| Key | Action |
| --- | --- |
| F7 | Check for compiler errors. |
| F5 | Run or continue a paused program. |
| F6 | Run again. |
| Shift+F5 | Stop the program. |

Follow an error in Output to its source line. Fix the first error and check again. For a program that compiles but produces the wrong result, use the [debugger](help:topic.ide.debugger).

## Prepare a build

Set the icon and Windows version information in the project settings. Use **Program > Create Executable...** for the program or [create a game folder](help:topic.ide.game-folder) to include its media and libraries.
