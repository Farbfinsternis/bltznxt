// Upload zu Steam (STEAM.md, ST6): Prüfung, SteamPipe-Skript und Start von
// steamcmd. Der Dienst gegen echte Ordner mit einem Ersatz für steamcmd, das
// Skript gegen Valves Beispiel aus dem SDK (nur mit STEAMWORKS_SDK), die
// Erweiterung gegen eine Plattform-Attrappe. Es geht kein Fenster auf.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

import { createApp } from '../../src/app.js';
import { createProject, steamUpload, withProjectField } from '../../src/core/project.js';
import files from '../../src/extensions/files/index.js';
import buildRun from '../../src/extensions/build-run/index.js';
import projects from '../../src/extensions/projects/index.js';
import gameFolder from '../../src/extensions/game-folder/index.js';
import steamUploadExtension from '../../src/extensions/steam-upload/index.js';

const require = createRequire(import.meta.url);
const service = require('../../electron/services/steam-upload.js');
const gameFolderService = require('../../electron/services/game-folder.js');
const filesService = require('../../electron/services/files.js');
const WIN = process.platform === 'win32';
const SYSTEM = WIN ? 'windows' : 'linux';
const OTHER = WIN ? 'linux' : 'windows';
const EXE = WIN ? 'Spiel.exe' : 'Spiel';
const LIB = WIN ? { plugin: 'bltzsteam.dll', api: 'steam_api64.dll' } : { plugin: 'bltzsteam.so', api: 'libsteam_api.so' };

function tempDir(t, name) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), name));
	t.after(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }));
	return dir;
}

function write(file, text = 'x') {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	fs.writeFileSync(file, text);
	return file;
}

/** Ein SDK mit allem, woran BLTZNXT es erkennt, und einem steamcmd, das nichts kann. */
function fakeSdk(t) {
	const dir = tempDir(t, 'steam works & ');
	write(path.join(dir, 'sdk', 'public', 'steam', 'steam_api_flat.h'));
	write(path.join(dir, 'sdk', 'tools', 'ContentBuilder', WIN ? 'builder' : 'builder_linux', WIN ? 'steamcmd.exe' : 'steamcmd.sh'));
	return dir;
}

/** Ein Spielordner, wie ihn "Spielordner erstellen" hinterlässt: Markierung daneben. */
async function gameDir(target, names) {
	for (const n of names) write(path.join(target, ...n.split('/')));
	const list = await gameFolderService.listTree(target);
	fs.writeFileSync(target + gameFolderService.MARKER, JSON.stringify({ format: 1, files: list }));
}

/** Ein Projekt mit Steam-Abschnitt; `steam` ändert die Felder. */
function setup(t, { steam = {}, source = 'Graphics 640,480\nSteamInit()\n', icon = 'spiel.ico', version = '1.0' } = {}) {
	const root = path.join(tempDir(t, 'bltz upload & % '), 'Projekt');
	const file = write(path.join(root, 'Spiel.bltzprj'), '{}');
	write(path.join(root, 'spiel.bb'), source);
	let p = { ...createProject({ name: 'Spiel', main: 'spiel.bb' }), icon, version: { version, product: '', company: '', copyright: '' } };
	const fields = { appId: '1234560', 'depots.windows': '1234561', 'depots.linux': '1234562', description: '', branch: '', ...steam };
	for (const [k, v] of Object.entries(fields)) p = withProjectField(p, `steam.${k}`, v);
	const req = steamUpload(p, file, { windows: WIN });
	const target = (system) => req.depots.find((d) => d.system === system).target;
	return { root, file, req, target };
}

const codes = (res, level) => res.lines.filter((l) => !level || l.level === level).map((l) => l.code);

// ------------------------------------------------------------------ Projekt

