Netchat – the BLTZNXT network test
===================================

Netchat is a small chat with a single room. Everyone who starts it ends up in
the same room as all other testers. This checks whether computers on very
different internet connections can reach each other: with and without IPv6,
behind all kinds of routers and behind carrier-grade NAT (DS-Lite, mobile
networks). It helps the network update of BLTZNXT, a free programming
language for games: https://bltznxt.com

New in round 2: Netchat punches a hole through the router ("hole punching").
This should connect computers that could not reach each other in round 1
because one had IPv4 only and the other sat behind carrier-grade NAT.


How it works
------------

1. Unpack the ZIP (do not start it from inside the ZIP).
2. Double-click netchat.exe.
3. Type a name or keep the suggested one, press Enter.
4. Chat: type, Enter sends. Esc quits. Please quit with Esc, not with the
   window's X button: only then does Netchat show the report.
5. At the end Netchat shows a short report and asks whether it may go to
   bltznxt.com anonymously: Enter sends it, Esc does not.

Even if you meet nobody, you help: "alone, nobody reachable" is a result too.


Windows may ask twice
---------------------

SmartScreen: "Windows protected your PC". Netchat is not signed; a
certificate for that costs money. Click "More info", then "Run anyway".

Windows Firewall: "Allow access?" With "Allow access" other testers can join
your room. If you refuse, you can still join other rooms, just not host one;
the report notes that too.

Some virus scanners wrongly flag self-made programs. The checksum is in
netchat.zip.sha256 next to the download.


How the connection comes about
------------------------------

- Netchat registers its room with bltznxt.com, the list server of the
  BLTZNXT project. When you start Netchat, it fetches the list of rooms
  there and then connects directly to the host. The chat itself runs
  directly between the computers, not through a server.
- To get through routers, Netchat uses, without any settings: IPv6 when
  both sides have it, with a "knock" through bltznxt.com; a public STUN
  server, which only tells your computer under which address it appears on
  the internet (for hole punching over IPv4); and, while you host, a
  request to your router to open UDP port 2350 (UPnP). The opening goes
  away again when Netchat ends.


What is transmitted, and to whom
--------------------------------

- bltznxt.com gets the host's public IP addresses (IPv4, IPv6) with port,
  the room name and the number of people. Everyone who fetches the list
  sees them. They disappear at the latest 90 seconds after the room ends.
  Whoever joins sends their public address with the knock; it is deleted
  after 30 seconds at most. The IP address of every request is kept for 60
  seconds, for the limit against abuse. Like every web page, the web host
  may additionally keep an access log.
- The others in the room get your name and your messages, along with your
  public IP address, your address in your home network and, if you have
  one, your IPv6 address (so that they find each other again when the host
  leaves). Messages are not encrypted: please do not write anything
  confidential.
- STUN servers of Google (stun.l.google.com) and Cloudflare
  (stun.cloudflare.com) get a tiny packet without content. The operator
  sees your public IPv4 address, the port and the time, no names and no
  messages; what it keeps is up to its own privacy policy. While you host,
  Netchat asks again every 25 seconds, so that the way through the router
  stays open. Video calls in the browser use the same servers.
- The report at the end contains only numbers and connection types ("IPv6
  global", "IPv4 private"): no addresses, no names, no chat text. It is only
  sent after you press Enter; the server stores neither your IP address nor
  the time with it. It is also saved next to the program, one file per
  start with the date and time in its name, for example
  netchat-report-2026-11-28_1830.txt. You can read it before sending or
  post it in the BLTZNXT Discord. The start time is in the report too, so
  reports from the same time can be matched.
  Please post the .txt file, not netchat-send-later.flag: that is only a
  note for Netchat, not the report.
- Netchat makes no other connections: no ads, no tracking, no update check.

If you do not want STUN or UPnP, put a text file netchat.net next to
netchat.exe with the line "stun = 0" and/or "upnp = 0". Others may then be
unable to reach your room; joining still works.

All the details:
https://github.com/Farbfinsternis/bltznxt/blob/main/NETWORKING.md#connections-and-outside-services


Good to know
------------

- Messages have at most 200 characters, one per second.
- If someone bothers you: click their name on the right and you no longer see
  their messages (only on your computer). Another click undoes it.
- If Netchat ended without its report (crash, window closed), it offers the
  report at the next start if you start it from the same folder.
- The test runs for a while. When it is over, Netchat says so at the start.

Requirements: Windows 10 or 11, 64 bit, OpenGL 3.3.
