---
id: topic.network.migration
kind: topic
title: Player events and host migration
category: commands/networking
summary: Maintain a roster, react to a departing host and recover when a session cannot continue.
aliases: [NetChat, migration, disconnect, 100, 101, 102, 200]
see: [command.recvnetmsg, command.netmsgtype, command.netgamehost, command.netplayername, command.stopnetgame, topic.network.multiplayer]
samples: [samples/netchat/netchat.bb]
---

## Read one event at a time

Drain [RecvNetMsg](help:command.recvnetmsg) each frame. Capture the type and sender before fetching the next message. Use player IDs as keys because names can repeat. Add your own player when CreateNetPlayer succeeds.

| Type | NetMsgFrom | Action |
| --- | --- | --- |
| 1–99 | Sending player | Decode the payload according to your game protocol. |
| 100 | Remote player | Add the player if absent. Joining also queues one event per existing player. |
| 101 | Departing player | Read the name now and remove the player from the roster. |
| 102 | -1 | This program has become host. Enable host-only work. |
| 200 | 0 | The session is lost. Stop the game before searching again. |

## When a host leaves

A clean departure starts migration. If the host disappears, the runtime detects a silent peer after about five seconds. The oldest remaining program in the session takes over. Its players keep their IDs. The other programs attempt to reconnect. During migration a client queues reliable outgoing messages and may drop unreliable updates.

Check [NetGameHost](help:command.netgamehost) whenever responsibility matters. Event 102 only goes to the new host. The runtime transfers the network role. Your game must keep enough shared state on clients to resume simulation.

## Reproduce with NetChat

Open `samples/netchat/netchat.bb` on three machines. Start the host, then join with A and B in that order. Close the host. A should announce the promotion and B should still be able to exchange chat messages with A. Follow `Receive` for the event handling and `EnterRoom` for a new search after event 200. If clients split into separate rooms, compare the [logs](help:topic.network.diagnostics).
