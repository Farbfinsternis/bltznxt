---
id: command.startnetgame
kind: command
title: StartNetGame
symbol: StartNetGame
category: commands/networking/multiplayer
summary: Search for a multiplayer game and join it, or host a new game if no join succeeds.
compat: changed
aliases: [DirectPlay, LAN, UDP, host, join]
see: [topic.network.multiplayer, command.findnetgames, command.hostnetgame, command.joinnetgame, topic.network.diagnostics]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
result = StartNetGame()
```

## Returns

| Result | Meaning |
| --- | --- |
| 0 | The network game could not start. |
| 1 | This program joined an existing game. |
| 2 | This program is hosting a new game. |

By default the call searches the LAN and any configured list server. To offer a choice of sessions, call `FindNetGames` and use `JoinNetGame` or `HostNetGame` instead. An explicit external join target takes precedence over discovery and does not fall back to hosting.

## Errors

Call `StopNetGame` before starting another session. If the result is 0, check that the game port is available. If two machines both return 2, check that they use the same application ID and port and can exchange UDP traffic.

## Differences to Blitz3D

The original opened a DirectPlay dialog. BLTZNXT uses its own UDP protocol over IPv4 and IPv6 and starts without a dialog. A BLTZNXT program cannot join a game hosted by the original Blitz3D runtime.

## Example

Run this program on two computers on the same LAN. Wait until the first displays "Hosting" before starting the second. Press Escape on each computer to leave.

```blitz
Graphics 640,480,0,2
NetGameApp "help-demo"
NetGameServer ""
NetGameUPnP 0
NetGameStun ""
result = StartNetGame()
If result = 0 Then RuntimeError "Could not start a game"
If result = 2 Then Print "Hosting" Else Print "Joined"
player = CreateNetPlayer("Player")
If player = 0 Then RuntimeError "Cannot create player"
While Not KeyHit(1)
    While RecvNetMsg()
        Print "Message type " + NetMsgType()
    Wend
    Delay 10
Wend
StopNetGame
End
```
