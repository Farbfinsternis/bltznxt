// P11: Community-Pakete (.bltzpkg) — Format, Prüfung, Vollständigkeit,
// Vorlage für Übersetzer, Ablage im Main-Prozess; dazu Sprachwahl mit
// Regionalcodes und übersetzte Tastenkürzel.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
	PACKAGE_FORMAT, completeness, isLanguageCode, languageTemplate, packageFileName, packageId, parsePackage,
	serializePackage, themePackage
} from '../../src/core/packages.js';
import { createI18n, pickLanguage } from '../../src/core/i18n.js';
import { formatKey } from '../../src/core/keybindings.js';

const require = createRequire(import.meta.url);

const editor = { background: '#000000', default: '#ffffff', identifier: '#ffffff', keyword: '#ff0000', comment: '#00ff00', string: '#0000ff', number: '#ffff00' };
const reference = { 'file.save': 'Save', 'file.error.read': 'Error reading file "{path}"\n{message}', 'menu.file': 'File', 'language.name': 'English' };
const base = { bltzpkg: 1, id: 'es-latam', name: 'Español', version: '1.0.0', author: 'Joao' };
const json = (o) => JSON.stringify(o);

test('paket: Sprache mit Name, Texte, leere zählen als unübersetzt', () => {
	const { pkg, problems, warnings } = parsePackage(json({
		...base,
		license: 'CC-BY-4.0',
		languages: [{ code: 'es', name: 'Español', messages: { 'file.save': 'Guardar', 'menu.file': '' }, source: { 'file.save': 'Save' } }]
	}), { reference });
	assert.deepEqual(problems, []);
	assert.deepEqual(warnings, []);
	assert.equal(pkg.license, 'CC-BY-4.0');
	assert.deepEqual(pkg.languages[0].messages, { 'file.save': 'Guardar', 'language.name': 'Español' });
	const c = completeness(pkg.languages[0].messages, reference);
	assert.deepEqual([c.translated, c.total, c.percent], [1, 3, 33]);
	assert.deepEqual(c.missing, ['file.error.read', 'menu.file']);
});

test('paket: falsche Platzhalter und unbekannte Schlüssel sind Warnungen, die Texte fallen weg', () => {
	const { pkg, warnings } = parsePackage(json({
		...base,
		languages: [{ code: 'pt-BR', name: 'Português', messages: { 'file.error.read': 'Erro ao ler "{arquivo}"', 'file.save': 'Salvar', 'gibt.es.nicht': 'x' } }]
	}), { reference });
	assert.equal(pkg.languages[0].code, 'pt-BR');
	assert.deepEqual(Object.keys(pkg.languages[0].messages).sort(), ['file.save', 'language.name']);
	assert.equal(warnings.length, 2);
	assert.match(warnings[0], /pt-BR.*1 texts have wrong placeholders.*file\.error\.read/);
	assert.match(warnings[1], /gibt\.es\.nicht/);
	// ohne Maßstab bleibt alles drin
	assert.ok('gibt.es.nicht' in parsePackage(json({ ...base, languages: [{ code: 'pt', name: 'P', messages: { 'gibt.es.nicht': 'x' } }] })).pkg.languages[0].messages);
});

test('paket: Themes werden wie Theme-Dateien geprüft', () => {
	const ok = parsePackage(json({ ...base, themes: [{ id: 'mar', label: 'Mar', dark: true, editor, ui: { '--accent': '#123456' } }] }));
	assert.deepEqual(ok.problems, []);
	assert.equal(ok.pkg.themes[0].ui['--accent'], '#123456');
	const bad = parsePackage(json({ ...base, themes: [{ id: 'mar', editor: { ...editor, keyword: 'rot' } }] }));
	assert.equal(bad.pkg, undefined);
	assert.match(bad.problems[0], /keyword/);
	assert.match(parsePackage(json({ ...base, themes: [{ id: 'a', editor }, { id: 'a', editor }] })).problems[0], /twice/);
});

