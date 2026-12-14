---
id: topic.steam.events
kind: topic
title: Process Steam events
category: plugins/steam
summary: Poll callbacks after Flip or Delay and read each payload before advancing.
see: [plugin.bltzsteam.steamnextevent, plugin.bltzsteam.steameventvalue, plugin.bltzsteam.steameventtext, topic.steam.setup, topic.steam.stats, topic.steam.scores, topic.steam.devices]
samples: [samples/steam/steam480.bb]
---

## Drain the queue

After SteamInit succeeds, run this inside the main loop. Flip or Delay gives callbacks time to run. The queue holds up to 256 events. Read the value, text and any score rows before calling SteamNextEvent again, even if the next result is zero.

```blitz
Delay 1
Repeat
    ev = SteamNextEvent()
    If ev = 0 Then Exit
    Select ev
        Case SteamEventOverlay
            paused = SteamEventValue()
        Case SteamEventQuit
            quitting = True
    End Select
Forever
```

Check quitting in the outer loop and shut down cleanly.

## Event payloads

| Constant | Meaning |
| --- | --- |
| [SteamEventOverlay](help:plugin.bltzsteam.steameventoverlay) | Overlay visibility changed. Value 1 means active and 0 means closed. |
| [SteamEventStats](help:plugin.bltzsteam.steameventstats) | User statistics arrived. Value is the Steam result code, with 1 for success. |
| [SteamEventStored](help:plugin.bltzsteam.steameventstored) | A stats submission completed. Value 1 indicates success. Check other result codes before assuming the save succeeded. |
| [SteamEventAchievement](help:plugin.bltzsteam.steameventachievement) | An achievement update was stored. Text gives its API name. Value 0 denotes an unlock and a positive value reports progress. |
| [SteamEventQuit](help:plugin.bltzsteam.steameventquit) | Steam requested shutdown. Finish local cleanup and leave the main loop. |
| [SteamEventDLC](help:plugin.bltzsteam.steameventdlc) | DLC installation finished. Value is the DLC app ID. |
| [SteamEventScores](help:plugin.bltzsteam.steameventscores) | A leaderboard download completed. Text is the board name. Value is the row count, -1 for an unknown board or -2 for a failed request. |
| [SteamEventScoreSent](help:plugin.bltzsteam.steameventscoresent) | A score submission completed. Text is the board name. Value is the new rank, 0 if unchanged, -1 for an unknown board or -2 on failure. |
| [SteamEventKeyboard](help:plugin.bltzsteam.steameventkeyboard) | The floating keyboard closed. Its text arrives through the normal input path. |

## Sample

See `samples/steam/steam480.bb` in the BLTZNXT source tree.