test('upload: steamUpload() nennt beide Depots mit ihren Spielordnern nebeneinander', () => {
	let p = createProject({ name: 'Mein Spiel', main: 'src/spiel.bb' });
	p = withProjectField(withProjectField(p, 'steam.appId', '99'), 'steam.depots.linux', '101');
	p = withProjectField(p, 'game.dir', 'fertig');
	const req = steamUpload(p, '/home/a/proj/Mein Spiel.bltzprj', { windows: false });
	assert.equal(req.appId, '99');
	assert.equal(req.system, 'linux');
	assert.equal(req.main, '/home/a/proj/src/spiel.bb');
	assert.equal(req.dir, '/home/a/proj/fertig/steampipe');
	assert.deepEqual(req.depots, [
		{ system: 'windows', depot: '', target: '/home/a/proj/fertig/Mein Spiel-windows', exe: 'Mein Spiel.exe' },
		{ system: 'linux', depot: '101', target: '/home/a/proj/fertig/Mein Spiel-linux', exe: 'Mein Spiel' }
	]);
});

test('upload: App-IDs im Quelltext samt Include, ohne Kommentare, Texte und SteamInit(0)', async (t) => {
	const dir = tempDir(t, 'bltz-src-');
	write(path.join(dir, 'spiel.bb'), [
		'Include "lib/steam.bb"',
		'; SteamInit(111) nur ein Kommentar',
		'Print "SteamInit(222)" : SteamInit 0',
		'If SteamRestart(333) Then End ; SteamInit(444)',
		'Include "lib/steam.bb" ; doppelt zählt nicht'
	].join('\r\n'));
	write(path.join(dir, 'lib', 'steam.bb'), 'Include "nah.bb"\nok = steaminit( 555 )\n');
	write(path.join(dir, 'lib', 'nah.bb'), 'SteamInit 666\n');
	const found = await service.sourceAppIds(path.join(dir, 'spiel.bb'));
	assert.deepEqual(found.map((f) => [path.basename(f.file), f.line, f.command, f.appId]), [
		['nah.bb', 1, 'SteamInit', '666'],
		['steam.bb', 2, 'steaminit', '555'],
		['spiel.bb', 4, 'SteamRestart', '333']
	]);
});

// ------------------------------------------------------------------ Prüfung

test('upload: ohne App-ID, mit 480 oder ohne Depot geht nichts', async (t) => {
	const sdk = fakeSdk(t);
	let res = await service.check(setup(t, { steam: { appId: '', 'depots.windows': '', 'depots.linux': '' } }).req, { sdk });
	assert.equal(res.ok, false);
	assert.deepEqual(codes(res, 'error'), ['appId.missing', 'depots.none']);

	res = await service.check(setup(t, { steam: { appId: '480' } }).req, { sdk });
	assert.deepEqual(codes(res, 'error'), ['appId.test', 'folder.missing']);
	assert.equal(res.lines.find((l) => l.code === 'folder.missing' && l.level === 'error').params.system, SYSTEM);
	// Der Ordner des anderen Systems fehlt nur: dann geht er eben nicht mit
	assert.equal(res.lines.filter((l) => l.code === 'folder.missing' && l.level === 'info').length, 1);
});

test('upload: eine andere App-ID im Programm blockiert, dieselbe nicht', async (t) => {
	const sdk = fakeSdk(t);
	let w = setup(t, { source: 'SteamInit(480)\nSteamInit 7\n' });
	await gameDir(w.target(SYSTEM), [EXE, 'licenses/SDL3.txt']);
	let res = await service.check(w.req, { sdk });
	assert.deepEqual(codes(res, 'error'), ['source.test', 'source.mismatch']);
	assert.deepEqual(res.lines[1].params, { file: 'spiel.bb', line: 1, command: 'SteamInit', number: '480', appId: '1234560' });

	w = setup(t, { source: 'If SteamRestart(1234560) Then End\nSteamInit(1234560)\n' });
	await gameDir(w.target(SYSTEM), [EXE, 'licenses/SDL3.txt']);
	res = await service.check(w.req, { sdk });
	assert.equal(res.ok, true, JSON.stringify(res.lines));
	assert.ok(codes(res, 'ok').includes('source.ok'));
});

