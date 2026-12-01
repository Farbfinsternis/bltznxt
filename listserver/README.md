# BlitzNext list server

A list server lets players find internet games. A game registers when it hosts
(`HostNetGame` with `NetGameServer url$` set), sends a heartbeat every 30 s and unregisters
when it ends; `FindNetGames` asks for the list. The game itself still runs directly between
the players; the list server only introduces them. See [NETWORKING.md](../NETWORKING.md).

Two implementations of the same interface:

| File | Runs on | Storage |
|---|---|---|
| `games.php` | any web space with PHP 7.4+ and SQLite (PDO) | `games.sqlite` next to the script |
| `listserver.js` | Node.js, no packages | memory |

## games.php

Upload `games.php` and `.htaccess` into a folder PHP may write to, then set
`NetGameServer "https://example.org/folder/games.php"` in the game (or `server = …` in the
game's `.net` file). The `.htaccess` keeps the database, which holds IP addresses, and the
report file `reports.log` from being
downloaded on Apache; on other web servers block `*.sqlite` and `*.log` yourself. Fetch
`reports.log` by FTP; set `REPORTS_FILE` to `''` in `games.php` to switch reports off.

## What the server stores

Whoever runs a list server holds IP addresses of players for a short time, so tell your players
(see "What a game author should tell players" in [NETWORKING.md](../NETWORKING.md#connections-and-outside-services)).
`games.php` stores:

| Data | Kept |
|---|---|
| Per hosted game: public IPv4 address, IPv6 address, STUN mapping, port, game name, program ID, player count, protocol version, a random key and token | Until `a=bye`, at the latest 90 s after the last heartbeat |
| Per knock: the joining player's public IPv6 or IPv4 address and port | Until the host fetches it, at most 30 s |
| Per request: the sender's IP address and the time, for the request limit | 60 s |
| Per report: the sender's IP address and the time, for the report limit | 1 hour |
| Reports: the text, with the day, `app` and protocol, no address, no time | Until you delete `reports.log` |

Nothing else, and nothing is passed on. Your web host may keep its own access log of every
request, with full or shortened IP addresses; check its settings, as that is outside
`games.php`. `listserver.js` keeps the same data in memory only; unless started with
`--quiet`, it prints each registration, departure and knock with its address to the console.

## listserver.js

```
node listserver.js --port 8080 [--host 0.0.0.0] [--trust-proxy] [--quiet]
```

`--trust-proxy` takes the client address from `X-Forwarded-For`; use it only behind your own
reverse proxy. `--host ::` listens on IPv6 as well. `--allow-local-ip6` is for the test suite
only: it accepts non-global `ip6` addresses such as `::1`; `--allow-local-ip4` likewise accepts private and loopback addresses in `map4` and `ip4`. `--reports <file>` switches on `a=report`
(see below) and appends the reports to that file; `--gone` answers every request with 404, for
testing how a program notices that the list server was taken down.

## Interface

One URL, plain-text answers, one line per game.

| Request | Parameters | Answer |
|---|---|---|
| `GET ?a=list` | `app`, `v` | per game: `name<TAB>ip<TAB>port<TAB>players<TAB>token<TAB>ip6<TAB>map4` |
| `POST a=host` | `app`, `name`, `port`, `players`, `v`, `token`, `ip6`, `map4` | `ok <key>` or `err <reason>` |
| `POST a=beat` | `key`, `players`, `map4` | `ok` or `err gone` (register again) |
| `POST a=bye` | `key` | `ok` |
| `POST a=knock` | `app`, `token`, `ip6` or `ip4`, `port` | `ok` or `err <reason>` |
| `POST a=knocks` | `key` | `ok`, then per knock `addr<TAB>port`; or `err gone` |
| `POST a=report` | `app`, `v`, `text` | `ok` or `err <reason>` (`games.php`: `reports.log` next to it; `listserver.js`: with `--reports` only) |

The server takes the host's IP address from the request, so a host behind a router is listed
with its public address. `ip` is the IPv4 address, `ip6` the IPv6 address; either may be empty.
A server reached over IPv4 never sees the host's IPv6 address, so the host sends it along as
`ip6`; the server only takes a global one (2000::/3). If the host registers over IPv6, its
sender address goes into `ip6` and the parameter is ignored. A `games.php` database from before
the IPv6 field gets the new column on the first request. Entries without a heartbeat for 90 s
disappear.

Knocking gets a player through the firewall of the host's router, which IPv6 still has even
without NAT. A client that wants to join over IPv6 posts `a=knock` with the game's `app` and
`token` and its own IPv6 address and port (over IPv6 the server takes the sender address). The
host asks `a=knocks` every 3 s, which also counts as a heartbeat, and sends each knocker a few
packets; that opens its firewall for exactly that address. Knocks wait 30 s, at most 16 per
game, and asking clears them.

For IPv4 behind NAT the host learns from a public STUN server under which address and port its
game port appears outside (`map4`, `ip:port`) and sends it with `a=host` or `a=beat`; it is
listed as the seventh field. A client that wants to join posts `a=knock` with `ip4` and `port`
set to its own mapping from STUN; the host sends it a few packets from its IPv4 game port while
the client sends to `map4`, which opens both NATs (hole punching). `map4` and `ip4` take only
public IPv4 addresses (not private, loopback, carrier-grade NAT, link-local or multicast). A
`games.php` database from before `map4` gets the new column on the first request.

Limits against abuse: names and IDs up to 64 characters, at most 8 games per IP address, at
most 60 requests per IP address and minute. A knock makes a host send three small packets to
the given address, so knocks only take global IPv6 or public IPv4 addresses.

Reports (`a=report`, sent by `NetGameReport`) are for public tests such as Netchat
([samples/netchat/](../samples/netchat/)): a program sends an anonymous text, and the server
appends it to its report file with a separator line that names the day (no time), the `app` and
the protocol. It stores neither the sender's IP address nor the time; the address is only kept
for a while for the request limit, as with every request. Control characters other than line
feed and tab are removed. Limits: 16 KB per report, 5 reports per IP address and hour, and once
the file is larger than 5 MB the answer is `err full`. The server does not check what the text
says; keeping addresses and names out of it is the job of the program that sends it.
