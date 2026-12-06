// Die Debug-Verbindung (electron/debug-session.js) gegen ein gespieltes
// Programm: Ausweis, Anfragen, Ereignisse, Ende. Kein Electron.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { createDebugSession, readMessages } = require('../../electron/debug-session.js');

const frame = (msg) => {
	const body = Buffer.from(JSON.stringify(msg), 'utf8');
	return Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`), body]);
};

async function until(fn) {
	for (let i = 0; i < 200; i++) {
		if (fn()) return;
		await new Promise((r) => setTimeout(r, 10));
	}
	assert.fail('nicht eingetreten: ' + fn);
}

/** Ein Programm, das sich verbindet und Anfragen mit `answer` beantwortet. */
function program(env, { token, answer = () => ({ body: {} }) } = {}) {
	const [port, real] = env.split(':');
	const sock = net.connect(Number(port), '127.0.0.1');
	const p = { sock, closed: false, seen: [], event: (event, body) => sock.write(frame({ seq: 1, type: 'event', event, body })) };
	let buf = Buffer.alloc(0);
	sock.on('error', () => {});
	sock.on('close', () => { p.closed = true; });
	sock.on('connect', () => sock.write(`BLTZNXT-DEBUG 1 ${token ?? real}\r\n`));
	sock.on('data', (d) => {
		buf = readMessages(Buffer.concat([buf, d]), (m) => {
			p.seen.push(m);
			const a = answer(m);
			if (a) sock.write(frame({ type: 'response', request_seq: m.seq, success: true, command: m.command, ...a }));
		});
	});
	return p;
}

test('debug-session: Ausweis, Anfrage, Ablehnung, Ereignis, Ende', async () => {
	const events = [];
	const s = await createDebugSession((e) => events.push(e));
	await assert.rejects(s.request('threads'), /gone/); // noch niemand da
	const p = program(s.env, {
		answer: (m) => (m.command === 'setVariable' ? { success: false, message: 'Not a number' } : { body: { got: m.arguments } })
	});
	await until(() => events.length === 1);
	assert.deepEqual(events, [{ type: 'connected' }]);
	assert.deepEqual(await s.request('evaluate', { expression: 'größe' }), { got: { expression: 'größe' } });
	await assert.rejects(s.request('setVariable', {}), /^Error: Not a number$/);

	// In Stücken und zwei auf einmal
	const bytes = Buffer.concat([frame({ type: 'event', event: 'output', body: { output: 'ä\n' } }), frame({ type: 'event', event: 'terminated' })]);
	p.sock.write(bytes.subarray(0, 30));
	await new Promise((r) => setTimeout(r, 20));
	p.sock.write(bytes.subarray(30));
	await until(() => events.length === 3);
	assert.deepEqual(events[1], { type: 'event', event: 'output', body: { output: 'ä\n' } });
	assert.deepEqual(events[2], { type: 'event', event: 'terminated', body: {} });

	p.sock.end();
	await until(() => events.length === 4);
	assert.deepEqual(events[3], { type: 'closed' });
	await assert.rejects(s.request('threads'), /gone/);
});

test('debug-session: falscher Ausweis fliegt hinaus, der richtige kommt noch an; danach ist zu', async () => {
	const events = [];
	const s = await createDebugSession((e) => events.push(e));
	const stranger = program(s.env, { token: 'falsch' });
	await until(() => stranger.closed);
	assert.deepEqual(events, []);
	const p = program(s.env);
	await until(() => events.length === 1);
	const second = program(s.env);
	await until(() => second.closed);
	assert.equal(p.closed, false);
	s.close();
	await until(() => p.closed);
});

test('debug-session: geht das Programm, scheitern offene Anfragen; Unsinn trennt', async () => {
	const events = [];
	const s = await createDebugSession((e) => events.push(e));
	const p = program(s.env, { answer: () => null });
	await until(() => events.length === 1);
	const open = s.request('stackTrace');
	await until(() => p.seen.length === 1);
	p.sock.write('Content-Length: viel\r\n\r\n');
	await assert.rejects(open, /gone/);
	await until(() => p.closed);
	assert.equal(events.at(-1).type, 'closed');
});

test('debug-session: geschlossen, bevor jemand kam: kein Ereignis', async () => {
	const events = [];
	const s = await createDebugSession((e) => events.push(e));
	s.close();
	const late = program(s.env);
	await until(() => late.closed);
	assert.deepEqual(events, []);
});
