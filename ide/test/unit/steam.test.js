// Steam einrichten (STEAM.md, ST3): der Dienst im Main-Prozess gegen einen
// nachgebauten BLTZNXT-Ordner, die Erweiterung gegen eine Plattform-Attrappe
// und ihr Zusammenspiel mit "build-run". Kein SDK, kein Steam nötig.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import { createApp } from '../../src/app.js';
import files from '../../src/extensions/files/index.js';
import buildRun from '../../src/extensions/build-run/index.js';
import steam from '../../src/extensions/steam/index.js';

const service = createRequire(import.meta.url)('../../electron/services/steam.js');
const REPO = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const WIN = process.platform === 'win32';

// ------------------------------------------------------------------ Dienst

function tempDir(t, name) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), name));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
	return dir;
}

function write(file, text = '') {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, text);
	return file;
}

/** Ein BLTZNXT-Ordner, dessen Skript nur zeigt, was es bekommt. Leerzeichen und & im Pfad. */
function fakeInstall(t, { exit = 0 } = {}) {
	const root = path.join(tempDir(t, 'bltz steam & '), 'BLTZNXT');
	const compiler = write(path.join(root, 'bin', WIN ? 'blitzcc.exe' : 'blitzcc'));
	write(path.join(root, 'sdk', 'steam', 'bltzsteam.cpp'), 'CMD("SteamInit", x)\nBLTZ_PLUGIN_ABI,\n "bltzsteam",\n "9.9.9",');
	if (WIN) write(path.join(root, 'sdk', 'steam', 'build.bat'), `@echo off\r\necho root="%BLTZNXT%"\r\necho sdk="%STEAMWORKS_SDK%" 1>&2\r\nexit /b ${exit}\r\n`);
	else write(path.join(root, 'sdk', 'steam', 'build.sh'), `echo "root=\\"$BLTZNXT\\""\necho "sdk=\\"$STEAMWORKS_SDK\\"" >&2\nexit ${exit}\n`);
	return { root, compiler };
}

function fakeSdk(t, sub = '') {
	const dir = tempDir(t, 'steam works & ');
	write(path.join(dir, sub, 'public', 'steam', 'steam_api_flat.h'));
	return dir;
}

test('steam-Dienst: Version und Befehle stehen im echten Quelltext des Plugins', () => {
	const src = service.parseSource(fs.readFileSync(path.join(REPO, 'sdk', 'steam', 'bltzsteam.cpp'), 'utf8'));
	assert.match(src.version, /^\d+\.\d+\.\d+$/);
	for (const name of ['SteamInit', 'SteamGetScores', 'SteamNextEvent']) assert.ok(src.commands.includes(name), name);
	assert.ok(src.commands.length > 60 && src.commands.every((c) => c.startsWith('Steam')));
});

test('steam-Dienst: der SDK-Ordner selbst oder der, in dem "sdk" liegt', (t) => {
	const plain = fakeSdk(t);
	const zip = fakeSdk(t, 'sdk');
	assert.equal(service.findSdk(plain), plain);
	assert.equal(service.findSdk(zip), path.join(zip, 'sdk'));
	assert.equal(service.findSdk(tempDir(t, 'leer-')), null);
	assert.equal(service.findSdk(''), null);
	assert.equal(service.findSdk(undefined), null);
});

test('steam-Dienst: das Skript bekommt beide Pfade unverändert, auch mit Leerzeichen und &', async (t) => {
	const { root, compiler } = fakeInstall(t);
	const sdk = fakeSdk(t, 'sdk');
	const res = await service.setup({ compilerPath: compiler, sdk });
	assert.equal(res.ok, true, res.output);
	assert.equal(res.sdk, path.join(sdk, 'sdk'));
	assert.ok(res.output.includes(`root="${root}"`), res.output);
	assert.ok(res.output.includes(`sdk="${path.join(sdk, 'sdk')}"`), res.output);
});

test('steam-Dienst: was nicht geht, kommt als Ergebnis zurück', async (t) => {
	const bad = fakeInstall(t, { exit: 1 });
	const sdk = fakeSdk(t);
	const failed = await service.setup({ compilerPath: bad.compiler, sdk });
	assert.deepEqual([failed.ok, failed.problem], [false, 'failed']);
	assert.ok(failed.output.includes('sdk='));
	assert.equal((await service.setup({ compilerPath: bad.compiler, sdk: tempDir(t, 'leer-') })).problem, 'no-sdk');

	// ein BLTZNXT ohne sdk/steam (älteres Paket)
	fs.rmSync(path.join(bad.root, 'sdk'), { recursive: true });
	assert.equal((await service.setup({ compilerPath: bad.compiler, sdk })).problem, 'no-source');
	assert.equal((await service.info({ compilerPath: bad.compiler })).available, false);

	// zwei zugleich
	const good = fakeInstall(t);
	const both = await Promise.all([service.setup({ compilerPath: good.compiler, sdk }), service.setup({ compilerPath: good.compiler, sdk })]);
	assert.deepEqual(both.map((r) => r.problem), [undefined, 'busy']);
});

