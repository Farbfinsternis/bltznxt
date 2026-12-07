// Erweiterung "debugger" ohne Fenster: Haltepunkte, Zeilen nach Änderungen,
// Blöcke großer Felder, und der Ablauf einer Sitzung gegen ein gespieltes Programm.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createApp } from '../../src/app.js';
import { chunks, createBreakpoints, mapLine } from '../../src/extensions/debugger/breakpoints.js';
import { createController } from '../../src/extensions/debugger/session.js';

const settle = (ms = 10) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------ Haltepunkte

test('debugger: Haltepunkte je Datei, Schreibweise des Pfads egal, namenlose werden nicht gemerkt', () => {
	const b = createBreakpoints([{ file: 'C:\\p\\a.bb', lines: [5, 2, 5, 0, 'x'] }, { file: 3 }, null]);
	const seen = [];
	b.onDidChange((f) => seen.push(f));
	assert.deepEqual(b.lines('c:/P/A.bb'), [2, 5]);
	b.toggle('C:\\p\\a.bb', 2);
	b.toggle('#4', 7);
	b.set('#4', [7]); // nichts Neues: keine Meldung
	assert.deepEqual(seen, ['C:\\p\\a.bb', '#4']);
	assert.deepEqual(b.saved(), [{ file: 'C:\\p\\a.bb', lines: [5] }]);
	b.move('#4', 'C:\\p\\neu.bb');
	assert.deepEqual(b.lines('#4'), []);
	assert.deepEqual(b.lines('C:\\p\\neu.bb'), [7]);
	b.setOff('C:\\p\\neu.bb', [7]);
	assert.equal(b.isOff('C:\\p\\neu.bb', 7), true);
	b.clear();
	assert.equal(b.any, false);
	assert.deepEqual(createBreakpoints('Unsinn').files(), []);
});

test('debugger: eine Zeile im geänderten Text wiederfinden', () => {
	const old = 'a\nb\nc\nd\ne';
	const more = 'a\nb\nneu\nneu2\nc\nd\ne';
	assert.deepEqual([1, 2, 3, 4, 5].map((n) => mapLine(old, more, n)), [1, 2, 5, 6, 7]);
	assert.deepEqual([1, 2, 5, 6, 7].map((n) => mapLine(more, old, n)), [1, 2, 3, 4, 5]);
	assert.equal(mapLine(old, 'a\nb\nX\nd\ne', 3), 3); // geänderte Zeile
	assert.ok(mapLine(more, old, 4) <= 5);
	for (const [from, to] of [[old, ''], ['', old], [old, 'x'], ['a\na\na', 'a\na'], ['a\na', 'a\na\na']]) {
		for (let n = 1; n <= from.split('\n').length; n++) {
			const m = mapLine(from, to, n);
			assert.ok(m >= 1 && m <= to.split('\n').length, `${JSON.stringify([from, to])} ${n} -> ${m}`);
		}
	}
});

test('debugger: große Felder in Blöcken zu höchstens hundert', () => {
	assert.equal(chunks(0, 100), null);
	assert.deepEqual(chunks(0, 250), [{ start: 0, count: 100 }, { start: 100, count: 100 }, { start: 200, count: 50 }]);
	assert.deepEqual(chunks(10000, 10000).at(-1), { start: 19900, count: 100 });
	const big = chunks(0, 25001);
	assert.deepEqual(big, [{ start: 0, count: 10000 }, { start: 10000, count: 10000 }, { start: 20000, count: 5001 }]);
});

// ------------------------------------------------------------------ Sitzung

const V = (name, value, more = {}) => ({ name, value, type: '', variablesReference: 0, ...more });

