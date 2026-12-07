// P9: Projektdatei lesen, schreiben und in Schalter für blitzcc übersetzen.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	createProject, parseProject, serializeProject, validateProject, projectSwitches, executablePath, gameFolder,
	mainPath, resolveIn, relativeTo, safeFileName, projectFileName, isProjectFile, projectField, withProjectField, PROJECT_FORMAT
} from '../../src/core/project.js';

const ALL = ['-icon', '-version', '-product', '-company', '-copyright'];

test('projekt: neu angelegt ist gültig, Hauptdatei nach dem Namen', () => {
	const p = createProject({ name: 'Mein Spiel' });
	assert.equal(p.format, PROJECT_FORMAT);
	assert.equal(p.main, 'Mein Spiel.bb');
	assert.equal(p.steam, null);
	assert.deepEqual(validateProject(p), []);
	assert.equal(projectFileName('Mein: Spiel?'), 'Mein Spiel.bltzprj');
	assert.equal(safeFileName('  ...  '), 'project');
	assert.ok(isProjectFile('C:\\a\\B.BLTZPRJ'));
	assert.ok(!isProjectFile('C:\\a\\b.bb'));
});

test('projekt: schreiben und lesen, unbekannte Schlüssel bleiben', () => {
	const p = { ...createProject({ name: 'X' }), icon: 'gfx/icon.png', zukunft: { a: 1 } };
	p.version.version = '1.2.3';
	const text = serializeProject(p);
	assert.ok(text.endsWith('\n'));
	assert.deepEqual(Object.keys(JSON.parse(text)).slice(0, 8), ['format', 'name', 'main', 'output', 'icon', 'version', 'commandLine', 'steam']);
	const back = parseProject(text, 'C:/p/X.bltzprj').project;
	assert.deepEqual(back.zukunft, { a: 1 });
	assert.equal(back.icon, 'gfx/icon.png');
	assert.equal(back.version.version, '1.2.3');
	assert.equal(back.version.company, '');
	// Neueres Format: gelesen, Nummer bleibt
	assert.equal(JSON.parse(serializeProject({ ...back, format: 7 })).format, 7);
});

test('projekt: alte Projektdateien bleiben beim Lesen und Schreiben gleich (Steam)', () => {
	const old = serializeProject({ ...createProject({ name: 'Alt' }), zukunft: [1] });
	assert.match(old, /"steam": null/);
	assert.equal(serializeProject(parseProject(old).project), old);
	// auch nach dem Ändern eines anderen Feldes
	assert.equal(withProjectField(parseProject(old).project, 'version.company', 'x').steam, null);
});

test('projekt: der Abschnitt steam kommt mit dem ersten Wert und geht mit dem letzten', () => {
	const p = createProject({ name: 'X' });
	const a = withProjectField(p, 'steam.depots.windows', '1001');
	assert.equal(p.steam, null); // das alte Projekt bleibt, wie es war
	assert.deepEqual(a.steam, { appId: '', depots: { windows: '1001', linux: '' }, description: '', branch: '' });
	assert.deepEqual(Object.keys(a.steam), ['appId', 'depots', 'description', 'branch']);
	const b = withProjectField(a, 'steam.appId', '1000');
	assert.equal(projectField(b, 'steam.appId'), '1000');
	assert.equal(projectField(p, 'steam.depots.linux'), '');
	const text = serializeProject(b);
	assert.equal(serializeProject(parseProject(text).project), text);
	assert.equal(withProjectField(withProjectField(b, 'steam.appId', ''), 'steam.depots.windows', '').steam, null);
});

test('projekt: der Abschnitt game steht nur in der Datei, wenn etwas eingetragen ist (ST5)', () => {
	const p = createProject({ name: 'X' });
	assert.equal(/"game"/.test(serializeProject(p)), false); // Dateien von früher bleiben gleich
	const a = withProjectField(p, 'game.files', ['gfx', ' sounds/*.ogg ', '']);
	assert.deepEqual(a.game, { dir: '', files: ['gfx', 'sounds/*.ogg'] });
	const text = serializeProject(a);
	assert.equal(serializeProject(parseProject(text).project), text);
	assert.equal(withProjectField(a, 'game.files', []).game, null);
	assert.deepEqual(parseProject('{"name":"a","main":"a.bb","game":{"files":"gfx","spaeter":1}}').project.game, { dir: '', files: [], spaeter: 1 });
	for (const bad of ['../bilder', 'C:/bilder', '/bilder', 'gfx/../../x', '!', String.raw`a\..\..\b`]) {
		assert.match(validateProject(withProjectField(p, 'game.files', [bad]))[0], /not inside the folder/, bad);
	}
	assert.deepEqual(validateProject(withProjectField(p, 'game.files', ['a..b/c', '!gfx/roh'])), []);
});

test('projekt: der Spielordner je System, Dateien von der Hauptdatei aus', () => {
	const p = { ...createProject({ name: 'Mein Spiel', main: 'src/spiel.bb' }), game: { dir: '', files: ['gfx'] } };
	assert.deepEqual(gameFolder(p, '/p/a.bltzprj', { windows: false }), { target: '/p/release/Mein Spiel-linux', exe: 'Mein Spiel', root: '/p/src', files: ['gfx'] });
	const w = gameFolder({ ...p, game: { dir: 'D:/fertig', files: [] }, output: { name: 'held', dir: '' } }, '/p/a.bltzprj', { windows: true });
	assert.deepEqual([w.target, w.exe], ['D:/fertig/held-windows', 'held.exe']);
});

