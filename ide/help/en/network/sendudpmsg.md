---
id: command.sendudpmsg
kind: command
title: SendUDPMsg
symbol: SendUDPMsg
category: commands/networking/udp
summary: Send the bytes written to a UDP stream as one datagram and clear the output buffer.
compat: changed
see: [topic.network.streams, command.recvudpmsg, command.udpstreamport, command.hostip]
---

## Syntax

```blitz
SendUDPMsg udp_stream,dest_ip[,dest_port]
```

## Parameters

| Parameter | Description |
| --- | --- |
| udp_stream | Open handle returned by [CreateUDPStream](help:command.createudpstream). |
| dest_ip | Destination IPv4 integer, for example [HostIP](help:command.hostip)(1) after a successful lookup. |
| dest_port | Optional destination port. Omitted or 0 uses the requested bind port. If you bound to 0, specify the actual destination explicitly. |

## Usage

The input buffer stays intact. A second send without another write sends an empty datagram. Delivery and order are not guaranteed. The IPv4 payload limit is 65,507 bytes. Prefer small messages to avoid fragmentation. There is no delivery result.

## Errors

A closed or invalid handle raises `UDP Stream does not exist`.

## Differences to Blitz3D

BLTZNXT also permits IPv4 broadcast destinations.

## Usage example

```blitz
WriteString socket,"pong"
SendUDPMsg socket,UDPMsgIP(socket),UDPMsgPort(socket)
```