/** Das gespielte Programm: antwortet wie die Laufzeit, hält auf Zuruf. */
function fakePlatform() {
	const handlers = new Map();
	const p = {
		hasBackend: true,
		calls: [],
		store: { async read() { return null; }, async write() {}, async remove() {} },
		on(name, fn) { handlers.set(name, fn); return () => handlers.delete(name); },
		emit: (ev) => handlers.get('debug:event')(ev),
		fronted: [],
		ideInFront: false,
		refuse: {},
		frames: [
			{ id: 2, name: 'Zeige', line: 3, column: 2, source: { path: 'C:/p/a.bb' } },
			{ id: 1, name: 'main program', line: 1, column: 1, source: { path: 'C:/p/a.bb' } }
		],
		vars: {
			1: [V('n', '3'), V('held.Gegner', '{leben = 5}', { variablesReference: 5 }), V('gross', '(249)', { variablesReference: 6, indexedVariables: 250 })],
			2: [V('punkte', '42')],
			3: [V('ANZAHL', '3', { presentationHint: { attributes: ['constant', 'readOnly'] } })],
			4: [V('Gegner', '1 object', { variablesReference: 7, indexedVariables: 1 })],
			5: [V('leben', '5')],
			7: [V('1', '{leben = 5}', { variablesReference: 5 })]
		},
		asked: (command) => p.calls.filter((c) => c.command === command),
		async invoke(service, method, ...args) {
			if (service === 'files' && method === 'resolve') return args[0];
			assert.equal(service, 'debug');
			if (method === 'front') { p.fronted.push(args[0]); return p.ideInFront; }
			if (method === 'detach') { p.calls.push({ command: 'DETACH', token: args[0] }); return; }
			const [token, command, a] = args;
			p.calls.push({ token, command, args: a });
			if (p.refuse[command]) return { error: p.refuse[command] };
			switch (command) {
				// Zeile 2 ist leer, in fremden Dateien gibt es nichts
				case 'setBreakpoints':
					return { body: { breakpoints: a.breakpoints.map((b) => (/a\.bb$|untitled/.test(a.source.path) ? { verified: true, line: b.line === 2 ? 3 : b.line } : { verified: false })) } };
				case 'stackTrace': return { body: { stackFrames: p.frames, totalFrames: p.frames.length } };
				case 'scopes': return { body: { scopes: ['Local', 'Global', 'Constants', 'Types'].map((name, i) => ({ name, variablesReference: i + 1 })) } };
				case 'evaluate': {
					const known = { n: { result: p.vars[1][0].value }, held: { result: '{leben = 5}', variablesReference: 5 } }[a.expression];
					return known ? { body: { variablesReference: 0, ...known } } : { error: `No variable here: ${a.expression}` };
				}
				case 'variables': {
					if (a.variablesReference === 6) return { body: { variables: Array.from({ length: a.count }, (_, i) => V(`(${a.start + i})`, '0')) } };
					return { body: { variables: p.vars[a.variablesReference] } };
				}
				default: return { body: {} };
			}
		}
	};
	return p;
}

async function world() {
	const platform = fakePlatform();
	const revealed = [];
	let controller;
	const app = createApp({
		platform,
		extensions: [
			{
				id: 'stubs',
				contributes: { settings: { 'program.debugFullscreen': { type: 'boolean', default: false } } },
				activate(ctx) {
					ctx.services.provide('editor', { reveal: (line, column) => revealed.push([line, column]), monaco: { editor: { getPosition: () => ({ lineNumber: 4 }) } } });
					ctx.services.provide('files', { openPath: async (uri) => ctx.documents.open({ uri, text: 'x' }) });
				}
			},
			{ id: 'debugger', dependsOn: ['stubs'], activate(ctx) { controller = createController(ctx); controller.start(); } }
		]
	});
	await app.start();
	const w = {
		app, platform, revealed, controller, docs: app.documents,
		get: (key) => app.context.get(key),
		async run(token, doc, extra = {}) {
			app.events.emit('build:started', { token, mode: 'run', file: doc.uri, docId: doc.id, debugger: true, scratchFile: null, ...extra });
			platform.emit({ token, type: 'connected' });
			await settle();
		},
		async stop(token, body) {
			platform.emit({ token, type: 'event', event: 'stopped', body });
			await settle();
		}
	};
	return w;
}

const open = (w, uri = 'C:\\p\\a.bb', text = '1\n\n3\n4\n5') => w.docs.open({ uri, text });

