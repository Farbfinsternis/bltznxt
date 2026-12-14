---
id: topic.network.internet
kind: topic
title: Internet games and list servers
category: commands/networking
summary: Connect by address or publish a room for discovery over IPv4 and IPv6.
aliases: [NetChat, NAT, STUN, UPnP, IPv6, list server, hole punching, CGNAT]
see: [command.netgameserver, command.netgameip, command.joinnetgame, command.netgamestun, command.netgameupnp, topic.network.diagnostics]
samples: [samples/netchat/netchat.bb]
---

## Join a known host

Pass a host name or address to [JoinNetGame](help:command.joinnetgame). An empty room name accepts any name with the matching application ID. The examples below show address formats. Replace the documentation addresses with the host's address.

| Destination | Address string |
| --- | --- |
| IPv4 with the configured game port | 192.0.2.10 |
| IPv4 with another port | 192.0.2.10:2351 |
| IPv6 with the configured game port | 2001:db8::10 |
| IPv6 with another port | [2001:db8::10]:2351 |

## Publish and discover

BLTZNXT provides list server implementations in `listserver/games.php` and `listserver/listserver.js` in the source repository. The game operator chooses the endpoint. There is no central directory. In `samples/netchat/netchat.bb`, SERVER_URL is empty initially. Set it to your deployed endpoint for an internet test.

1. Set [NetGameServer](help:command.netgameserver) and NetGameApp on both machines before starting. Hosting registers the room with the directory.
2. On the other machine call FindNetGames and check [NetGameServerStatus](help:command.netgameserverstatus). Results can include LAN rooms too.
3. Pass the selected [NetGameIP](help:command.netgameip) string unchanged to JoinNetGame while the list is current. The runtime can use additional addresses associated with the listing.

A listing only confirms registration. The players still need a working UDP path. The directory coordinates connection attempts and does not carry gameplay messages.

## IPv4, NAT and IPv6

A host can ask its router for a UDP mapping through UPnP. [NetGameForwarded](help:command.netgameforwarded) reports the router's answer. With carrier-grade NAT, another translation layer may remain upstream. STUN helps identify the external IPv4 mapping. If the mapping changes with each destination, UDP hole punching may fail.

When both machines have usable IPv6, a listing can advertise IPv6 even if the directory itself uses IPv4. The list service can coordinate an outgoing packet from the host to the joining peer. Check the [diagnostic log](help:command.netgamelog) to see which address family succeeded.

## External services

A list server learns connection addresses and room information. STUN requests expose the requesting address to the configured providers. Game messages are unencrypted. Keep credentials and private information out of messages. For a LAN-only setup see [the local chat example](help:topic.network.multiplayer#example).