// ------------------------------------------------------------------ Erweiterung

const NOT_SET_UP = { available: true, version: '0.5.0', commands: ['SteamInit', 'SteamGetScores'], installed: null, sdk: null };

async function world({ info = NOT_SET_UP, setup = { ok: true, sdk: 'C:\\sdk', output: 'OK' }, folders = [] } = {}) {
	const calls = [];
	const handlers = new Map();
	const w = { calls, info, setup, refreshed: 0, shown: [], answers: [], status: {} };
	const platform = {
		hasBackend: true,
		store: { async read() { return null; }, async write() {}, async remove() {} },
		on(name, fn) { handlers.set(name, fn); return () => handlers.delete(name); },
		async invoke(svc, method, ...args) {
			calls.push([`${svc}.${method}`, ...args]);
			switch (`${svc}.${method}`) {
				case 'steam.info': return w.info;
				case 'steam.setup': return w.setup;
				case 'dialog.folder': return folders.shift() ?? null;
				case 'shell.openPage': return undefined;
				case 'files.resolve': return args[0];
				case 'files.read': return { path: args[0], bytes: Uint8Array.from(Buffer.from('SteamInit')) };
				case 'build.start': return { started: true };
				case 'host.info': case 'host.launchFiles': return [];
				default: return svc === 'host' ? [] : undefined;
			}
		}
	};
	const stubs = [
		{
			id: 'toolchain',
			contributes: { settings: { 'toolchain.compilerPath': { type: 'string', default: '' } } },
			activate(ctx) {
				ctx.context.set('toolchain.available', true);
				ctx.services.provide('toolchain', { info: { available: true }, async refresh() { w.refreshed++; } });
			}
		},
		{ id: 'editor', activate: (ctx) => ctx.services.provide('editor', { setDiagnostics: (id, owner, list) => (w.marked = list), clearDiagnostics() {}, reveal() {} }) }
	];
	const app = createApp({ platform, extensions: [...stubs, files, buildRun, steam] });
	app.services.provide('dialogs', { async message(m) { w.shown.push(m); return w.answers.shift() ?? m.cancelId ?? 'ok'; } });
	app.services.provide('statusbar', { setText: (id, text) => (w.status[id] = text), clear: (id) => delete w.status[id] });
	app.services.provide('panel', { show() {} });
	await app.start();
	w.app = app;
	w.steam = app.services.get('steam');
	w.build = app.services.get('build');
	w.of = (name) => calls.filter((c) => c[0] === name);
	w.event = (ev) => handlers.get('build:event')({ token: w.of('build.start').at(-1)[1].token, ...ev });
	return w;
}

const settle = () => new Promise((r) => setTimeout(r, 10));

test('steam: einrichten - Download-Seite, Ordner wählen, bauen, Befehlsliste neu', async () => {
	const w = await world({ folders: ['C:\\sdk'] });
	w.answers.push('page', 'choose');
	assert.equal(await w.steam.setup(), true);
	assert.deepEqual(w.of('shell.openPage').map((c) => c[1]), ['steamworksSdk']);
	assert.deepEqual(w.of('steam.setup').map((c) => c[1].sdk), ['C:\\sdk']);
	assert.equal(w.app.settings.get('steam.sdkPath'), 'C:\\sdk');
	assert.equal(w.refreshed, 1);
	// zweimal derselbe Dialog (nach der Download-Seite geht es weiter), dann die Erfolgsmeldung
	assert.equal(w.shown.length, 3);
	assert.ok(w.shown[2].text.includes('0.5.0'));
	assert.equal(w.app.context.get('steam.building'), false);
	assert.deepEqual(w.status, {});
});

test('steam: mit bekanntem SDK genügt ein Knopf, ohne gibt es ihn nicht', async () => {
	const w = await world({ info: { ...NOT_SET_UP, installed: { version: '0.5.0', local: false }, sdk: 'D:\\steamworks' } });
	w.answers.push('build');
	assert.equal(await w.steam.setup(), true);
	assert.ok(w.shown[0].text.includes('0.5.0 is set up'));
	assert.ok(w.shown[0].text.includes('D:\\steamworks'));
	assert.equal(w.shown[0].buttons.find((b) => b.default).id, 'build');
	assert.equal(w.of('steam.setup')[0][1].sdk, 'D:\\steamworks');

	const fresh = await world();
	assert.equal(await fresh.steam.setup(), false); // Abbruch
	assert.deepEqual(fresh.shown[0].buttons.map((b) => b.id), ['choose', 'page', 'cancel']);
	assert.equal(fresh.of('steam.setup').length, 0);
});