test('debugger: eine Sitzung von vorn bis hinten', async () => {
	const w = await world();
	const doc = open(w);
	w.controller.toggleBreakpoint(2);
	w.controller.toggleBreakpoint(); // F9: Zeile des Cursors
	w.controller.breakpoints.set('C:\\p\\fremd.bb', [1]);
	assert.equal(w.get('debug.active'), false);

	await w.run('t1', doc);
	assert.deepEqual(w.platform.calls.map((c) => c.command), ['initialize', 'launch', 'setBreakpoints', 'setBreakpoints', 'configurationDone']);
	assert.deepEqual(w.platform.asked('launch')[0].args, { fullscreen: false });
	assert.deepEqual(w.platform.asked('setBreakpoints')[0].args, { source: { path: 'C:\\p\\a.bb' }, breakpoints: [{ line: 2 }, { line: 4 }] });
	assert.deepEqual(w.controller.breakpoints.lines(doc.uri), [3, 4], 'rückt auf die nächste Anweisung');
	assert.equal(w.controller.breakpoints.isOff('C:\\p\\fremd.bb', 1), true);
	assert.equal(w.get('debug.active'), true);
	assert.equal(w.get('debug.shown'), false, 'Ansichten erst beim ersten Halt');

	await w.stop('t1', { reason: 'breakpoint' });
	assert.equal(w.get('debug.halted'), true);
	assert.deepEqual(w.revealed.at(-1), [3, 2]);
	assert.deepEqual(w.controller.placeIn(doc), { line: 3, column: 2, top: true, message: '' });
	assert.deepEqual(w.platform.fronted, [true]);
	const [local, , constants, types] = w.controller.shown.roots;
	assert.deepEqual(local.children.map((c) => [c.name, c.editable]), [['n', true], ['held.Gegner', true], ['gross', false]]);
	assert.equal(constants.children, null, 'zugeklappt: nicht geladen');

	// Konstanten und Objektlisten lassen sich nicht ändern
	await w.controller.toggleNode(constants);
	assert.equal(constants.children[0].editable, false);
	await w.controller.toggleNode(types);
	assert.equal(types.children[0].editable, false);
	await w.controller.toggleNode(types.children[0]);
	assert.equal(types.children[0].children[0].editable, false);

	// Ein großes Feld: erst die Blöcke, dann ein Block
	await w.controller.toggleNode(local.children[2]);
	const blocks = local.children[2].children;
	assert.deepEqual(blocks.map((b) => b.name), ['0 … 99', '100 … 199', '200 … 249']);
	await w.controller.toggleNode(blocks[2]);
	assert.deepEqual([blocks[2].children.length, blocks[2].children[0].name], [50, '(200)']);

	// Weiter: das Spiel war vorn und kommt wieder nach vorn
	await w.controller.resume('continue');
	assert.deepEqual(w.platform.fronted, [true, false]);
	assert.deepEqual(w.platform.asked('continue')[0].args, { threadId: 1, front: true }, 'es stellt sich vorher hinter die IDE');
	assert.equal(w.get('debug.halted'), true, 'kein Flackern');
	await settle(200);
	assert.equal(w.get('debug.halted'), false);
	assert.equal(w.get('debug.shown'), true);
	assert.equal(w.controller.placeIn(doc), null);

	w.platform.emit({ token: 't1', type: 'event', event: 'terminated', body: {} });
	w.platform.emit({ token: 't1', type: 'closed' });
	assert.equal(w.get('debug.active'), false);
	assert.equal(w.controller.breakpoints.isOff('C:\\p\\fremd.bb', 1), false);
	assert.deepEqual(w.app.state.get('debug.breakpoints'), [{ file: 'C:\\p\\a.bb', lines: [3, 4] }, { file: 'C:\\p\\fremd.bb', lines: [1] }]);
});

test('debugger: Schritte, geänderte Werte, kein zweiter Schritt vor dem Halt', async () => {
	const w = await world();
	const doc = open(w);
	await w.run('t', doc);
	await w.stop('t', { reason: 'pause' });
	const n = () => w.controller.shown.roots[0].children[0];
	assert.equal(w.controller.differs(n()), false);

	await w.controller.resume('next');
	await w.controller.resume('next');
	assert.equal(w.platform.asked('next').length, 1);
	w.platform.vars[1][0] = V('n', '4');
	await w.stop('t', { reason: 'step' });
	assert.equal(w.controller.differs(n()), true);
	assert.equal(w.controller.differs(w.controller.shown.roots[0].children[1]), false);

	// Dieselbe Variable in einem anderen Aufruf ist eine andere
	await w.controller.resume('stepOut');
	w.platform.frames = [w.platform.frames[1]];
	w.platform.vars[1][0] = V('n', '5');
	await w.stop('t', { reason: 'step' });
	assert.equal(w.controller.differs(n()), false);
});

