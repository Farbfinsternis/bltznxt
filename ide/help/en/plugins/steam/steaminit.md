---
id: plugin.bltzsteam.steaminit
kind: command
title: SteamInit
symbol: SteamInit
category: plugins/steam
plugin: bltzsteam
summary: Connect the running program to Steam and check whether Steam services are available.
compat: new
aliases: [Steamworks, App ID, Spacewar, bltzsteam]
see: [topic.steam.setup, topic.steam.events, plugin.bltzsteam.steaminiterror, plugin.bltzsteam.steamrestart]
samples: [samples/steam/steam480.bb]
---

## Syntax

```blitz
ready = SteamInit([appid])
```

## Parameters

| Parameter | Description |
| --- | --- |
| appid | Optional integer. A positive value sets the Steam app ID for this process. The default is 0. |

With no explicit ID, an IDE run can use the project app ID. When Steam launches the game, use `SteamInit()` to keep its launch context. If your game calls `SteamRestart`, do so before initialization.

## Returns

1 when Steam is ready, otherwise 0. Call `SteamInitError$()` for the diagnostic message. The plugin attempts initialization only once per program run.

## Errors

If the compiler cannot find `SteamInit`, set up the experimental Steam plugin with the Steamworks SDK for the project first. If initialization returns 0 at runtime, check the app ID and that the Steam client is running and signed in. Restart the program after correcting the problem.

## Differences to Blitz3D

BLTZNXT provides this command through the `bltzsteam` plugin. It requires no UserLibs declaration. Reading this page does not install or enable the plugin.

## Example

This development example uses the Spacewar test app ID 480. Use your own app ID for your game. Run the example in a project with the plugin available.

```blitz
If SteamInit(480)
    Print "Steam is ready"
    SteamShutdown
Else
    Print SteamInitError$()
EndIf
WaitKey
End
```
