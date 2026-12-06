// Eine Debug-Sitzung: die IDE lauscht auf 127.0.0.1, das Programm verbindet sich.
//
// Das Programm bekommt BLTZNXT_DEBUG=<port>:<token> in die Umgebung, verbindet
// sich damit und schreibt "BLTZNXT-DEBUG 1 <token>". Danach sprechen beide das
// Debug Adapter Protocol (DEBUGGER.md): die IDE fragt, das Programm antwortet
// und meldet Ereignisse. Wer sich ohne das Token verbindet, fliegt hinaus.
//
// Kein Electron hier — wie build-runner.js unter reinem Node prüfbar.
//
// Ereignisse (`onEvent`):
//   { type: 'connected' }              das Programm ist da und wartet auf configurationDone
//   { type: 'event', event, body }     ein Ereignis des Programms ('stopped', 'output', ...)
//   { type: 'closed' }                 Verbindung zu Ende (nur nach 'connected')

'use strict';

const crypto = require('crypto');
const net = require('net');

const GREETING_MS = 5000;
const MAX_MESSAGE = 64 * 1024 * 1024;

/**
 * @param {(event: object) => void} onEvent
 * @returns {Promise<{ env: string, request(command: string, args?: object): Promise<object>, close(): void }>}
 */
async function createDebugSession(onEvent) {
	const token = crypto.randomBytes(16).toString('hex');
	const server = net.createServer();
	/** Wer sich verbunden, aber noch nicht ausgewiesen hat. @type {Set<net.Socket>} */
	const guests = new Set();
	/** @type {net.Socket | null} */
	let program = null;
	let closed = false;
	let seq = 0;
	/** @type {Map<number, { resolve: Function, reject: Function }>} */
	const pending = new Map();

	function end() {
		if (closed) return;
		closed = true;
		server.close();
		for (const s of guests) s.destroy();
		for (const p of pending.values()) p.reject(new Error('The program is gone'));
		pending.clear();
		if (program) {
			program.destroy();
			onEvent({ type: 'closed' });
		}
	}

	function onMessage(msg) {
		if (msg.type === 'event') {
			onEvent({ type: 'event', event: msg.event, body: msg.body || {} });
		} else if (msg.type === 'response') {
			const p = pending.get(msg.request_seq);
			pending.delete(msg.request_seq);
			if (!p) return;
			if (msg.success) p.resolve(msg.body || {});
			else p.reject(new Error(msg.message || `${msg.command} failed`));
		}
	}

	function accept(sock) {
		guests.add(sock);
		sock.setNoDelay(true);
		let buf = Buffer.alloc(0);
		const timer = setTimeout(() => sock.destroy(), GREETING_MS);
		sock.on('error', () => {}); // 'close' folgt
		sock.on('close', () => {
			clearTimeout(timer);
			guests.delete(sock);
			if (sock === program) end();
		});
		sock.on('data', (chunk) => {
			buf = buf.length ? Buffer.concat([buf, chunk]) : chunk;
			if (sock !== program) {
				const eol = buf.indexOf('\r\n');
				if (eol < 0) {
					if (buf.length > 200) sock.destroy();
					return;
				}
				if (program || closed || buf.toString('latin1', 0, eol) !== `BLTZNXT-DEBUG 1 ${token}`) {
					sock.destroy();
					return;
				}
				clearTimeout(timer);
				guests.delete(sock);
				program = sock;
				buf = buf.subarray(eol + 2);
				server.close(); // eine Sitzung, ein Programm
				for (const s of guests) s.destroy();
				onEvent({ type: 'connected' });
			}
			try {
				buf = readMessages(buf, onMessage);
			} catch {
				end(); // kein DAP
			}
		});
	}

	server.on('connection', accept);
	await new Promise((resolve, reject) => {
		server.once('error', reject);
		server.listen(0, '127.0.0.1', resolve);
	});
	server.removeAllListeners('error');
	server.on('error', end);

	return {
		env: `${server.address().port}:${token}`,
		request(command, args = {}) {
			if (closed || !program) return Promise.reject(new Error('The program is gone'));
			const id = ++seq;
			const body = Buffer.from(JSON.stringify({ seq: id, type: 'request', command, arguments: args }), 'utf8');
			return new Promise((resolve, reject) => {
				pending.set(id, { resolve, reject });
				program.write(Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`), body]));
			});
		},
		close: end
	};
}

/** Alle vollständigen Nachrichten abgeben, der Rest bleibt. Wirft, wenn es kein DAP ist. */
function readMessages(buf, onMessage) {
	for (;;) {
		const head = buf.indexOf('\r\n\r\n');
		if (head < 0) {
			if (buf.length > 4096) throw new Error('kein Kopf');
			return buf;
		}
		const m = /Content-Length: (\d+)/i.exec(buf.toString('latin1', 0, head));
		const n = m ? Number(m[1]) : NaN;
		if (!(n > 0 && n <= MAX_MESSAGE)) throw new Error('keine Länge');
		if (buf.length < head + 4 + n) return buf;
		onMessage(JSON.parse(buf.toString('utf8', head + 4, head + 4 + n)));
		buf = buf.subarray(head + 4 + n);
	}
}

module.exports = { createDebugSession, readMessages };
