// Spielordner (STEAM.md, ST5): der Dienst im Main-Prozess an echten Ordnern in
// %TEMP%, die Erweiterung gegen diesen Dienst mit einem nachgemachten Compiler.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

import { createApp } from '../../src/app.js';
import files from '../../src/extensions/files/index.js';
import buildRun from '../../src/extensions/build-run/index.js';
import projects from '../../src/extensions/projects/index.js';
import gameFolder from '../../src/extensions/game-folder/index.js';

const require = createRequire(import.meta.url);
const service = require('../../electron/services/game-folder.js');
const filesService = require('../../electron/services/files.js');
const { plan, begin, finish, abort } = service.api;
const WIN = process.platform === 'win32';
const EXE = WIN ? 'Spiel.exe' : 'Spiel';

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

const tree = (dir, prefix = '') =>
	fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? [`${prefix}${e.name}/`, ...tree(path.join(dir, e.name), `${prefix}${e.name}/`)] : [prefix + e.name])).sort();

/** Ein Projektordner, wie er unordentlicher kaum sein kann. */
function project(t) {
	const root = path.join(tempDir(t, 'bltz spiel & '), 'Projekt');
	for (const f of [
		'spiel.bb', 'spiel.bb_bak1', 'Spiel.bltzprj', 'spiel.cpp', 'steam_appid.txt', 'liesmich.txt', EXE, 'SDL3.dll',
		'gfx/held.png', 'gfx/Held2.PNG', 'gfx/roh/held.psd', 'gfx/Thumbs.db', 'gfx/werkzeug.bb',
		'sounds/a.ogg', 'sounds/a.wav', 'sounds/tief/b.ogg', '.git/config', '.gitignore', 'plugins/foo/foo.bltzplug', 'plugins/foo/foo.dll', 'plugins/bild.png'
	]) write(path.join(root, ...f.split('/')));
	fs.mkdirSync(path.join(root, 'saves'));
	return root;
}

/** Ein BLTZNXT-Ordner mit Lizenztexten und einem "Compiler", der nichts kann. */
function install(t, { licenses = true } = {}) {
	const root = tempDir(t, 'bltz-install-');
	if (licenses) {
		write(path.join(root, 'sdk', 'licenses', 'common', 'SDL3.txt'), 'SDL');
		write(path.join(root, 'sdk', 'licenses', WIN ? 'windows' : 'linux', 'README.txt'), 'liesmich');
	}
	return write(path.join(root, 'bin', WIN ? 'blitzcc.exe' : 'blitzcc'));
}

const request = (root, entries, target = path.join(root, 'release', 'Spiel-windows')) => ({ root, target, files: entries, exe: EXE });
const names = async (root, entries) => (await service.collect(root, entries)).files.map((f) => f.path).sort();

async function make(req, compilerPath, opts = {}) {
	const job = await begin(req);
	assert.equal(job.ok, true, job.detail);
	write(path.join(job.dir, req.exe), 'neues Programm');
	write(path.join(job.dir, 'SDL3.dll'), 'neue SDL');
	return finish(job.token, { compilerPath, source: path.join(req.root, 'spiel.bb'), ...opts });
}

// ------------------------------------------------------------------ Muster

