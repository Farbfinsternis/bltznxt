#!/usr/bin/env node
// Nachgebauter STUN-Server (RFC 8489, nur Binding) fuer tests/net/stun*.
// NETWORK.md, Abschnitt "IPv4 durch NAT: STUN und Hole Punching".
//
//   node fake_stun.js --port 28851 [--shift 1000] [--change-after 8] [--plain]
//                     [--silent] [--lifetime 30]
//
// Antwortet mit der Absenderadresse; --shift zaehlt etwas auf den Port, so
// sieht es aus wie hinter einem NAT (zwei Server mit verschiedenem --shift:
// ein NAT, der je Ziel einen anderen Port vergibt). --change-after N
// verschiebt die Abbildung nach N Sekunden um weitere 500 (der NAT hat sie
// vergessen und neu vergeben). --plain antwortet nur mit MAPPED-ADDRESS (wie
// alte Server), --silent gar nicht.
// Auf --port + 1 gibt ein TCP-Port die Zahl der Anfragen aus ("requests N")
// und schliesst dann; so liest es das Testprogramm mit OpenTCPStream. Kamen
// BLTZNXT-Pakete an (ein Host klopft zurueck), folgt "BNX packets N from port P".

'use strict';
const dgram = require('dgram');
const net = require('net');

const opt = { port: 28851, shift: 0, changeAfter: 0, plain: false, silent: false, lifetime: 0 };
for (let i = 2; i < process.argv.length; i++) {
  const a = process.argv[i];
  if (a === '--port') opt.port = Number(process.argv[++i]);
  else if (a === '--shift') opt.shift = Number(process.argv[++i]);
  else if (a === '--change-after') opt.changeAfter = Number(process.argv[++i]);
  else if (a === '--plain') opt.plain = true;
  else if (a === '--silent') opt.silent = true;
  else if (a === '--lifetime') opt.lifetime = Number(process.argv[++i]);
  else { console.error('unknown option ' + a); process.exit(2); }
}

const COOKIE = 0x2112A442;
const start = Date.now();
let requests = 0;
const bnx = [];   // Absenderports von BLTZNXT-Paketen (KNOCK)

function attr(type, port, ip, xor) {
  const b = Buffer.alloc(12);
  b.writeUInt16BE(type, 0);
  b.writeUInt16BE(8, 2);
  b[4] = 0;
  b[5] = 0x01;   // IPv4
  b.writeUInt16BE(xor ? (port ^ (COOKIE >>> 16)) : port, 6);
  b.writeUInt32BE(xor ? ((ip ^ COOKIE) >>> 0) : ip, 8);
  return b;
}

const sock = dgram.createSocket('udp4');
sock.on('message', (msg, rinfo) => {
  if (msg.length >= 3 && msg.toString('latin1', 0, 3) === 'BNX') {   // KNOCK eines Hosts (Fall listserver_map4)
    bnx.push(rinfo.port);
    return;
  }
  if (msg.length < 20 || msg.readUInt16BE(0) !== 0x0001 || msg.readUInt32BE(4) !== COOKIE) return;
  requests++;
  if (opt.silent) return;
  let shift = opt.shift;
  if (opt.changeAfter && Date.now() - start >= opt.changeAfter * 1000) shift += 500;
  const port = (rinfo.port + shift) & 0xFFFF;
  const ip = rinfo.address.split('.').reduce((v, x) => (v * 256 + Number(x)) >>> 0, 0);
  const body = opt.plain ? attr(0x0001, port, ip, false)
                         : Buffer.concat([attr(0x0001, 1, 0x01020304, false), attr(0x0020, port, ip, true)]);
  const head = Buffer.alloc(20);
  head.writeUInt16BE(0x0101, 0);
  head.writeUInt16BE(body.length, 2);
  msg.copy(head, 4, 4, 20);   // Cookie und Kennung zurueck
  sock.send(Buffer.concat([head, body]), rinfo.port, rinfo.address);
});
sock.bind(opt.port, '127.0.0.1');

net.createServer(c => c.end('requests ' + requests + '\n' +
                             (bnx.length ? 'BNX packets ' + bnx.length + ' from port ' + [...new Set(bnx)].join(',') + '\n' : '')))
  .listen(opt.port + 1, '127.0.0.1');

if (opt.lifetime) setTimeout(() => process.exit(0), opt.lifetime * 1000);