test('upload: der Spielordner, jede Zeile mit Grund', async (t) => {
	const sdk = fakeSdk(t);
	const w = setup(t, { icon: '', version: '', steam: { branch: 'beta' } });
	await gameDir(w.target(SYSTEM), [EXE, LIB.plugin, LIB.api, 'gfx/held.png', 'licenses/SDL3.txt']);
	let res = await service.check(w.req, { sdk });
	assert.equal(res.ok, true);
	// Die Depots in fester Reihenfolge: erst Windows, dann Linux
	const mine = ['folder.ok', 'steamApi.ok'];
	assert.deepEqual(codes(res), [
		'appId.ok', 'source.none', ...(WIN ? [...mine, 'folder.missing'] : ['folder.missing', ...mine]), 'icon.missing', 'version.missing', 'branch.live', 'steamcmd.ok'
	]);
	assert.deepEqual(codes(res, 'warn'), ['icon.missing', 'version.missing']);
	assert.equal(res.lines.find((l) => l.code === 'folder.ok').params.count, 5);
	assert.deepEqual(res.depots, [{ system: SYSTEM, depot: w.req.depots.find((d) => d.system === SYSTEM).depot, target: w.target(SYSTEM) }]);

	// Danach hineingekommen: Spielstand, steam_appid.txt; weg: steam_api und Lizenzen
	write(path.join(w.target(SYSTEM), 'save.dat'));
	write(path.join(w.target(SYSTEM), 'steam_appid.txt'), '480');
	fs.rmSync(path.join(w.target(SYSTEM), LIB.api));
	fs.rmSync(path.join(w.target(SYSTEM), 'licenses'), { recursive: true });
	write(path.join(w.target(SYSTEM), 'gfx', 'held.png'), 'anders');
	res = await service.check(w.req, { sdk });
	assert.deepEqual(codes(res, 'error'), ['folder.added', 'appIdFile', 'steamApi.missing']);
	assert.deepEqual(codes(res, 'warn'), ['folder.changed', 'licenses.missing', 'icon.missing', 'version.missing']);
	assert.equal(res.lines.find((l) => l.code === 'folder.added').params.list, 'save.dat\nsteam_appid.txt');
});

test('upload: der Ordner des anderen Systems geht mit, ein fremder nie; ohne steamcmd keine Freigabe', async (t) => {
	const w = setup(t, { steam: { [`depots.${OTHER}`]: '' } });
	await gameDir(w.target(SYSTEM), [EXE, 'licenses/a.txt']);
	write(path.join(w.target(OTHER), 'Spiel'));
	let res = await service.check(w.req, { sdk: fakeSdk(t) });
	assert.ok(codes(res, 'info').includes('depot.none'), 'Ordner ohne Depot');
	assert.equal(res.depots.length, 1);

	const both = setup(t);
	await gameDir(both.target(SYSTEM), [EXE, 'licenses/a.txt']);
	write(path.join(both.target(OTHER), 'fremd.txt'));
	res = await service.check(both.req, { sdk: fakeSdk(t) });
	assert.ok(codes(res, 'error').includes('folder.foreign'));
	fs.rmSync(both.target(OTHER), { recursive: true });
	await gameDir(both.target(OTHER), [WIN ? 'Spiel' : 'Spiel.exe', 'licenses/a.txt']);
	res = await service.check(both.req, { sdk: tempDir(t, 'kein-sdk-') });
	assert.deepEqual(res.depots.map((d) => d.system).sort(), ['linux', 'windows']);
	assert.deepEqual(codes(res, 'error'), ['steamcmd.missing']);
	assert.equal(res.steamcmd, null);
	assert.equal(service.locate(tempDir(t, 'kein-sdk-')), null);
});

// ------------------------------------------------------------------ Skript