test('spielordner: Ordner, Muster und Ausnahmen', async (t) => {
	const root = project(t);
	assert.deepEqual(await names(root, ['gfx']), ['gfx/Held2.PNG', 'gfx/held.png', 'gfx/roh/held.psd']);
	assert.deepEqual(await names(root, ['./GFX/']), ['gfx/Held2.PNG', 'gfx/held.png', 'gfx/roh/held.psd']);
	assert.deepEqual(await names(root, ['gfx', '!gfx/roh']), ['gfx/Held2.PNG', 'gfx/held.png']);
	assert.deepEqual(await names(root, ['gfx\\*.png']), ['gfx/Held2.PNG', 'gfx/held.png']);
	assert.deepEqual(await names(root, ['sounds/*.ogg']), ['sounds/a.ogg']);
	assert.deepEqual(await names(root, ['sounds/**/*.ogg']), ['sounds/a.ogg', 'sounds/tief/b.ogg']);
	assert.deepEqual(await names(root, ['**/*.ogg', '!**/tief']), ['sounds/a.ogg']);
	assert.deepEqual(await names(root, ['sounds/?.wav', 'liesmich.txt']), ['liesmich.txt', 'sounds/a.wav']);
	assert.deepEqual(await names(root, ['*.png']), []); // nur in diesem Ordner, nicht darunter
	assert.deepEqual(await names(root, []), []);
	assert.deepEqual((await service.collect(root, ['gfx', 'gibtsnicht', 'gfx/*.bb', 'saves'])).unmatched, ['gibtsnicht', 'gfx/*.bb']);
});

test('spielordner: Quelltexte, Projektdateien, steam_appid.txt und Plugins bleiben draußen, auch bei "alles"', async (t) => {
	const root = project(t);
	const all = ['SDL3.dll', EXE, 'gfx/Held2.PNG', 'gfx/held.png', 'gfx/roh/held.psd', 'liesmich.txt', 'plugins/bild.png', 'sounds/a.ogg', 'sounds/a.wav', 'sounds/tief/b.ogg'].sort();
	for (const entry of ['*', '**', '.']) assert.deepEqual(await names(root, [entry]), all, entry);
	assert.deepEqual(await names(root, ['spiel.bb', 'steam_appid.txt', '.git/config']), []);
});

test('spielordner: nichts außerhalb des Programmordners', async (t) => {
	const root = project(t);
	for (const bad of ['../x', 'gfx/../../x', '/etc', 'C:\\Windows', 'C:x', '!../x', '!']) await assert.rejects(service.collect(root, [bad]), /liegt nicht/, bad);
	// Das Ziel darf den Programmordner nicht enthalten, sonst würde er ersetzt
	for (const target of [root, path.dirname(root)]) await assert.rejects(begin(request(root, [], target)), /nicht enthalten/);
	await assert.rejects(begin({ ...request(root, []), exe: '../x' }), /Name des Programms/);
	await assert.rejects(begin({ ...request(root, []), target: 'release' }), /vollständige Pfade/);
});

test('spielordner: eine Verknüpfung im Kreis hängt nicht', async (t) => {
	const root = project(t);
	fs.symlinkSync(root, path.join(root, 'gfx', 'kreis'), 'junction');
	assert.deepEqual(await names(root, ['gfx/*.png', 'gfx/**/*.ogg']), ['gfx/Held2.PNG', 'gfx/held.png']);
});

// ------------------------------------------------------------------ erstellen

test('spielordner: Programm, Medien und Lizenzen, die Markierung daneben', async (t) => {
	const root = project(t);
	const req = request(root, ['*', '!gfx/roh', 'saves']);
	const before = await plan(req);
	assert.equal(before.state, 'new');
	assert.ok(!before.files.some((f) => f.path === EXE)); // das alte Programm ersetzt das neue
	assert.equal(fs.existsSync(path.join(root, 'release')), false); // die Vorschau schreibt nichts

	const res = await make(req, install(t));
	assert.equal(res.ok, true, res.detail);
	assert.equal(res.licenses, true);
	assert.deepEqual(tree(req.target), [
		'SDL3.dll', EXE, 'gfx/', 'gfx/Held2.PNG', 'gfx/held.png', 'licenses/', 'licenses/README.txt', 'licenses/SDL3.txt', 'liesmich.txt',
		'plugins/', 'plugins/bild.png', 'saves/', 'sounds/', 'sounds/a.ogg', 'sounds/a.wav', 'sounds/tief/', 'sounds/tief/b.ogg'
	].sort());
	assert.equal(fs.readFileSync(path.join(req.target, EXE), 'utf8'), 'neues Programm');
	assert.equal(fs.readFileSync(path.join(req.target, 'SDL3.dll'), 'utf8'), 'neue SDL');
	assert.equal(res.count, 11);
	assert.deepEqual(fs.readdirSync(path.join(root, 'release')).sort(), ['Spiel-windows', 'Spiel-windows.bltzgame']);

	// Beim nächsten Mal gehört er uns, und er ist selbst keine Medien
	const again = await plan(req);
	assert.deepEqual([again.state, again.extra], ['own', []]);
	assert.ok(!again.files.some((f) => f.path.startsWith('release/')));
});