test('debugger: Werte ändern, abgelehnt und übernommen; Aufrufer ansehen', async () => {
	const w = await world();
	const doc = open(w);
	await w.run('t', doc);
	await w.stop('t', { reason: 'breakpoint' });
	const n = () => w.controller.shown.roots[0].children[0];
	w.platform.refuse.setVariable = 'Not a whole number';
	assert.equal(await w.controller.setValue(n(), 'x'), 'Not a whole number');
	delete w.platform.refuse.setVariable;
	w.platform.vars[1][0] = V('n', '7');
	assert.equal(await w.controller.setValue(n(), '7'), '');
	assert.deepEqual(w.platform.asked('setVariable').at(-1).args, { variablesReference: 1, name: 'n', value: '7' });
	assert.equal(n().value, '7');

	await w.controller.selectFrame(1);
	assert.deepEqual(w.platform.asked('scopes').at(-1).args, { frameId: 1 });
	assert.deepEqual(w.controller.placeIn(doc), { line: 1, column: 1, top: false, message: '' });
});

test('debugger: Überwachen — auswerten, aufklappen, ändern, entfernen, merken', async () => {
	const w = await world();
	const doc = open(w);
	const list = () => w.controller.watches.map((n) => [n.name, n.value]);
	await w.controller.setWatch(' n ');
	await w.controller.setWatch('fehlt');
	await w.controller.setWatch('n'); // steht schon da
	assert.deepEqual(list(), [['n', ''], ['fehlt', '']], 'ohne Programm nur die Namen');
	assert.equal(w.controller.differs(w.controller.watches[0]), false);
	await w.run('t', doc);
	await w.stop('t', { reason: 'breakpoint' });
	assert.deepEqual(list(), [['n', '3'], ['fehlt', 'No variable here: fehlt']]);
	await w.controller.setWatch('held', 1); // statt "fehlt"
	await w.controller.toggleNode(w.controller.watches[1]);
	assert.deepEqual(w.controller.watches[1].children.map((c) => [c.name, c.editable, c.owner]), [['leben', true, 5]]);

	await w.controller.resume('next');
	w.platform.vars[1][0] = V('n', '4');
	await w.stop('t', { reason: 'step' });
	assert.deepEqual(w.controller.watches.map(w.controller.differs), [true, false]);
	assert.equal(w.controller.watches[1].children.length, 1, 'bleibt aufgeklappt');
	await w.controller.selectFrame(1);
	assert.equal(w.platform.asked('evaluate').at(-1).args.frameId, 1);

	assert.equal(await w.controller.evaluate('n'), '4');
	assert.equal(await w.controller.evaluate('Print'), null);
	await w.controller.setWatch('', 0);
	assert.deepEqual(w.app.state.get('debug.watches'), ['held']);
	await w.controller.resume('continue');
	assert.equal(await w.controller.evaluate('n'), null, 'nur im Halt');
});

test('debugger: Laufzeitfehler steht an seiner Zeile', async () => {
	const w = await world();
	const doc = open(w);
	await w.run('t', doc);
	await w.stop('t', { reason: 'exception', text: 'Object does not exist' });
	assert.equal(w.get('debug.failed'), true);
	assert.equal(w.controller.placeIn(doc).message, 'Object does not exist');
	// Danach endet das Programm: den Fokus bekäme irgendein Fenster
	await w.controller.resume('continue');
	assert.deepEqual(w.platform.fronted, [true]);
	assert.deepEqual(w.platform.asked('continue')[0].args, { threadId: 1 });
});