test('paket: Fehler im Rahmen — nie ein Wurf', () => {
	const first = (o) => parsePackage(typeof o === 'string' ? o : json(o)).problems[0];
	assert.match(first('{ kaputt'), /JSON/);
	assert.match(first('[]'), /root/);
	assert.match(first({ id: 'x' }), /not a BLTZNXT package/);
	assert.match(first({ ...base, bltzpkg: PACKAGE_FORMAT + 1 }), /newer IDE/);
	assert.match(first({ ...base, id: 'Mit Leerzeichen' }), /"id"/);
	assert.match(first({ ...base, author: undefined, themes: [{ id: 'a', editor }] }), /"author" is missing/);
	assert.match(first({ ...base, version: 3, themes: [{ id: 'a', editor }] }), /"version" must be text/);
	assert.match(first(base), /neither themes nor languages/);
	assert.match(first({ ...base, languages: [{ code: 'Spanisch', name: 'x', messages: {} }] }), /language 1/);
	assert.match(first({ ...base, languages: [{ code: 'es', name: 'x', messages: { a: 5 } }] }), /"messages"/);
	assert.match(first({ ...base, languages: [{ code: 'es', name: 'x', messages: {} }, { code: 'es', name: 'y', messages: {} }] }), /twice/);
});

test('paket: Meldungen in der Sprache der IDE', () => {
	const i = createI18n({ language: 'de' });
	i.add({ de: { 'package.problem.format': 'kein BLTZNXT-Paket ("bltzpkg" fehlt)' } });
	assert.equal(parsePackage('{}', { t: i.t }).problems[0], 'kein BLTZNXT-Paket ("bltzpkg" fehlt)');
});

test('paket: schreiben und wieder lesen ergibt dasselbe', () => {
	const theme = { id: 'mar', label: 'Mar', dark: false, editor: { ...editor }, origin: 'user', file: 'mar.json' };
	const pkg = themePackage(theme, { id: packageId('theme-Mar Azul!'), name: 'Mar Azul', author: 'Ana', version: '1.2.0', license: 'CC0-1.0', ide: '0.7.3' });
	assert.equal(pkg.id, 'theme-mar-azul');
	const text = serializePackage(pkg);
	assert.ok(!text.includes('origin') && !text.includes('mar.json'), 'keine Felder der Ablage im Paket');
	const back = parsePackage(text).pkg;
	assert.deepEqual(back.themes, [{ id: 'mar', label: 'Mar', dark: false, editor }]);
	assert.deepEqual([back.name, back.author, back.version, back.license, back.ide], ['Mar Azul', 'Ana', '1.2.0', 'CC0-1.0', '0.7.3']);
	assert.equal(packageFileName(back.id), 'theme-mar-azul.bltzpkg');
	// Beschreibung leer: kommt nicht in die Datei
	assert.ok(!text.includes('description'));
});

test('paket: Übersetzungsvorlage mit Englisch in "source", vorhandenes übernommen, sonst leer', () => {
	const tpl = languageTemplate({ reference, code: 'es', name: 'Español', existing: { 'file.save': 'Guardar' }, author: 'Joao', ide: '0.7.3' });
	assert.equal(tpl.id, 'lang-es');
	const lang = tpl.languages[0];
	assert.deepEqual(lang.source, { 'file.save': 'Save', 'file.error.read': 'Error reading file "{path}"\n{message}', 'menu.file': 'File' });
	assert.deepEqual(lang.messages, { 'file.save': 'Guardar', 'file.error.read': '', 'menu.file': '' });
	// Die Vorlage ist selbst ein gültiges Paket: installiert zeigt sie, was fehlt
	const { pkg } = parsePackage(serializePackage(tpl), { reference });
	assert.equal(completeness(pkg.languages[0].messages, reference).percent, 33);
});

test('paket: Sprachcodes', () => {
	for (const ok of ['es', 'pt-BR', 'zh-Hant', 'gsw']) assert.ok(isLanguageCode(ok), ok);
	for (const bad of ['ES', 'spanisch', 'e', 'pt_BR', '', 5]) assert.ok(!isLanguageCode(bad), String(bad));
});

test('i18n: pickLanguage mit Regionalcodes', () => {
	assert.equal(pickLanguage(['pt-BR'], ['en', 'pt-BR', 'pt']), 'pt-BR');
	assert.equal(pickLanguage(['pt-PT'], ['en', 'pt-BR', 'pt']), 'pt');
	assert.equal(pickLanguage(['pt-br'], ['en', 'pt-BR']), 'pt-BR');
	assert.equal(pickLanguage(['de-AT'], ['en', 'de']), 'de');
});