test('spielordner: der alte wird ersetzt, was wegfiel ist weg', async (t) => {
	const root = project(t);
	const compiler = install(t);
	filesService.setTrashImpl(() => assert.fail('nichts für den Papierkorb'));
	t.after(() => filesService.setTrashImpl(null));
	assert.equal((await make(request(root, ['gfx', 'sounds']), compiler)).ok, true);
	const req = request(root, ['sounds/a.ogg']);
	assert.equal((await make(req, compiler)).ok, true);
	assert.deepEqual(tree(req.target), ['SDL3.dll', EXE, 'licenses/', 'licenses/README.txt', 'licenses/SDL3.txt', 'sounds/', 'sounds/a.ogg'].sort());
	assert.deepEqual(fs.readdirSync(path.join(root, 'release')).sort(), ['Spiel-windows', 'Spiel-windows.bltzgame']);
});

test('spielordner: ein fremder Ordner wird nie angerührt', async (t) => {
	const root = project(t);
	const req = request(root, ['gfx']);
	write(path.join(req.target, 'wichtig.txt'), 'meins');
	assert.equal((await plan(req)).state, 'foreign');
	assert.deepEqual(await begin(req), { ok: false, problem: 'foreign', detail: req.target });
	assert.deepEqual(tree(req.target), ['wichtig.txt']);

	// auch nicht, wenn er erst während des Bauens entstand
	fs.rmSync(req.target, { recursive: true });
	const job = await begin(req);
	write(path.join(job.dir, EXE));
	write(path.join(req.target, 'wichtig.txt'), 'meins');
	assert.equal((await finish(job.token, { compilerPath: install(t), trashOld: true })).problem, 'foreign');
	assert.deepEqual(tree(req.target), ['wichtig.txt']);
	assert.deepEqual(fs.readdirSync(path.join(root, 'release')), ['Spiel-windows']);
	// Eine Datei am Ziel
	fs.rmSync(req.target, { recursive: true });
	write(req.target);
	assert.equal((await plan(req)).state, 'foreign');
});

test('spielordner: Spielstände im alten Ordner gehen nur mit Zustimmung, und dann in den Papierkorb', async (t) => {
	const root = project(t);
	const compiler = install(t);
	const trash = path.join(tempDir(t, 'bltz-korb-'), 'alt');
	filesService.setTrashImpl(async (full) => fs.renameSync(full, trash));
	t.after(() => filesService.setTrashImpl(null));
	const req = request(root, ['gfx', 'saves']);
	assert.equal((await make(req, compiler)).ok, true);
	write(path.join(req.target, 'saves', 'stand.dat'), 'Level 9');
	write(path.join(req.target, 'gfx', 'held.png'), 'übermalt');
	assert.deepEqual((await plan(req)).extra.sort(), ['gfx/held.png', 'saves/stand.dat']);

	const refused = await make(req, compiler);
	assert.equal(refused.problem, 'extra');
	assert.equal(fs.readFileSync(path.join(req.target, 'saves', 'stand.dat'), 'utf8'), 'Level 9');

	assert.equal((await make(req, compiler, { trashOld: true })).ok, true);
	assert.equal(fs.readFileSync(path.join(trash, 'saves', 'stand.dat'), 'utf8'), 'Level 9');
	assert.ok(!tree(req.target).includes('saves/stand.dat'));
});

