// P9: Projektdatei lesen, schreiben und in Schalter für blitzcc übersetzen.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	createProject, parseProject, serializeProject, validateProject, projectSwitches, executablePath,
	mainPath, resolveIn, relativeTo, safeFileName, projectFileName, isProjectFile, PROJECT_FORMAT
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

test('projekt: fehlende Felder bekommen Vorgaben, falsche werden gemeldet', () => {
	const { project } = parseProject('{"main":"spiel.bb"}', 'C:/p/Weltraum.bltzprj');
	assert.equal(project.name, 'Weltraum');
	assert.deepEqual(project.output, { name: '', dir: '' });
	assert.match(parseProject('{ kaputt').problems[0], /JSON/);
	assert.match(parseProject('[]').problems[0], /Wurzel/);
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