test('debugger: Quelltext während des Laufs geändert: Zeilen stimmen weiter', async () => {
	const w = await world();
	const doc = open(w);
	w.controller.toggleBreakpoint(4);
	await w.run('t', doc);
	const before = w.platform.asked('setBreakpoints').length;
	w.docs.setText(doc.id, 'neu\n1\n\n3\n4\n5');
	w.controller.breakpoints.set(doc.uri, [5]); // die Dekoration ist mitgewandert
	await settle();
	assert.equal(w.platform.asked('setBreakpoints').length, before, 'für das Programm dieselbe Zeile');
	w.controller.toggleBreakpoint(6);
	await settle();
	assert.deepEqual(w.platform.asked('setBreakpoints').at(-1).args.breakpoints, [{ line: 4 }, { line: 5 }]);
	assert.deepEqual(w.controller.breakpoints.lines(doc.uri), [5, 6]);
	await w.stop('t', { reason: 'breakpoint' });
	assert.equal(w.controller.placeIn(doc).line, 4);
	assert.equal(w.controller.sourceChanged, true);
	w.docs.setText(doc.id, '1\n\n3\n4\n5');
	assert.equal(w.controller.sourceChanged, false);
});

test('debugger: namenloser Tab läuft als Datei im Temp-Ordner, Halt bleibt im Tab', async () => {
	const w = await world();
	const doc = w.docs.open({ text: '1\n2\n3' });
	const scratchFile = 'C:\\tmp\\scratch\\1\\untitled.bb';
	w.controller.toggleBreakpoint(3);
	w.platform.frames = [{ id: 1, name: 'main program', line: 3, column: 1, source: { path: 'C:/tmp/scratch/1/untitled.bb' } }];
	await w.run('t', doc, { file: scratchFile, scratchFile });
	assert.equal(w.platform.asked('setBreakpoints')[0].args.source.path, scratchFile);
	await w.stop('t', { reason: 'breakpoint' });
	assert.equal(w.docs.list().length, 1);
	assert.equal(w.controller.placeIn(doc).line, 3);
	// Jetzt bekommt er einen Namen: die Haltepunkte ziehen um, die Sitzung läuft weiter
	w.docs.markSaved(doc.id, { uri: 'C:\\p\\neu.bb' });
	assert.deepEqual(w.controller.breakpoints.saved(), [{ file: 'C:\\p\\neu.bb', lines: [3] }]);
	assert.equal(w.controller.placeIn(doc).line, 3);
	// Auch das Debug-Log findet nach dem Ende in den Tab zurück
	w.platform.emit({ token: 't', type: 'event', event: 'output', body: { output: 'hallo\n', line: 2, source: { path: scratchFile } } });
	w.platform.emit({ token: 't', type: 'closed' });
	assert.deepEqual(w.controller.log, [{ text: 'hallo', file: scratchFile, line: 2 }]);
	await w.controller.goTo(scratchFile, 2);
	assert.deepEqual(w.revealed.at(-1), [2, 1]);
	assert.equal(w.docs.list().length, 1);
});

test('debugger: ein zweites Programm löst das erste ab; scheitert der Anfang, läuft es ohne Debugger', async () => {
	const w = await world();
	const doc = open(w);
	await w.run('t1', doc);
	await w.run('t2', doc);
	assert.deepEqual(w.platform.asked('DETACH').map((c) => c.token), ['t1']);
	w.platform.emit({ token: 't1', type: 'closed' }); // geht t2 nichts an
	assert.equal(w.get('debug.active'), true);
	w.platform.refuse.launch = 'geht nicht';
	const warn = console.warn;
	console.warn = () => {};
	await w.run('t3', doc);
	console.warn = warn;
	assert.deepEqual(w.platform.asked('DETACH').map((c) => c.token), ['t1', 't2', 't3']);
	assert.equal(w.get('debug.active'), false);
});

test('debugger: das Log behält die letzten Zeilen', async () => {
	const w = await world();
	const doc = open(w);
	await w.run('t', doc);
	for (let i = 0; i < 6000; i++) w.platform.emit({ token: 't', type: 'event', event: 'output', body: { output: `${i}\n` } });
	assert.equal(w.controller.log.at(-1).text, '5999');
	assert.ok(w.controller.log.length <= 5500);
	assert.equal(w.controller.log[0].text, String(w.controller.logDropped));
	await w.run('t2', doc);
	assert.deepEqual([w.controller.log.length, w.controller.logDropped], [0, 0]);
});