test('steam: falscher Ordner und Fehler beim Bauen werden gemeldet, nichts wird gemerkt', async () => {
	const w = await world({ folders: ['C:\\x', 'C:\\x'], setup: { ok: false, problem: 'no-sdk', sdk: null, output: '' } });
	w.answers.push('choose');
	assert.equal(await w.steam.setup(), false);
	assert.ok(w.shown.at(-1).text.includes('C:\\x'));

	w.setup = { ok: false, problem: 'failed', sdk: 'C:\\x', output: Array.from({ length: 40 }, (_, i) => `Zeile ${i}`).join('\n') };
	w.answers.push('choose');
	assert.equal(await w.steam.setup(), false);
	assert.ok(w.shown.at(-1).text.includes('Zeile 39'));
	assert.ok(!w.shown.at(-1).text.includes('Zeile 5\n'));
	assert.equal(w.app.settings.get('steam.sdkPath'), '');
	assert.equal(w.refreshed, 0);
});

test('steam: der Hinweis gilt nur Befehlen des Plugins, die fehlen', async () => {
	const w = await world();
	const unknown = (name) => w.steam.missing(`unknown function or command '${name}'`, 'C:\\p\\a.bb');
	assert.ok((await unknown('steaminit')).startsWith('SteamInit is a command')); // Schreibweise egal
	assert.equal(await unknown('SteamInti'), null); // Tippfehler
	assert.equal(await unknown('SteamEngineUpdate'), null); // eigene Funktion
	assert.equal(await unknown('Foo'), null);
	assert.equal(await w.steam.missing('Expected expression', 'C:\\p\\a.bb'), null);

	w.info = { ...NOT_SET_UP, installed: { version: '0.3.0', local: false } };
	assert.ok((await unknown('SteamGetScores')).includes('0.3.0'));
	// ein altes Plugin neben dem Programm: das neu gebaute käme nicht zum Zug
	w.info = { ...NOT_SET_UP, installed: { version: '0.3.0', local: true } };
	assert.equal(await unknown('SteamGetScores'), null);
	w.info = { ...NOT_SET_UP, installed: { version: '0.5.0', local: false } };
	assert.equal(await unknown('SteamGetScores'), null);
});

// ------------------------------------------------------------------ mit build-run

const ERROR = { type: 'error', message: "unknown function or command 'SteamInit'", file: 'C:\\p\\a.bb', line: 1, column: 1, endLine: 1, endColumn: 1 };

test('build-run + steam: Befehl fehlt - einrichten und neu bauen, ohne zweiten Dialog', async () => {
	const w = await world({ folders: ['C:\\sdk'] });
	await w.app.services.get('files').openPath('C:\\p\\a.bb');
	w.answers.push('choose');
	await w.build.run();
	w.event(ERROR);
	w.event({ type: 'exit', code: 1 });
	await settle();
	assert.equal(w.marked.length, 1); // die Stelle im Programm ist trotzdem markiert
	assert.equal(w.shown.length, 1); // weder Fehlerdialog noch Erfolgsmeldung
	assert.ok(w.shown[0].text.startsWith('SteamInit is a command of the Steam plugin'));
	assert.equal(w.of('build.start').length, 2);
	assert.equal(w.of('build.start')[1][1].file, 'C:\\p\\a.bb');
});

test('build-run + steam: abgelehnt heißt nicht neu gebaut; ohne Fehlerdialoge steht der Hinweis nur in der Ausgabe', async () => {
	const w = await world();
	await w.app.services.get('files').openPath('C:\\p\\a.bb');
	await w.build.run();
	w.event(ERROR);
	w.event({ type: 'exit', code: 1 });
	await settle();
	assert.equal(w.shown.length, 1);
	assert.equal(w.of('build.start').length, 1);

	w.app.settings.set('build.errorDialog', false);
	await w.build.run();
	w.event(ERROR);
	w.event({ type: 'exit', code: 1 });
	await settle();
	assert.equal(w.shown.length, 1);
	assert.ok(w.build.lines.some((l) => l.text.startsWith('SteamInit is a command of the Steam plugin')));
});

test('build-run + steam: ein Tippfehler bleibt ein gewöhnlicher Fehler', async () => {
	const w = await world();
	await w.app.services.get('files').openPath('C:\\p\\a.bb');
	await w.build.run();
	w.event({ ...ERROR, message: "unknown function or command 'SteamInti'" });
	w.event({ type: 'exit', code: 1 });
	await settle();
	assert.deepEqual(w.shown.map((d) => d.title), ['Compilation error']);
});
