// Quellkontext (HELP_PLAN.md, H0): Vervollständigung und Hilfe sehen die
// Plugins der Datei, die gebaut wird.
//
//   npm test

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createEmitter } from '../../src/core/events.js';
import { createDocuments } from '../../src/core/documents.js';
import { createSourceContext } from '../../src/core/source-context.js';
import { createApp } from '../../src/app.js';

function setup() {
	const documents = createDocuments();
	const events = createEmitter();
	let target = null;
	const sc = createSourceContext({ documents, events, projects: () => ({ buildTarget: () => target }) });
	const seen = [];
	sc.onDidChange((c) => seen.push(c));
	const openProject = (file, projectName = 'Game') => {
		target = { file, projectName };
		events.emit('project:changed', {});
	};
	const closeProject = () => {
		target = null;
		events.emit('project:changed', null);
	};
	return { documents, sc, seen, openProject, closeProject };
}

test('ohne Projekt gilt die aktive .bb-Datei', () => {
	const { documents, sc } = setup();
	assert.deepEqual(sc.get(), { source: '', origin: 'none', project: '' });
	documents.open({ uri: 'C:/game/main.bb' });
	assert.deepEqual(sc.get(), { source: 'C:/game/main.bb', origin: 'file', project: '' });
	// eine andere Datei als .bb oder eine namenlose vorne: keine Quelle, auch keine gemerkte
	documents.open({ uri: 'C:/game/readme.txt' });
	assert.deepEqual(sc.get(), { source: '', origin: 'none', project: '' });
	documents.open({});
	assert.deepEqual(sc.get(), { source: '', origin: 'none', project: '' });
	// eine Seite danach erbt wieder die letzte .bb-Datei
	documents.open({ kind: 'page', page: 'help', label: 'Help' });
	assert.deepEqual(sc.get(), { source: 'C:/game/main.bb', origin: 'remembered', project: '' });
});

test('die gemerkte Datei wird umbenannt, während die Hilfe vorne ist: der neue Pfad gilt', () => {
	const { documents, sc, seen } = setup();
	const main = documents.open({ uri: 'C:/game/main.bb' });
	documents.open({ kind: 'page', page: 'help', label: 'Help' });
	documents.move(main.id, 'C:/game/game.bb');
	assert.deepEqual(sc.get(), { source: 'C:/game/game.bb', origin: 'remembered', project: '' });
	assert.equal(seen.at(-1).source, 'C:/game/game.bb');
	// umbenannt in etwas anderes als .bb: keine Quelle mehr
	documents.move(main.id, 'C:/game/game.txt');
	assert.deepEqual(sc.get(), { source: '', origin: 'none', project: '' });
});

test('mit Projekt gilt die Hauptdatei, auch wenn eine Include-Datei im Unterordner vorne ist', () => {
	const { documents, sc, openProject, closeProject } = setup();
	documents.open({ uri: 'C:/game/main.bb' });
	openProject('C:/game/main.bb');
	documents.open({ uri: 'C:/game/lib/enemy.bb' });
	assert.deepEqual(sc.get(), { source: 'C:/game/main.bb', origin: 'project', project: 'Game' });
	closeProject();
	assert.deepEqual(sc.get(), { source: 'C:/game/lib/enemy.bb', origin: 'file', project: '' });
});

test('eine Seite vorne (Hilfe) behält die zuletzt aktive Quelle', () => {
	const { documents, sc } = setup();
	const main = documents.open({ uri: 'C:/game/main.bb' });
	documents.open({ kind: 'page', page: 'help', label: 'Help' });
	assert.deepEqual(sc.get(), { source: 'C:/game/main.bb', origin: 'remembered', project: '' });
	// die gemerkte Datei wird geschlossen: keine Quelle mehr
	documents.close(main.id);
	assert.deepEqual(sc.get(), { source: '', origin: 'none', project: '' });
});

test('onDidChange meldet nur echte Wechsel', () => {
	const { documents, seen, openProject } = setup();
	const a = documents.open({ uri: 'C:/game/main.bb' });
	const b = documents.open({ uri: 'C:/game/lib/enemy.bb' });
	assert.deepEqual(seen.map((c) => c.source), ['C:/game/main.bb', 'C:/game/lib/enemy.bb']);
	openProject('C:/game/main.bb');
	assert.equal(seen.at(-1).origin, 'project');
	const before = seen.length;
	// Wechsel zwischen Dateien des Projekts ändert die Quelle nicht
	documents.activate(a.id);
	documents.activate(b.id);
	assert.equal(seen.length, before);
});

test('die App stellt den Dienst bereit, er folgt "projects", sobald es den gibt', async () => {
	const store = { read: async () => null, write: async () => {} };
	let target = null;
	const fakeProjects = {
		id: 'fake-projects',
		activate(ctx) {
			ctx.services.provide('projects', { buildTarget: () => target });
		}
	};
	const app = createApp({ platform: { store }, extensions: [fakeProjects] });
	await app.start();
	const sc = app.services.get('sourceContext');
	app.documents.open({ uri: 'C:/x/a.bb' });
	assert.equal(sc.get().origin, 'file');
	target = { file: 'C:/x/main.bb', projectName: 'X' };
	app.events.emit('project:changed', {});
	assert.equal(sc.get().source, 'C:/x/main.bb');
});