/** Ein kleiner Leser für Valves KeyValues: Schlüssel klein, Kommentare weg. */
function parseVdf(text) {
	const tokens = [...text.replace(/\/\/[^\n]*/g, '').matchAll(/"([^"]*)"|([{}])/g)].map((m) => (m[2] ? m[2] : { s: m[1] }));
	let i = 0;
	function block() {
		const out = [];
		while (i < tokens.length && tokens[i] !== '}') {
			const k = tokens[i++].s.toLowerCase();
			if (tokens[i] === '{') {
				i++;
				out.push([k, block()]);
				i++;
			} else {
				out.push([k, tokens[i++].s]);
			}
		}
		return out;
	}
	return block();
}

/** Die Form eines Skripts: Schlüssel und Verschachtelung, Depot-IDs und Werte weg. */
const shape = (tree) => tree.map(([k, v]) => [/^\d+$/.test(k) ? '<depot>' : k, Array.isArray(v) ? shape(v) : typeof v]);

test('upload: das Skript hat die Form, die steamcmd liest', () => {
	const text = service.appBuildVdf({
		appId: '1234560', desc: 'Erste "Probe"\nzweite Zeile\\', preview: false, branch: 'beta',
		contentRoot: path.join(os.tmpdir(), 'release'), buildOutput: path.join(os.tmpdir(), 'release', 'steampipe', 'output'),
		depots: [{ depot: '1234561', folder: 'Spiel-windows' }, { depot: '1234562', folder: 'Spiel-linux' }]
	});
	const [[root, app]] = parseVdf(text);
	assert.equal(root, 'appbuild');
	const get = (k) => app.find(([key]) => key === k)?.[1];
	assert.equal(get('appid'), '1234560');
	assert.equal(get('desc'), "Erste 'Probe' zweite Zeile");
	assert.equal(get('preview'), '0');
	assert.equal(get('setlive'), 'beta');
	assert.ok(get('contentroot').endsWith(path.sep) && get('buildoutput').endsWith(path.sep));
	assert.deepEqual(get('depots').map(([id, d]) => [id, d[0][1][0][1]]), [['1234561', `Spiel-windows${path.sep}*`], ['1234562', `Spiel-linux${path.sep}*`]]);
	// Ein Probelauf schaltet nichts frei
	const preview = parseVdf(service.appBuildVdf({ appId: '1', desc: '', preview: true, branch: 'beta', contentRoot: os.tmpdir(), buildOutput: os.tmpdir(), depots: [] }));
	assert.equal(preview[0][1].find(([k]) => k === 'preview')[1], '1');
	assert.equal(preview[0][1].some(([k]) => k === 'setlive'), false);
});

const VALVE = process.env.STEAMWORKS_SDK ? path.join(require('../../electron/services/steam.js').findSdk(process.env.STEAMWORKS_SDK) || '', 'tools', 'ContentBuilder', 'scripts') : '';
test('upload: das Skript gleicht Valves Beispiel aus dem SDK', { skip: !VALVE || !fs.existsSync(VALVE) ? 'STEAMWORKS_SDK nicht gesetzt' : false }, () => {
	const simple = parseVdf(fs.readFileSync(path.join(VALVE, 'simple_app_build.vdf'), 'utf8'));
	const full = parseVdf(fs.readFileSync(path.join(VALVE, 'app_build_1000.vdf'), 'utf8'));
	const ours = parseVdf(service.appBuildVdf({
		appId: '1000', desc: 'x', preview: false, branch: 'AlphaTest', contentRoot: os.tmpdir(), buildOutput: os.tmpdir(),
		depots: [{ depot: '1001', folder: 'Spiel-windows' }]
	}));
	// Jeder Schlüssel der App-Ebene steht so in einem der beiden Beispiele
	const known = new Set([...simple[0][1], ...full[0][1]].map(([k]) => k));
	for (const [k] of ours[0][1]) assert.ok(known.has(k), `Schlüssel "${k}" kennt Valves Beispiel nicht`);
	// Die Depots sind genau so aufgebaut wie in simple_app_build.vdf
	const depots = (tree) => shape(tree[0][1].find(([k]) => k === 'depots')[1]);
	assert.deepEqual(depots(ours), depots(simple));
	// Der Probelauf heißt dort genauso
	assert.ok(known.has('preview') && known.has('setlive'));
});