test('projekt: steam von Hand geschrieben - Zahlen gelten, Fremdes bleibt, Falsches wird gemeldet', () => {
	const read = (steam) => parseProject(JSON.stringify({ name: 'a', main: 'a.bb', steam }));
	const { project } = read({ appId: 480, depots: { windows: 481, mac: '482' }, spaeter: true });
	assert.equal(project.steam.appId, '480');
	assert.deepEqual(project.steam.depots, { windows: '481', linux: '', mac: '482' });
	assert.equal(project.steam.spaeter, true);
	assert.equal(withProjectField(withProjectField(project, 'steam.appId', ''), 'steam.depots.windows', '').steam.spaeter, true);
	assert.equal(read('ja').project.steam, null);
	for (const id of ['abc', '-1', '0', '1.5', '2147483648', '12 3']) assert.match(read({ appId: id }).problems[0], /"steam.appId"/, id);
	assert.equal(read({ appId: '2147483647' }).problems.length, 0);
	assert.match(read({ depots: { linux: 'x' } }).problems[0], /"steam.depots.linux"/);
	for (const branch of ['default', 'Default', 'zwei worte', 'a"b']) assert.match(read({ branch }).problems[0], /steam\.branch/, branch);
	assert.equal(read({ branch: 'beta-1' }).problems.length, 0);
});

test('projekt: fehlende Felder bekommen Vorgaben, falsche werden gemeldet', () => {
	const { project } = parseProject('{"main":"spiel.bb"}', 'C:/p/Weltraum.bltzprj');
	assert.equal(project.name, 'Weltraum');
	assert.deepEqual(project.output, { name: '', dir: '' });
	assert.match(parseProject('{ kaputt').problems[0], /JSON/);
	assert.match(parseProject('[]').problems[0], /root/);
	assert.match(parseProject('{"name":"a","main":"a.txt"}').problems[0], /main/);
	assert.match(parseProject('{"name":"a","main":"a.bb","icon":"a.bmp"}').problems[0], /icon/);
	assert.match(parseProject('{"name":"a","main":"a.bb","version":{"version":"eins"}}').problems[0], /version/);
	// Falscher Typ wird zur Vorgabe statt zum Absturz
	assert.equal(parseProject('{"name":"a","main":"a.bb","commandLine":5}').project.commandLine, '');
});

test('projekt: Pfade relativ zur Projektdatei', () => {
	assert.equal(resolveIn('C:\\spiele\\x', 'gfx\\icon.png'), 'C:\\spiele\\x\\gfx\\icon.png');
	assert.equal(resolveIn('C:\\spiele\\x', '../y/a.bb'), 'C:\\spiele\\y\\a.bb');
	assert.equal(resolveIn('/home/u/x', './a.bb'), '/home/u/x/a.bb');
	assert.equal(resolveIn('/home/u/x', '/abs/a.bb'), '/abs/a.bb');
	assert.equal(relativeTo('C:\\spiele\\x', 'C:\\Spiele\\x\\gfx\\a.png'), 'gfx/a.png');
	assert.equal(relativeTo('C:\\spiele\\x', 'D:\\a.png'), 'D:\\a.png');
	const p = createProject({ name: 'X', main: 'src/main.bb' });
	assert.equal(mainPath(p, 'C:\\p\\X.bltzprj'), 'C:\\p\\src\\main.bb');
});

test('projekt: Pfad des Programms aus Name und Ausgabeordner', () => {
	const p = createProject({ name: 'Mein Spiel' });
	assert.equal(executablePath(p, 'C:\\p\\a.bltzprj', { windows: true }), 'C:\\p\\Mein Spiel.exe');
	p.output = { name: 'spiel', dir: 'bin' };
	assert.equal(executablePath(p, 'C:\\p\\a.bltzprj', { windows: true }), 'C:\\p\\bin\\spiel.exe');
	assert.equal(executablePath(p, '/home/u/p/a.bltzprj', { windows: false }), '/home/u/p/bin/spiel');
});

test('projekt: Schalter für blitzcc, Unbekanntes wird ausgelassen und gemeldet', () => {
	const p = createProject({ name: 'X' });
	assert.deepEqual(projectSwitches(p, 'C:\\p\\X.bltzprj', ALL), { args: [], skipped: [] });
	p.icon = 'icon.png';
	p.version = { version: '1.0', product: 'X', company: '', copyright: ' (c) 2026 ' };
	assert.deepEqual(projectSwitches(p, 'C:\\p\\X.bltzprj', ALL).args,
		['-icon', 'C:\\p\\icon.png', '-version', '1.0', '-product', 'X', '-copyright', '(c) 2026']);
	const old = projectSwitches(p, 'C:\\p\\X.bltzprj', []);
	assert.deepEqual(old.args, []);
	assert.deepEqual(old.skipped, ['-icon', '-version', '-product', '-copyright']);
});
