Netchat – the BLTZNXT network test
===================================

Netchat is a small chat with a single room. Everyone who starts it ends up in
the same room as all other testers. This checks whether computers on very
different internet connections can reach each other: with and without IPv6,
behind all kinds of routers and behind carrier-grade NAT (DS-Lite, mobile
networks). It helps the network update of BLTZNXT, a free programming
language for games: https://github.com/Farbfinsternis/bltznxt


How it works
------------

1. Unpack the ZIP (do not start it from inside the ZIP).
2. Double-click netchat.exe.
3. Type a name or keep the suggested one, press Enter.
4. Chat: type, Enter sends. Esc quits.
5. At the end Netchat shows a short report and asks whether it may go to
   bltznxt.com anonymously: Enter sends it, Esc does not.

Even if you meet nobody, you help: "alone, nobody reachable" is a result too.


Windows may ask twice
---------------------

SmartScreen: "Windows protected your PC". Netchat is not signed; a
certificate for that costs money. Click "More info", then "Run anyway".
(Picture: smartscreen.png)

Windows Firewall: "Allow access?" With "Allow access" other testers can join
your room. If you refuse, you can still join other rooms, just not host one;
the report notes that too. (Picture: firewall.png)

Some virus scanners wrongly flag self-made programs. The checksum is in
netchat.zip.sha256 next to the download.


What is transmitted
-------------------

- So that others can find the room, Netchat registers with bltznxt.com. The
  server and the other participants see your public IP address, as with any
  online game.
- Your messages and your name go to the others in the room.
- The report at the end contains only numbers and connection types ("IPv6
  global", "IPv4 private"): no addresses, no names, no chat text. It is only
  sent after you press Enter; the server stores neither your IP address nor
  the time with it. It is also saved as netchat-report.txt next to the
  program, so you can read it before sending or post it in the BLTZNXT
  Discord.


Good to know
------------

- Messages have at most 200 characters, one per second.
- If someone bothers you: click their name on the right and you no longer see
  their messages (only on your computer). Another click undoes it.
- If Netchat ended without its report (crash, window closed), it offers the
  report at the next start.
- The test runs for a while. When it is over, Netchat says so at the start.

Requirements: Windows 10 or 11, 64 bit, OpenGL 3.3.