// ------------------------------------------------------------------ Starten

test('upload: start schreibt die Skripte und startet steamcmd nur nach bestandener Prüfung', async (t) => {
	const launched = [];
	service.setLauncher((script, env) => {
		launched.push({ script, env });
		return { ok: true };
	});
	t.after(() => service.setLauncher(null));
	const sdk = fakeSdk(t);

	const bad = setup(t, { steam: { appId: '480' } });
	const refused = await service.start(bad.req, { sdk });
	assert.deepEqual([refused.ok, refused.problem], [false, 'check']);
	assert.equal(fs.existsSync(bad.req.dir), false);

	const w = setup(t, { steam: { branch: 'beta' } });
	await gameDir(w.target(SYSTEM), [EXE, 'licenses/a.txt']);
	let res = await service.start(w.req, { sdk, preview: true, account: 'tester_1' });
	assert.equal(res.ok, true, JSON.stringify(res));
	const ext = WIN ? '.bat' : '.sh';
	assert.equal(res.script, path.join(w.req.dir, `preview${ext}`));
	assert.deepEqual(fs.readdirSync(w.req.dir).sort(), [
		'README.txt', 'app_build_1234560_preview.vdf', 'app_build_1234560_upload.vdf', 'output', `preview${ext}`, `upload${ext}`
	].sort());
	assert.equal(launched[0].script, res.script);
	assert.equal(launched[0].env.BLTZNXT_STEAM_ACCOUNT, 'tester_1');
	const vdf = parseVdf(fs.readFileSync(path.join(w.req.dir, 'app_build_1234560_upload.vdf'), 'utf8'))[0][1];
	assert.equal(vdf.find(([k]) => k === 'contentroot')[1], path.dirname(w.target(SYSTEM)) + path.sep);
	assert.equal(vdf.find(([k]) => k === 'setlive')[1], 'beta');
	assert.match(fs.readFileSync(path.join(w.req.dir, `upload${ext}`), 'utf8'), /app_build_1234560_upload\.vdf/);

	// Ein Kontoname, der keiner ist, geht nicht an das Skript: dann fragt es selbst
	process.env.BLTZNXT_STEAM_ACCOUNT = 'alt';
	t.after(() => delete process.env.BLTZNXT_STEAM_ACCOUNT);
	res = await service.start(w.req, { sdk, preview: false, account: 'a b & c' });
	assert.equal(res.script, path.join(w.req.dir, `upload${ext}`));
	assert.equal('BLTZNXT_STEAM_ACCOUNT' in launched[1].env, false);

	// Die Spielordner gehören nicht zu den Medien, das Skript auch nicht
	const media = await gameFolderService.api.plan({ target: w.target(SYSTEM), root: w.root, files: ['.'], exe: EXE });
	assert.ok(media.files.every((f) => !/steampipe|Spiel-/.test(f.path)), JSON.stringify(media.files));
});