test('spielordner: abgebrochen, ohne Programm oder ohne Lizenztexte', async (t) => {
	const root = project(t);
	const req = request(root, ['gfx']);
	assert.equal((await make(req, install(t))).ok, true);
	const old = tree(req.target);

	const job = await begin(req);
	assert.ok(fs.existsSync(job.dir));
	await abort(job.token);
	assert.equal(fs.existsSync(job.dir), false);
	const empty = await begin(req);
	assert.equal((await finish(empty.token, {})).problem, 'no-program');
	assert.equal(fs.existsSync(empty.dir), false);
	assert.deepEqual(tree(req.target), old);

	const res = await make(req, install(t, { licenses: false }));
	assert.deepEqual([res.ok, res.licenses], [true, false]);
});

test('spielordner: Reste einer abgestürzten Sitzung räumt der nächste Lauf weg, fremde Ordner nicht', async (t) => {
	const root = project(t);
	const req = request(root, []);
	write(path.join(`${req.target}.bltzgame-999999999-abc123`, 'rest'));
	write(path.join(root, 'release', 'Spiel-windows.alt', 'meins'));
	const job = await begin(req);
	await abort(job.token);
	assert.deepEqual(fs.readdirSync(path.join(root, 'release')), ['Spiel-windows.alt']);
});

// ------------------------------------------------------------------ Erweiterung

/** Die IDE mit echten Dateien; der "Compiler" schreibt eine Datei und meldet, was `run` sagt. */
async function world(t, { run, game = { dir: '', files: ['gfx'] } } = {}) {
	const root = project(t);
	const file = path.join(root, 'Spiel.bltzprj');
	write(file, JSON.stringify({ name: 'Spiel', main: 'spiel.bb', game }));
	const compiler = install(t);
	const handlers = new Map();
	const w = { root, file, starts: [], shown: [], answers: [], revealed: [], setups: 0, trusted: 0 };
	const emit = (token, ...events) => events.forEach((ev) => handlers.get('build:event')({ token, ...ev }));
	const compile = (opts) => {
		write(opts.output, 'Programm');
		return [{ type: 'progress', text: 'Compiling...' }, { type: 'exit', code: 0 }];
	};
	const platform = {
		hasBackend: true,
		store: { async read() { return null; }, async write() {}, async remove() {} },
		on(name, fn) { handlers.set(name, fn); return () => handlers.delete(name); },
		async invoke(svc, method, ...args) {
			if (svc === 'files') return filesService.api[method](...args);
			if (svc === 'gameFolder') return service.api[method](...args);
			if (svc === 'host') return method === 'info' ? { platform: process.platform } : [];
			if (`${svc}.${method}` === 'shell.showInFolder') return void w.revealed.push(args[0]);
			if (`${svc}.${method}` === 'build.start') {
				w.starts.push(args[0]);
				setTimeout(() => emit(args[0].token, ...(run ? run(args[0], compile, w.starts.length) : compile(args[0]))), 1);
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
				ctx.services.provide('toolchain', {
					info: { available: true, switches: [] },
					async plugins() { return [{ name: 'foo', version: '1', dir: 'x', local: true, trusted: false, fingerprint: 'ff' }]; },
					async trustPlugin() { w.trusted++; return { ok: true, output: '' }; }
				});
			}
		},
		{ id: 'editor', activate: (ctx) => ctx.services.provide('editor', { setDiagnostics() {}, clearDiagnostics() {}, reveal() {} }) }
	];
	const app = createApp({ platform, extensions: [...stubs, files, buildRun, projects, gameFolder] });
	app.services.provide('dialogs', { async message(m) { w.shown.push(m); return w.answers.shift() ?? m.cancelId ?? 'ok'; } });
	app.services.provide('panel', { show() {} });
	await app.start();
	w.app = app;
	w.create = () => app.services.get('gameFolder').create();
	w.target = path.join(root, 'release', `Spiel-${WIN ? 'windows' : 'linux'}`);
	w.leftovers = () => (fs.existsSync(path.join(root, 'release')) ? fs.readdirSync(path.join(root, 'release')).filter((n) => /bltzgame-/.test(n)) : []);
	return w;
}

