---
id: command.sendnetmsg
kind: command
title: SendNetMsg
symbol: SendNetMsg
category: commands/networking/multiplayer
summary: Send a typed string to one player or to all other programs in the session.
compat: changed
see: [topic.network.multiplayer, command.recvnetmsg, command.netmsgto, command.createnetplayer]
samples: [samples/netchat/netchat.bb]
---

## Syntax

```blitz
SendNetMsg type,msg$,from_player[,to_player][,reliable]
```

## Parameters

| Parameter | Description |
| --- | --- |
| type | Application message code. Use 1 through 99 to avoid runtime events. |
| msg$ | Payload string. Game messages travel without encryption. |
| from_player | ID of the local player sending this message. |
| to_player | Optional target player ID. The default 0 sends to all other programs. |
| reliable | Optional delivery mode. The default 1 requests reliable delivery. Use 0 for disposable updates. |

## Usage

Type 0 and unknown recipients are ignored. Payloads larger than 16 MiB are rejected with a diagnostic on standard error. Broadcast skips every local player. A specific local recipient receives a queued message. Display your own outgoing chat line locally.

## Errors

Calling this without an active session raises `Multiplayer game not started`.

## Differences to Blitz3D

Message types retain the full integer value. A direct message to a local player is delivered.

## Usage example

```blitz
SendNetMsg 1,"Hello",me
SendNetMsg 2,"Ready",me,otherPlayer,1
```
