---
id: topic.network.streams
kind: topic
title: TCP and UDP streams
category: commands/networking
summary: Choose a transport and exchange data between two endpoints on the same computer.
aliases: [sockets, localhost, loopback, IPv4]
see: [command.counthostips, command.createtcpserver, command.createudpstream, topic.network.multiplayer]
---

## Choose a transport

Use TCP for an ordered sequence of bytes. Each side must agree how many bytes to read or where a record ends. Use UDP when each update fits in a single datagram and your program can handle a missing or delayed update. Both stream APIs use IPv4. For rooms, player IDs, host changes or IPv6, see [Multiplayer on a LAN](help:topic.network.multiplayer).

[CountHostIPs](help:command.counthostips) fills a list of integer IPv4 addresses. Read it with [HostIP](help:command.hostip) and format an address with [DottedIP](help:command.dottedip). A high first byte can make an address negative. Check for a nonzero result.

## TCP

A listener accepts connections. Each accepted stream represents one client. Use matching operations such as WriteLine and ReadLine at opposite ends. If a reader waits for a line ending that never arrives, it can block the whole frame. Set [TCPTimeouts](help:command.tcptimeouts) before the read.

## Example

Run this one program with TCP port 28642 free. It opens both ends locally and prints the line sent by the client. Closing the listener also closes the accepted stream.

```blitz
TCPTimeouts 2000,500
listener = CreateTCPServer(28642)
If listener = 0 Then RuntimeError "TCP port busy"
client = OpenTCPStream("127.0.0.1",28642)
If client = 0 Then RuntimeError "Connect failed"
peer = AcceptTCPStream(listener)
If peer = 0 Then RuntimeError "Accept failed"
WriteLine client,"Hello over TCP"
Print ReadLine(peer)
CloseTCPStream client
CloseTCPServer listener
End
```

## UDP

Each [SendUDPMsg](help:command.sendudpmsg) sends all pending writes together. Each successful [RecvUDPMsg](help:command.recvudpmsg) replaces the incoming buffer. Read the fields in the order written. Eof describes the current datagram. Another datagram can still arrive.

This second program chooses two free ports and sends the integer 42 to the loopback address. The reported source port should equal UDPStreamPort(sender).

```blitz
receiver = CreateUDPStream()
sender = CreateUDPStream()
If receiver = 0 Or sender = 0 Then RuntimeError "Cannot bind UDP"
UDPTimeouts 500
WriteInt sender,42
SendUDPMsg sender,2130706433,UDPStreamPort(receiver)
ip = RecvUDPMsg(receiver)
If ip <> 0
    Print DottedIP(ip) + ":" + UDPMsgPort(receiver)
    Print ReadInt(receiver)
Else
    Print "No datagram arrived"
EndIf
CloseUDPStream sender
CloseUDPStream receiver
End
```
