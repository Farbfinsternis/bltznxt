---
id: topic.ide.game-folder
kind: topic
title: Create a game folder
category: ide
summary: Package a program with its libraries, licenses and media files for distribution.
aliases: [Spielordner, Game Folder, export, package, media, Medien, executable]
see: [topic.ide.projects, topic.ide.debugger, topic.ide.migration, topic.steam.setup]
---

## List the media

Open **File > Project Settings...** and list the files your game loads relative to the project. Keep the directory layout used in the code.

| Pattern | Effect |
| --- | --- |
| `sounds/*.ogg` | Include Ogg files directly inside sounds. |
| `**/*.png` | Include PNG images across folders. |
| `!gfx/raw` | Exclude the raw artwork folder. |

Source files, project files and `steam_appid.txt` stay out of the game folder.

## Build and verify

1. Choose **Program > Create Game Folder...**. Check the target, file count and unmatched patterns. An empty media list is suitable only if the game needs no extra files.
2. Save any changed files or test saves from an earlier output before replacing it. The entire previous folder may go to the trash.
3. Create the folder and check for the program, libraries and licenses. Resolve missing license warnings before distribution.
4. Test a copy outside the source tree. Load a level and play a sound to catch missing assets. Keep saves created by testing out of the distribution.
