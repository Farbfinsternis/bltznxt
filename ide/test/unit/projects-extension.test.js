// Erweiterung "projects" (P9) gegen echte Dateien in %TEMP%: was passiert, wenn
// eine Änderung am Projekt noch geschrieben wird, während es geschlossen wird.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

import { createApp } from '../../src/app.js';
import files from '../../src/extensions/files/index.js';
import projects from '../../src/extensions/projects/index.js';

const require = createRequire(import.meta.url);
const filesService = require('../../electron/services/files.js');

/** Die IDE mit einem Projekt auf der Platte; `hold()` hält das nächste Schreiben der .bltzprj an. */
async function world(t) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-proj-'));
	t.after(() => fs.rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
	const file = path.join(root, 'Spiel.bltzprj');
	fs.writeFileSync(file, JSON.stringify({ name: 'Spiel', main: 'spiel.bb' }));
	fs.writeFileSync(path.join(root, 'spiel.bb'), 'End\r\n');

	let gate = null;
	const w = { root, file, errors: [] };
	w.hold = () => {
		let release;
		const held = new Promise((r) => (release = r));
		gate = held;
		return release;
	};
	const platform = {
		hasBackend: true,
		store: { async read() { return null; }, async write() {}, async remove() {} },
		on() { return () => {}; },
		async invoke(svc, method, ...args) {
			if (svc === 'files') {
				if (method === 'write' && String(args[0]).endsWith('.bltzprj') && gate) {
					const held = gate;
					gate = null;
					await held;
				}
				return filesService.api[method](...args);
			}
			if (svc === 'host') return method === 'info' ? { platform: process.platform } : [];
			return undefined;
		}
	};
	const stubs = [
		{ id: 'toolchain', activate: (ctx) => ctx.services.provide('toolchain', { info: { available: true, switches: [] } }) },
		{ id: 'editor', activate: (ctx) => ctx.services.provide('editor', { setDiagnostics() {}, clearDiagnostics() {}, reveal() {} }) }
	];
	const app = createApp({ platform, extensions: [...stubs, files, projects] });
	app.services.provide('dialogs', { async message(m) { w.errors.push(m.text); return 'ok'; } });
	await app.start();
	w.app = app;
	w.projects = app.services.get('projects');
	return w;
}

test('projekt: eine Änderung, die beim Schließen noch geschrieben wird, holt das Projekt nicht zurück', async (t) => {
	const w = await world(t);
	assert.equal(await w.projects.open(w.file), true);
	assert.equal(w.app.context.get('project.name'), 'Spiel');

	const release = w.hold();
	const pending = w.projects.update((p) => ({ ...p, commandLine: '-x' }));
	assert.equal(await w.projects.close(), true);
	release();
	assert.deepEqual(await pending, []);

	// Gespeichert ist die Änderung trotzdem
	assert.equal(JSON.parse(fs.readFileSync(w.file, 'utf8')).commandLine, '-x');
	// ...aber das Projekt bleibt zu
	assert.equal(w.projects.current, null);
	assert.equal(w.app.context.get('project.open'), false);
	assert.equal(w.app.context.get('project.name'), '');

	// Wieder öffnen geht ohne Fehler (vorher: current.file undefined -> toLowerCase)
	assert.equal(await w.projects.open(w.file), true);
	assert.equal(w.projects.current.file.toLowerCase(), w.file.toLowerCase());
	assert.equal(w.projects.current.project.commandLine, '-x');
	assert.deepEqual(w.errors, []);
	await w.projects.close();
});

test('projekt: eine Änderung während des Wechsels zu einem anderen Projekt landet nicht in diesem', async (t) => {
	const w = await world(t);
	const other = path.join(w.root, 'anderes', 'Anderes.bltzprj');
	fs.mkdirSync(path.dirname(other));
	fs.writeFileSync(other, JSON.stringify({ name: 'Anderes', main: 'anderes.bb' }));
	fs.writeFileSync(path.join(path.dirname(other), 'anderes.bb'), 'End\r\n');

	await w.projects.open(w.file);
	const release = w.hold();
	const pending = w.projects.update((p) => ({ ...p, commandLine: '-x' }));
	assert.equal(await w.projects.open(other), true);
	release();
	await pending;

	assert.equal(w.projects.current.project.name, 'Anderes');
	assert.equal(w.projects.current.project.commandLine, '');
	assert.equal(JSON.parse(fs.readFileSync(w.file, 'utf8')).commandLine, '-x');
	assert.equal(JSON.parse(fs.readFileSync(other, 'utf8')).commandLine, undefined);
	await w.projects.close();
});
