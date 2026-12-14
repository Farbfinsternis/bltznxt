---
id: topic.network.multiplayer
kind: topic
title: Multiplayer on a LAN
category: commands/networking
summary: Create a session, discover rooms and exchange messages with other players using the BLTZNXT multiplayer API.
aliases: [NetChat, DirectPlay, LAN, room, local network]
see: [command.startnetgame, command.findnetgames, command.sendnetmsg, topic.network.migration, topic.network.internet, topic.network.diagnostics]
samples: [samples/netchat/netchat.bb]
---

## Choose how to start

Each running program can join one session and own multiple players. BLTZNXT handles the UDP protocol internally. You do not need to create a UDP stream. Games built with the original DirectPlay runtime cannot participate.

| Goal | Call | Success |
| --- | --- | --- |
| Join automatically or start a room | [StartNetGame](help:command.startnetgame) | 1 joined or 2 hosting |
| Open a named room | [HostNetGame](help:command.hostnetgame) | 2 |
| Connect to a selected host | [JoinNetGame](help:command.joinnetgame) | 1 |

All three return 0 on failure. Set the same [application ID](help:command.netgameapp) and [port](help:command.netgameport) before starting. The default game port is UDP 2350. Discovery broadcasts on the local IPv4 network. A direct join can also use IPv6.

## Build a room picker

Call [FindNetGames](help:command.findnetgames) when the user requests a refresh. Each search replaces the old list. Display NetGameName, NetGamePlayers and NetGameLAN for each entry. Keep the index only until the next search. Pass NetGameName and NetGameIP from the same entry to JoinNetGame. If the host has left, refresh the list.

## Example

Start this program on two computers on the same LAN. Wait for the first to show Hosting before starting the second. Press Space to send a greeting to the other computer. Escape leaves the room. These settings disable the list server, UPnP and STUN unless overridden externally.

```blitz
Graphics 640,480,0,2
NetGameApp "help-chat"
NetGameServer ""
NetGameUPnP 0
NetGameStun ""
mode = StartNetGame()
If mode = 0 Then RuntimeError "Could not join or host"
If mode = 2 Then Print "Hosting" Else Print "Joined"
me = CreateNetPlayer("Guest")
If me = 0 Then RuntimeError "Cannot create player"
While Not KeyHit(1)
    If KeyHit(57) Then SendNetMsg 1,"Hello",me
    While RecvNetMsg()
        Select NetMsgType()
        Case 1
            Print NetPlayerName(NetMsgFrom()) + " says " + NetMsgData()
        Case 100
            Print "Player joined"
        Case 101
            Print "Player left"
        Case 102
            Print "Now hosting"
        Case 200
            Print "Session lost"
            StopNetGame
            End
        End Select
    Wend
    Delay 10
Wend
StopNetGame
End
```

## Follow NetChat

Open `samples/netchat/netchat.bb`. In `EnterRoom`, follow the search and join decisions. Then read `Arrive`, `SendChat` and `Receive`. The chat adds its own outgoing line because broadcasts skip the sender’s program. A direct message to another local player does enter the local queue.