test('keys: Anzeige mit übersetzten Zusatztasten', () => {
	const t = (k) => ({ 'key.Ctrl': 'Strg', 'key.Shift': 'Umschalt' })[k] ?? k;
	assert.equal(formatKey('Ctrl+Shift+S', t), 'Strg+Umschalt+S');
	assert.equal(formatKey('Shift+Escape', t), 'Umschalt+Escape');
	assert.equal(formatKey('F5', t), 'F5');
	assert.equal(formatKey('Ctrl++', t), 'Strg++');
	assert.equal(formatKey('', t), '');
	assert.equal(formatKey(undefined, t), '');
});

test('main: Dienst "packages" legt Pakete flach im eigenen Ordner ab', async () => {
	const svc = require('../../electron/services/packages.js');
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-pkg-'));
	svc.setBaseDir(dir);
	try {
		const api = svc.api;
		assert.deepEqual(await api.list(), []);
		await api.write('es-latam.bltzpkg', '{"x":1}');
		assert.ok(fs.existsSync(path.join(dir, 'packages', 'es-latam.bltzpkg')));
		assert.deepEqual(await api.list(), [{ file: 'es-latam.bltzpkg', text: '{"x":1}' }]);
		await assert.rejects(api.write('../boese.bltzpkg', 'x'), /ungültiger Dateiname/);
		await assert.rejects(api.write('theme.json', 'x'), /ungültiger Dateiname/);
		fs.writeFileSync(path.join(dir, 'packages', 'gross.bltzpkg'), Buffer.alloc(2 * 1024 * 1024 + 1, 32));
		const big = (await api.list()).find((e) => e.file === 'gross.bltzpkg');
		assert.match(big.error, /larger than/);
		await api.remove('es-latam.bltzpkg');
		await api.remove('es-latam.bltzpkg'); // zweimal ist kein Fehler
		assert.equal(await api.exists('es-latam.bltzpkg'), false);
	} finally {
		svc.setBaseDir(null);
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

test('main: Sitzungsprotokoll hängt an, kürzt auf die jüngere Hälfte, wirft nie', () => {
	const log = require('../../electron/services/session-log.js');
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-log-'));
	log.setBaseDir(dir);
	try {
		const file = path.join(dir, 'ide.log');
		log.write('start: test');
		log.write('zwei\nZeilen');
		const lines = fs.readFileSync(file, 'utf8').trim().split('\n');
		assert.equal(lines.length, 2);
		assert.match(lines[0], /^\d{4}-\d\d-\d\dT[\d:.]+Z start: test$/);
		assert.match(lines[1], /zwei Zeilen$/);
		fs.writeFileSync(file, 'x'.repeat(100) + '\n'.repeat(1) + 'y'.repeat(log.MAX_BYTES));
		log.write('danach');
		const size = fs.statSync(file).size;
		assert.ok(size < log.MAX_BYTES, `gekürzt auf ${size} Bytes`);
		assert.match(fs.readFileSync(file, 'utf8'), /danach\n$/);
		log.setBaseDir(path.join(dir, 'datei.txt', 'unmöglich'));
		fs.writeFileSync(path.join(dir, 'datei.txt'), 'x');
		assert.doesNotThrow(() => log.write('geht nicht'));
	} finally {
		log.setBaseDir(null);
		fs.rmSync(dir, { recursive: true, force: true });
	}
});

test('paket: Themes tragen ihre Schriftschnitte mit (P16)', () => {
	const theme = { id: 'mar', label: 'Mar', dark: false, editor: { ...editor }, styles: { comment: 'italic', function: 'bold underline' } };
	const pkg = themePackage(theme, { id: 'theme-mar', name: 'Mar', author: 'Ana', version: '1.0.0' });
	const back = parsePackage(serializePackage(pkg)).pkg;
	assert.deepEqual(back.themes[0].styles, { comment: 'italic', function: 'bold underline' });
	const bad = parsePackage(json({ ...base, themes: [{ id: 'mar', editor, styles: { comment: 'schief' } }] }));
	assert.match(bad.problems[0], /comment/);
});