test('upload: das Startskript übergibt steamcmd Konto und Skript, auch mit Leerzeichen, & und % im Pfad', (t) => {
	const dir = path.join(tempDir(t, 'bltz pipe & 100% '), 'steampipe');
	const log = path.join(dir, 'args.txt');
	const fake = WIN
		? write(path.join(dir, 'fake steamcmd & 5%.cmd'), '@echo off\r\necho %*> "%~dp0args.txt"\r\nexit /b 3\r\n')
		: write(path.join(dir, "fake steam'cmd.sh"), `#!/bin/sh\nprintf '%s|' "$@" > '${log}'\nexit 3\n`);
	if (!WIN) fs.chmodSync(fake, 0o755);
	const script = write(path.join(dir, WIN ? 'preview.bat' : 'preview.sh'), (WIN ? service.batScript : service.shScript)({ steamcmd: fake, vdf: 'app_build_7_preview.vdf', preview: true, appId: '7' }));
	if (!WIN) fs.chmodSync(script, 0o755);
	const env = { ...process.env, BLTZNXT_STEAM_ACCOUNT: 'tester', BLTZNXT_NO_PAUSE: '1' };
	const run = WIN
		? spawnSync(process.env.ComSpec || 'cmd.exe', ['/d', '/c', '.\\preview.bat'], { cwd: dir, env, encoding: 'utf8', windowsHide: true })
		: spawnSync('bash', ['./preview.sh'], { cwd: dir, env, encoding: 'utf8' });
	assert.equal(run.status, 3, run.stdout + run.stderr);
	// Unter Windows kehrt ein Skript, das ein .cmd aufruft, nicht zurück; das echte steamcmd ist eine .exe
	if (!WIN) assert.match(run.stdout, /exit code 3/);
	const args = fs.readFileSync(log, 'utf8').trim();
	const vdf = path.join(dir, 'app_build_7_preview.vdf');
	if (WIN) assert.equal(args, `+login tester +run_app_build "${vdf}" +quit`);
	else assert.equal(args, `+login|tester|+run_app_build|${vdf}|+quit|`);
});

// ------------------------------------------------------------------ Erweiterung

/** Die IDE mit echten Diensten; der "Compiler" legt ein Programm hin. steamcmd startet nie. */
async function world(t, { steam = { appId: '1234560', depots: { windows: '1234561', linux: '1234562' } }, sdk = fakeSdk(t) } = {}) {
	const root = path.join(tempDir(t, 'bltz welt & '), 'Projekt');
	const file = write(path.join(root, 'Spiel.bltzprj'), JSON.stringify({ name: 'Spiel', main: 'spiel.bb', icon: 'a.ico', version: { version: '1' }, steam, game: { files: ['gfx'] } }));
	write(path.join(root, 'spiel.bb'), 'SteamInit()\n');
	write(path.join(root, 'gfx', 'held.png'));
	const install = tempDir(t, 'bltz-install-');
	write(path.join(install, 'sdk', 'licenses', 'common', 'SDL3.txt'));
	write(path.join(install, 'sdk', 'licenses', SYSTEM, 'README.txt'));
	const compiler = write(path.join(install, 'bin', WIN ? 'blitzcc.exe' : 'blitzcc'));
	const handlers = new Map();
	const w = { root, file, starts: [], shown: [], answers: [], launched: [], folders: [], pages: 0 };
	service.setLauncher((script) => {
		w.launched.push(script);
		return { ok: true };
	});
	t.after(() => service.setLauncher(null));
	const platform = {
		hasBackend: true,
		store: { async read() { return null; }, async write() {}, async remove() {} },
		on(name, fn) { handlers.set(name, fn); return () => handlers.delete(name); },
		async invoke(svc, method, ...args) {
			if (svc === 'files') return filesService.api[method](...args);
			if (svc === 'gameFolder') return gameFolderService.api[method](...args);
			if (svc === 'steamUpload') return service.api[method](...args);
			if (svc === 'host') return method === 'info' ? { platform: process.platform } : [];
			if (`${svc}.${method}` === 'dialog.folder') return w.folders.shift() ?? null;
			if (`${svc}.${method}` === 'shell.openPage') return void w.pages++;
			if (`${svc}.${method}` === 'build.start') {
				w.starts.push(args[0]);
				write(args[0].output, 'Programm');
				setTimeout(() => handlers.get('build:event')({ token: args[0].token, type: 'exit', code: 0 }), 1);
				return { started: true };
			}
			return undefined;
		}
	};
	const stubs = [
		{
			id: 'toolchain',
			contributes: { settings: { 'toolchain.compilerPath': { type: 'string', default: compiler } } },
			activate(ctx) {
				ctx.context.set('toolchain.available', true);
				ctx.services.provide('toolchain', { info: { available: true, switches: [] }, async plugins() { return []; } });
			}
		},
		{ id: 'steam', contributes: { settings: { 'steam.sdkPath': { type: 'string', default: sdk } } }, activate() {} },
		{ id: 'editor', activate: (ctx) => ctx.services.provide('editor', { setDiagnostics() {}, clearDiagnostics() {}, reveal() {} }) }
	];
	const app = createApp({ platform, extensions: [...stubs, files, buildRun, projects, gameFolder, steamUploadExtension] });
	app.services.provide('dialogs', { async message(m) { w.shown.push(m); return w.answers.shift() ?? m.cancelId ?? 'ok'; } });
	app.services.provide('panel', { show() {} });
	await app.start();
	await app.services.get('projects').open(file);
	w.app = app;
	w.upload = () => app.services.get('steamUpload').upload();
	return w;
}