test('spielordner: ohne Projekt gibt es den Befehl nicht, mit Projekt entsteht der Ordner', async (t) => {
	const w = await world(t);
	assert.equal(await w.create(), null);
	assert.equal(w.shown.length, 0);
	await w.app.services.get('projects').open(w.file);

	// Zeigen, was entsteht; Abbrechen baut nichts
	assert.equal(await w.create(), null);
	assert.match(w.shown[0].text, /list in the project settings: 3 /);
	assert.equal(w.starts.length, 0);

	w.app.settings.set('program.debug', true);
	w.answers.push('create', 'show');
	assert.equal(await w.create(), w.target);
	assert.equal(w.starts[0].debug, false); // zum Weitergeben nie mit Debug
	assert.equal(w.starts[0].mode, 'publish');
	assert.ok(tree(w.target).includes('gfx/held.png') && tree(w.target).includes(EXE));
	assert.deepEqual(w.revealed, [w.target]);
	assert.deepEqual(w.leftovers(), []);
	assert.equal(w.app.context.get('gameFolder.busy'), false);
	assert.ok(w.app.services.get('build').lines.at(-1).text.startsWith('The game folder is ready'));
});

test('spielordner: ein Fehler im Programm lässt den alten Ordner stehen', async (t) => {
	let broken = false;
	const w = await world(t, { run: (opts, compile) => (broken ? [{ type: 'error', message: 'Expected expression' }, { type: 'exit', code: 1 }] : compile(opts)) });
	await w.app.services.get('projects').open(w.file);
	w.answers.push('create');
	assert.equal(await w.create(), w.target);
	const old = tree(w.target);
	broken = true;
	w.shown.length = 0;
	w.answers.push('create');
	assert.equal(await w.create(), null);
	assert.deepEqual(w.shown.map((d) => d.title), ['Create game folder', 'Compilation error']);
	assert.match(w.shown[0].text, /from last time is replaced/);
	assert.deepEqual(tree(w.target), old);
	assert.deepEqual(w.leftovers(), []);
});

test('spielordner: wartet, wenn erst ein Plugin freigegeben werden muss', async (t) => {
	const untrusted = [{ type: 'error', message: 'plugin "foo" next to the source is not trusted on this computer' }, { type: 'exit', code: 1 }];
	const w = await world(t, { run: (opts, compile, n) => (n === 1 || n === 3 ? untrusted : compile(opts)) });
	await w.app.services.get('projects').open(w.file);
	w.answers.push('create', 'trust');
	assert.equal(await w.create(), w.target);
	assert.equal(w.trusted, 1);
	assert.equal(w.starts.length, 2);
	assert.equal(w.starts[1].debug, false);
	assert.equal(w.starts[1].output, w.starts[0].output);

	// Abgelehnt: kein neuer Ordner, nichts bleibt liegen
	w.answers.push('create', 'cancel');
	assert.equal(await w.create(), null);
	assert.deepEqual(w.leftovers(), []);
});

test('spielordner: fremder Ordner am Ziel, leere Liste und fehlende Dateien stehen im Dialog', async (t) => {
	const w = await world(t, { game: { dir: 'fertig', files: ['gfx', 'musik/*.ogg'] } });
	await w.app.services.get('projects').open(w.file);
	await w.create();
	assert.match(w.shown.at(-1).text, /Nothing was found for:\nmusik\/\*\.ogg/);
	assert.ok(w.shown.at(-1).text.includes(path.join(w.root, 'fertig')));

	write(path.join(w.root, 'fertig', path.basename(w.target), 'meins.txt'));
	assert.equal(await w.create(), null);
	assert.match(w.shown.at(-1).text, /BLTZNXT did not create it/);
	assert.equal(w.starts.length, 0);

	await w.app.services.get('projects').update((p) => ({ ...p, game: null }));
	await w.create();
	assert.match(w.shown.at(-1).text, /does not list any other files/);
});
