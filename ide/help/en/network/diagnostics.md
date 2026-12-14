---
id: topic.network.diagnostics
kind: topic
title: Diagnose a connection with NetChat
category: commands/networking
summary: Distinguish discovery failures, list server errors, blocked joins and lost sessions.
aliases: [NetChat, troubleshooting, firewall, log, report, .net, BLTZNXT_NET_LOG]
see: [command.netgamelog, command.netgamereport, command.netgameserverstatus, command.netgameforwarded, topic.network.internet, topic.network.migration]
samples: [samples/netchat/netchat.bb]
---

## Locate the failing step

| Symptom | First check |
| --- | --- |
| Both programs host | Start one first. Compare application IDs and UDP ports. A LAN broadcast may not cross network segments. |
| A LAN search is empty | Try a direct join using the known host address. If that works, investigate local discovery. |
| The directory returns no games | Read NetGameServerStatus after FindNetGames. A 200 response may have no matching rooms. |
| A listed room cannot be joined | Refresh the listing. Compare the host and client logs for IPv4, IPv6 and NAT results. |
| Chat stops after the host leaves | Check for events 102 and 200 and verify that the replacement host is reachable. |

## Check settings first

The first supplied value wins for each setting. Environment variables take precedence over a file named after the program with a `.net` extension beside the executable. That file takes precedence over program calls. For example, `BLTZNXT_NET_JOIN` overrides automatic StartNetGame discovery. The other variable suffixes are SERVER, APP, PORT, LAN, UPNP, STUN and LOG.

For a local test of NetChat, save these settings as `netchat.net` beside `netchat.exe`. Use a separate log file per process. Remove the test settings when finished.

```text
app = netchat
port = 2350
lan = 1
upnp = 0
stun = 0
log = netchat-test.log
```

## Read the timeline

Start [NetGameLog](help:command.netgamelog) before discovery. Look for available address families, hosting, list requests, mapping results and the final join outcome. A stable STUN mapping can help with IPv4. A successful list request alone cannot establish that the host is reachable.

In `samples/netchat/netchat.bb`, compare `CheckServer`, `ReadLog` and `CheckReach` with the timeline. Check standard error for a busy port, application mismatch or a full room.

## Share a report deliberately

Logging writes a local file. [NetGameReport](help:command.netgamereport) separately submits the text supplied by your program. Show the destination and text to the user first. Send only after approval. Keep the report within 16,384 bytes and avoid player names, chat contents and addresses.
