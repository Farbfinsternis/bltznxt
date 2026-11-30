# Networking in BlitzNext

Blitz3D had two network layers: TCP and UDP streams, and 14 multiplayer commands built on
DirectPlay (`StartNetGame` … `NetMsgData$`). DirectPlay is a switched-off legacy component on
current Windows, so BlitzNext implements the 14 commands on its own UDP protocol. Programs keep
their code; what changes is listed below.

## The short version

```blitzbasic
; host: HostNetGame("my game")       client: JoinNetGame("my game", "192.168.1.20")
; or simply, on every machine:
If StartNetGame() = 0 Then RuntimeError "No network game"
me = CreateNetPlayer("Player")

While Not KeyHit(1)
	While RecvNetMsg()
		Select NetMsgType()
		Case 100 : Print NetPlayerName(NetMsgFrom()) + " joined"
		Case 101 : Print "a player left"
		Case 102 : Print "this program is the host now"
		Case 1   : Print NetPlayerName(NetMsgFrom()) + ": " + NetMsgData()
		End Select
	Wend
	If KeyHit(57) Then SendNetMsg 1, "hello", me      ; to everyone else
	Delay 10
Wend
StopNetGame
```

## Differences from Blitz3D

| Topic | Blitz3D (DirectPlay) | BlitzNext |
|---|---|---|
| `StartNetGame()` | Dialog: host or join, connection type, IP | **No dialog.** Searches the LAN for about a second, joins a game it finds (returns 1), otherwise hosts one (returns 2). Build your own join dialog with `FindNetGames` |
| Connections | TCP/IP, IPX, modem, serial | UDP over IPv4 and IPv6 (see [IPv6](#ipv6)) |
| Playing with Blitz3D | — | A BlitzNext program cannot join a game of a program built with the original Blitz3D |
| `JoinNetGame(name$, ip$)` | Exact game name required; empty IP searches the LAN | Empty name joins any game at that address; the name is compared without case; `ip$` may carry a port (`"1.2.3.4:2351"`), be an IPv6 address (`"2a03:ed00::1"`, with a port in brackets: `"[2a03:ed00::1]:2351"`) or a host name. Empty IP or `"0.0.0.0"` searches the LAN |
| Message type | Sent as a signed byte (150 arrives as -106) | Sent as a full integer. Type 0 is never delivered; use 1–99 for your own messages |
| Message to one of your own players | Never arrives | Arrives (local to local). A message to everyone (`to_player = 0`) still skips the sending program |
| A host that crashes | DirectPlay noticed nothing for at least 17 s and blocked the other programs | Noticed after 5 s; the oldest remaining program becomes host |
| Timing | `JoinNetGame` about 6 s, `StopNetGame` about 3 s | `JoinNetGame` a few milliseconds, `StopNetGame` at most 0.5 s; `StartNetGame` about 1 s when it finds a game, about 2 s before it hosts |
| Name of a player who left | `<unknown>` | The name stays available until the program has read the player's 101 and fetched the next message, then `<unknown>`. A program that reads a 100 late, after the player already left, can still ask for the name |
| Limits | — | Messages up to 16 MB (`SendNetMsg` refuses longer ones on stderr); at most 64 programs per game (a 65th gets `JoinNetGame: the game is full`), 4096 players per game, player names up to 1024 bytes; at most 64 MB of messages wait for `RecvNetMsg`, further ones are dropped with a note on stderr. These keep a program that is open to the internet from running out of memory |

Unchanged: the return values, `reliable = 1` as default, long messages (1 MB tested),
a 100 for every player already in the game right after joining, no 100 for your own players,
`NetPlayerName$` returning `<unknown>` for unknown players (and, see above, for players who left once their 101 has been read) and `<all>` for 0, and the runtime
errors "Multiplayer game not started" (sending or receiving without a game) and "Multiplayer
game already started" (hosting or joining twice).

## New commands

| Command | What it does |
|---|---|
| `FindNetGames([timeout_ms = 1000])` | Searches the LAN and, if set, the list server; returns the number of games found. Blocks for the timeout |
| `NetGameName$(index)` | Name of game `index` (1 … count) |
| `NetGameIP$(index)` | Its address, with the port when it is not the game port (`"1.2.3.4:2351"`, `"[2a03:ed00::1]:2351"`); passes straight into `JoinNetGame`, which then also tries the game's other address |
| `NetGamePlayers(index)` | Number of players in it |
| `NetGameLAN(index)` | 1 if it was found in the LAN, 0 if it came from the list server |
| `NetGameHost()` | 1 while this program hosts the game (also after a host migration) |
| `NetGameApp id$` | Program ID: only games with the same ID are found or joined. Default: empty, so all BlitzNext programs see each other, as with DirectPlay |
| `NetGamePort port` | Game port, default 2350 |
| `NetGameServer url$` | List server for internet games; `""` switches it off |
| `NetGameUPnP enable` | Ask the router to forward the game port while hosting (UPnP); default on, 0 switches it off, for example for LAN-only games |
| `NetGameStun servers$` | STUN servers for NAT hole punching, `"host:port,host:port"`; `""` switches hole punching off. Default: `stun.l.google.com:19302,stun.cloudflare.com:3478`. Takes effect at the next `HostNetGame`/`JoinNetGame` (see [IPv4 behind NAT](#ipv4-behind-nat-hole-punching)) |
| `NetGameForwarded()` | While hosting: 1 if the router forwards the game port, 0 if not, -1 while the answer is still pending (a few seconds after hosting) |
| `NetGameServerStatus()` | HTTP status of the last list request to the list server: 200 if it worked, the error otherwise (404: the list server is gone), 0 without an answer, -1 if none was made yet |
| `NetGameLog file$` | Writes a diagnostic log of the network code to `file$` (see below); `""` stops it |
| `NetGameReport(text$)` | Sends `text$` (at most 16 KB) as a report to the list server (`a=report`) and waits for the answer, at most 10 s; returns 1 if it was stored, 0 if not (the reason goes to stderr). Meant for public tests that collect diagnostic logs, see [samples/netchat/](samples/netchat/); the program decides what goes into the text |

A join dialog in a few lines:

```blitzbasic
n = FindNetGames()
For i = 1 To n
	Print i + ": " + NetGameName(i) + " (" + NetGamePlayers(i) + " players) " + NetGameIP(i)
Next
pick = Input("Join which game (0 = host)? ")
If pick = 0 Then HostNetGame("my game") Else JoinNetGame(NetGameName(pick), NetGameIP(pick))
```

When a join fails, the reason goes to stderr, for example
`JoinNetGame: host runs 'racer', this program is 'shooter'` or
`JoinNetGame: no answer from 1.2.3.4:2350, [2a03:ed00::1]:2350`.

### Diagnostic log

`NetGameLog file$` (or `log = file` in the `.net` file, or `BLTZNXT_NET_LOG`) writes what the
network code does, one line per event with the seconds since the log was opened: which
families this computer has, hosting, UPnP, STUN and the kind of NAT, the list server, knocking and
hole punching, every join with the
family it used and how long it took, host migrations and lost connections. It is meant to be
shared when something does not work, so it never contains addresses or ports of other
computers, player or game names, or messages; addresses only appear as a kind ("IPv4
carrier-grade NAT", "IPv6 global"):

```
[    0.001] BLTZNXT network log, protocol 3, Windows 10.0.26200, 2026-11-17
[    0.001] client sockets: IPv4 yes, IPv6 yes
[    0.001] this computer: IPv4 private, IPv6 global
[    2.566] join: trying 2 addresses (IPv6, IPv4), game from the list server
[    2.568] knock: accepted by the list server
[    5.582] join: joined over IPv6 after 3.0 s (knock accepted)
```

A host behind NAT also logs what STUN found, for example
`STUN: 2 of 2 server(s) answered; IPv4 public, mapping stable` (hole punching should work) or
`... mapping changes per destination` (it will not; see below). When a client joins over IPv4
and also tried the host's STUN mapping, the log says which address answered:
`join: joined over IPv4 via the host's STUN mapping after 0.1 s` or `... via the listed address ...`.

## Settings from outside

Old programs can be pointed at another game or list server without changing their code. The
first source that sets a value wins:

1. Environment variables `BLTZNXT_NET_JOIN`, `BLTZNXT_NET_SERVER`, `BLTZNXT_NET_APP`,
   `BLTZNXT_NET_PORT`, `BLTZNXT_NET_LAN`, `BLTZNXT_NET_UPNP`, `BLTZNXT_NET_STUN`, `BLTZNXT_NET_LOG`
2. A file `<program>.net` next to the program, one setting per line:
   ```
   ; comment
   join   = 1.2.3.4:2350      ; StartNetGame joins exactly here (IPv6: [2a03:ed00::1]:2350)
   server = https://example.org/games.php
   app    = racer
   port   = 2350
   lan    = 0                 ; do not search the LAN
   upnp   = 0                 ; do not ask the router to forward the port
   stun   = 0                 ; no NAT hole punching (or: stun = myserver.example:3478)
   log    = net.log           ; diagnostic log, see above
   ```
3. What the program sets with `NetGameServer`, `NetGameApp`, `NetGamePort`, `NetGameUPnP`,
   `NetGameStun` and `NetGameLog`

## Internet games

LAN games and games at a known IP work right away. To find games over the internet, run a
**list server**: games register there when they host and disappear when they end, and
`FindNetGames` lists them. BlitzNext ships two implementations in [listserver/](listserver/):
`games.php` for any web space with PHP and SQLite, and `listserver.js` for Node.js. Each game
author runs their own; there is no central BlitzNext server.

The host must be reachable from outside. Behind a home router that means forwarding the game
port (UDP 2350 unless changed) to the hosting machine. BlitzNext asks the router to do that by
itself (UPnP) whenever a program hosts, also after a host migration, and removes the forwarding
again on `StopNetGame` and when the program ends. The forwarding is leased for an hour and
renewed while the game runs, so a crashed program does not leave it open for long; routers that
only know permanent forwardings get a permanent one. `NetGameForwarded()` tells whether it
worked.

It does not work when UPnP is off in the router (a FRITZ!Box has to allow it per device, under
the port sharing settings of that device), when another computer already has the port, or
behind carrier-grade NAT (DS-Lite, many mobile networks): there the router gets the forwarding,
but its own address is not public. BlitzNext says which case it is on stderr, for example
`Net UPnP: no router answered; to host over the Internet, forward UDP port 2350 to this
computer by hand`. Then forward the port by hand, host on another machine, or use IPv6 (next
section). Most of the time none of that is needed, because BlitzNext also punches a hole through
the NAT by itself (next section). UPnP only forwards IPv4.

While a game is hosted with UPnP, its port is open to the internet, not only to the LAN. A game
meant only for the LAN can switch it off with `NetGameUPnP 0`.

### IPv4 behind NAT: hole punching

Nearly every computer sits behind a router that translates addresses (NAT), many lines also
behind the provider's carrier-grade NAT. Such a router lets answers in, but drops packets from
the internet that nobody asked for, so a host behind it cannot be reached, and with
carrier-grade NAT no forwarding helps. BlitzNext gets through without any settings, for games
found through a list server:

1. The host asks a public **STUN server** from its game port under which address and port it
   appears on the internet, and reports that to the list server along with its game.
2. A player who joins asks the same from their own side and tells the list server
   ("knocking", as for IPv6).
3. The host fetches the knock within 3 seconds and sends the player a few packets, while the
   player already sends its join to the host's public address. Once both sides have sent, both
   routers let the other side's packets in.

The host keeps its mapping alive with one small STUN packet every 25 seconds. When a host drops
out, the new host knocks at every other program, so they can reconnect to it.

This works with most home routers and many carrier-grade NATs. It does not work behind a NAT that
uses a different port for every destination ("symmetric", found in some mobile networks and
companies; the log says `mapping changes per destination`) and behind firewalls that block
outgoing UDP altogether, as in many companies. There only a relay would help, which BlitzNext does
not have. Hole punching only runs when a list server is set; a game meant only for the LAN sends
nothing to STUN servers. `NetGameStun ""`, `stun = 0` or `BLTZNXT_NET_STUN=0` switch it off;
`NetGameStun "myserver.example:3478"` uses your own server (for example coturn) instead of the
public ones.

### IPv6

More and more lines have no public IPv4 address of their own any more: behind carrier-grade NAT
nobody can host over IPv4, not even with a forwarding by hand. Most of these lines do have
IPv6, and with IPv6 every computer has a public address of its own. BlitzNext uses both
families without any change to the program:

- Every program listens on IPv4 and IPv6. If IPv6 is switched off on the computer, everything
  runs over IPv4 as before.
- A host that registers with a list server also reports its IPv6 address, even when the list
  server itself is only reachable over IPv4 (as on most web space). `FindNetGames` then knows
  both addresses of the game, `NetGameIP$` names the one that suits this computer (IPv6 when it
  cannot reach the IPv4 address or when both sides have a public IPv6 address, else IPv4),
  and `JoinNetGame` tries both at once.
- If the host drops out, the other programs find the new host over whichever family they share
  with it.
- The LAN search stays on IPv4; every home network has IPv4.

IPv6 only helps when **both** sides have it. A player with IPv4 only still cannot reach a host
behind carrier-grade NAT.

**The router's firewall.** IPv6 has no NAT, but the router still drops packets from the
internet that nobody asked for. BlitzNext gets through it by **knocking**: a player who joins a
game from the list server tells the list server "I want to join this game from this address".
The host asks the list server every 3 seconds and sends each such player a few packets, which
opens its firewall for exactly that address; the player's join gets through right after. This
needs no settings and works with any router, but only for games found through a list server, and
a join can take a few seconds longer.

Without a list server, or if knocking is not enough for a router, allow incoming UDP on the game
port (2350 unless changed) over IPv6 for the hosting computer in the router. On a FRITZ!Box this
is a port sharing for IPv6 in the settings of that device. Some routers can open such a pinhole
on request (UPnP IGD 2 or PCP); BlitzNext does not use that.

### Privacy

A game that is hosted through a list server shows its public IP addresses to everyone who reads
the list, and the operator of the list server stores them while the game runs. A player who
knocks shows their IPv6 address, or with hole punching their public IPv4 address and port, to the
list server and the host; the list server keeps it until the host has fetched it and treats it as
expired after 30 seconds.

For hole punching, the operator of the STUN server sees the public address and port of a program
that hosts or joins a game from a list server, and when it did so, but no names and no content.
This is the same that every video call in a browser reveals. A host also shows its public port
in the list. `stun = 0` switches it off.

For IPv6, Windows uses changing ("temporary") addresses for outgoing connections, and BlitzNext
reports the one the system picks. Like an IPv4 address it reveals the line, but it does not
identify the computer for good: it changes, typically every day.

## How it works

The host is the centre: every client has one connection, to the host, which passes messages on.
Each connection has a reliable channel (sequence numbers, acknowledgements, resending, order)
and an unreliable one; long messages are split and joined again. A background thread keeps the
connections alive even while the program does not call `RecvNetMsg`. When the host leaves or
stops answering for 5 s, the oldest remaining program becomes host and gets a 102; the others
reconnect to it at every address they know for it, and everyone gets a 101 for the old host's
players. Messages sent during the
switch may be lost, reliable ones from clients are delivered after it. The design notes are in
[NETWORK.md](NETWORK.md) (German).

## Testing

`bash tests/net/run_net_tests.sh` runs several programs at once, every case over 127.0.0.1 and
again over ::1: joining, messages, 20 % packet loss, host migration, a crashed host, the LAN
search, the list server, and UPnP against a simulated router (`tests/net/fake_igd.js`). Further
cases mix the families (a client with IPv4 only and one with IPv6 only in one game, a host
migration across families, a list server reached over IPv4 for a host with IPv6) and check
knocking against a simulated router firewall, STUN against a simulated STUN server
(`tests/net/fake_stun.js`), and hole punching on join and after a host migration behind the
simulated firewall. A real router can be checked
with [samples/network/upnpcheck.bb](samples/network/upnpcheck.bb). `bash tests/run_tests.sh` includes it.