test('upload: Spielordner neu bauen, prüfen, Probelauf starten', async (t) => {
	const w = await world(t);
	w.answers.push('create', 'preview');
	assert.equal(await w.upload(), 'preview');
	assert.equal(w.starts.length, 1);
	assert.equal(w.starts[0].debug, false);
	assert.deepEqual(w.shown.map((d) => d.title), ['Create game folder', 'Upload to Steam', 'Upload to Steam']);
	const check = w.shown[1];
	assert.match(check.text, /^✓ App ID 1234560$/m);
	assert.match(check.text, new RegExp(`^✓ ${WIN ? 'Windows' : 'Linux'}: game folder from .+, \\d+ files \\(.+\\), built without debugger$`, 'm'));
	assert.match(check.text, /^• Linux|^• Windows/m);
	assert.match(check.text, /Start with a trial run/);
	assert.deepEqual(check.buttons.map((b) => b.id), ['preview', 'upload', 'settings', 'cancel']);
	assert.equal(path.basename(w.launched[0]), WIN ? 'preview.bat' : 'preview.sh');
	assert.match(w.shown[2].text, /runs in its own window/);
	assert.match(check.text, /^Uploading is experimental/);
	assert.deepEqual(w.shown[2].buttons.map((b) => b.id), ['report', 'cancel']);
	assert.equal(w.app.context.get('steamUpload.busy'), false);
	assert.match(w.app.services.get('build').lines.at(-1).text, /^steamcmd started in its own window/);

	// Experimentell: aus dem Fenster nach dem Start geht es zur Rückmeldung auf GitHub
	w.answers.push('create', 'upload', 'report');
	assert.equal(await w.upload(), 'upload');
	assert.equal(w.pages, 1);
	assert.equal(path.basename(w.launched[1]), WIN ? 'upload.bat' : 'upload.sh');
});

test('upload: fehlt die App-ID, wird nichts gebaut; der Weg führt in die Projekteinstellungen', async (t) => {
	const w = await world(t, { steam: { appId: '480', depots: { windows: '1', linux: '2' } } });
	w.answers.push('settings');
	assert.equal(await w.upload(), null);
	assert.equal(w.starts.length, 0);
	assert.equal(w.shown.length, 1);
	assert.match(w.shown[0].text, /^✗ App ID 480 is Valve's test app/m);
	assert.match(w.shown[0].text, /until the points marked ✗ are fixed/);
	assert.deepEqual(w.shown[0].buttons.map((b) => b.id), ['settings', 'cancel']);
	assert.equal(w.app.documents.list().some((d) => d.kind === 'page'), true);
	assert.equal(w.launched.length, 0);
});

test('upload: ohne steamcmd erst den Ordner des SDK wählen', async (t) => {
	const sdk = fakeSdk(t);
	const w = await world(t, { sdk: '' });
	w.folders.push(tempDir(t, 'kein-sdk-'), sdk);
	w.answers.push('page', 'choose', 'cancel', 'choose', 'create', 'cancel');
	assert.equal(await w.upload(), null);
	assert.equal(w.pages, 1);
	assert.match(w.shown[2].text, /not the folder of the Steamworks SDK/);
	assert.equal(w.app.settings.get('steam.sdkPath'), path.join(sdk, 'sdk'));
	assert.equal(w.starts.length, 1); // gebaut, dann abgebrochen
	assert.equal(w.launched.length, 0);
});
