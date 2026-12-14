---
id: topic.steam.scores
kind: topic
title: Read a Steam leaderboard
category: plugins/steam
summary: Request ranks asynchronously and inspect the rows of the matching SteamEventScores.
see: [plugin.bltzsteam.steamgetscores, plugin.bltzsteam.steamsubmitscore, plugin.bltzsteam.steamscoreplayers, plugin.bltzsteam.steamscorecount, plugin.bltzsteam.steamscorerank, plugin.bltzsteam.steamscorevalue, topic.steam.events]
samples: [samples/steam/steam480_scores.bb]
---

## Choose the range

Pass [SteamScoresTop](help:plugin.bltzsteam.steamscorestop) for global ranks, [SteamScoresAround](help:plugin.bltzsteam.steamscoresaround) for nearby players or [SteamScoresFriends](help:plugin.bltzsteam.steamscoresfriends) for friends.

## Read results

After initialization, request a configured board once with `SteamGetScores(board$,SteamScoresTop,10,1)`. If the call succeeds, handle this event inside the [event loop](help:topic.steam.events).

```blitz
If ev = SteamEventScores And SteamEventText() = board$
    If SteamEventValue() < 0 Then Print "Download failed"
    For i = 0 To SteamScoreCount() - 1
        Print SteamScoreRank(i)
        Print SteamScoreName(i)
        Print SteamScoreValue(i)
    Next
EndIf
```

Submitting a score can change a public leaderboard. Use a test board and check SteamEventScoreSent before displaying a new rank.

## Sample

See `samples/steam/steam480_scores.bb` in the BLTZNXT source tree.
