---
id: topic.steam.stats
kind: topic
title: Achievements and player statistics
category: plugins/steam
summary: Read API names, update stats and confirm a submission.
see: [plugin.bltzsteam.steamachievementcount, plugin.bltzsteam.steamachievementname, plugin.bltzsteam.steamachievement, plugin.bltzsteam.steamstattype, plugin.bltzsteam.steamsetstat, plugin.bltzsteam.steamstorestats, plugin.bltzsteam.steamresetstats, topic.steam.events]
samples: [samples/steam/steam480_stats.bb]
---

## Inspect achievements

Use API names for calls and localized titles for display. After SteamInit succeeds, this lists the current state without changing the account.

```blitz
For i = 0 To SteamAchievementCount() - 1
    key$ = SteamAchievementName(i)
    Print SteamAchievementTitle(key$)
    Print SteamAchievement(key$)
Next
```

## Save a change

Check SteamStatType before choosing an integer or float setter. Pass the new total. Batch changes with unlocks and call SteamStoreStats. A successful request still needs SteamEventStored with value 1 for confirmation.

Only clear achievements or reset stats on disposable test data. These operations can change the signed-in player's records.

## Sample

See `samples/steam/steam480_stats.bb` in the BLTZNXT source tree.
