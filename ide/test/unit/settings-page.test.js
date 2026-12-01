// P8: Seiten als Reiter, Theme-Dateien, Logik der Einstellungsseite, Import
// der Original-Einstellungen und der Dienst "themes" im Main-Prozess.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import { createDocuments } from '../../src/core/documents.js';
import { parseThemeFile, serializeTheme, slugify, THEME_FILE_FORMAT } from '../../src/core/themes.js';
import {
	COLOR_SECTIONS, copyTheme, effectiveColor, groupSettings, hasStyle, isSet, normalizeHex, styleOn, withColor, withStyle,
	PREVIEW_SOURCE
} from '../../src/extensions/settings/model.js';
import { parsePrefs } from '../../src/extensions/settings/prefs-import.js';
import { scanDeclarations } from '../../src/extensions/language-blitz/semantic.js';

const require = createRequire(import.meta.url);
const themesService = require('../../electron/services/themes.js');

const classic = {
	id: 'classic', label: 'Classic', dark: true,
	editor: { background: '#225588', default: '#eeeeee', identifier: '#ffffff', keyword: '#aaffff', comment: '#ffee00', string: '#00ff66', number: '#33ffdd' }
};
const row = (key) => COLOR_SECTIONS.flatMap((s) => s.rows).find((r) => r.key === key);

// ----------------------------------------------------------------- Seiten

test('documents: eine Seite ist ein Reiter ohne Text, je Name nur einmal', () => {
	const d = createDocuments();
	const file = d.open({ uri: 'C:/a.bb', text: 'Print 1' });
	const page = d.open({ kind: 'page', page: 'settings', label: 'settings.title' });
	assert.equal(page.kind, 'page');
	assert.equal(page.title, 'settings.title');
	assert.equal(page.dirty, false);
	assert.equal(page.uri, null);
	assert.equal(d.active.id, page.id);
	d.activate(file.id);
	const again = d.open({ kind: 'page', page: 'settings', label: 'x' });
	assert.equal(again.id, page.id);
	assert.equal(d.active.id, page.id);
	assert.equal(d.list().length, 2);
	assert.throws(() => d.setText(page.id, 'x'), /Seite/);
	d.markSaved(page.id, { uri: 'C:/b.bb' }); // tut nichts
	assert.equal(page.uri, null);
	assert.equal(page.kind, 'page');
	assert.throws(() => d.open({ kind: 'page' }), /Namen/);
	// Namenlose Dokumente zählen weiter ab 1
	assert.equal(d.open({}).title, '<untitled>');
});

// ------------------------------------------------------------- Theme-Dateien

test('theme-datei: lesen mit Vorgaben aus dem Dateinamen', () => {
	const { theme, problems } = parseThemeFile(JSON.stringify({ editor: classic.editor }), 'mein-theme.json');
	assert.deepEqual(problems, []);
	assert.equal(theme.id, 'mein-theme');
	assert.equal(theme.label, 'mein-theme');
	assert.equal(theme.dark, true);
	const light = parseThemeFile(JSON.stringify({ id: 'x', label: 'X', dark: false, editor: classic.editor, ui: { '--bg': '#ffffff' } }), 'egal.json').theme;
	assert.equal(light.id, 'x');
	assert.equal(light.dark, false);
	assert.equal(light.ui['--bg'], '#ffffff');
});

test('theme-datei: kaputte Dateien ergeben Meldungen mit Dateinamen, nie einen Wurf', () => {
	assert.match(parseThemeFile('{ kaputt', 'a.json').problems[0], /^a\.json: not valid JSON/);
	assert.match(parseThemeFile('[]', 'b.json').problems[0], /root/);
	assert.match(parseThemeFile(JSON.stringify({ editor: { ...classic.editor, string: 'grün' } }), 'c.json').problems[0], /^c\.json: .*string/);
	assert.match(parseThemeFile(JSON.stringify({}), 'd.json').problems[0], /no editor colours/);
});

test('theme-datei: schreiben und wieder lesen ergibt dasselbe Theme, ohne Zusatzfelder', () => {
	const theme = { ...classic, editor: { ...classic.editor, function: '#123456' }, ui: { '--accent': '#ff0000' }, origin: 'user', file: 'x.json' };
	const text = serializeTheme(theme);
	const raw = JSON.parse(text);
	assert.equal(raw.format, THEME_FILE_FORMAT);
	assert.equal(raw.origin, undefined);
	assert.equal(raw.file, undefined);
	const back = parseThemeFile(text, 'x.json').theme;
	assert.deepEqual(back.editor, theme.editor);
	assert.deepEqual(back.ui, theme.ui);
	assert.equal(back.label, 'Classic');
	assert.ok(text.endsWith('\n'));
});

test('theme-datei: ids aus Namen', () => {
	assert.equal(slugify('Mein Theme!'), 'mein-theme');
	assert.equal(slugify('Blitz3D Classic (copy)'), 'blitz3d-classic-copy');
	assert.equal(slugify('Größe & Ärger'), 'grosse-arger');
	assert.equal(slugify('***'), 'theme');
});

// ------------------------------------------------------- Einstellungsseite

test('einstellungsseite: Gruppen nach Präfix, Theme-Auswahl nicht doppelt', () => {
	const groups = groupSettings(['zeta.a', 'editor.tabSize', 'workbench.theme', 'workbench.language', 'editor.fontSize', 'program.debug']);
	assert.deepEqual(groups.map((g) => g.group), ['editor', 'workbench', 'program', 'zeta']);
	assert.deepEqual(groups[0].keys, ['editor.fontSize', 'editor.tabSize']);
	assert.deepEqual(groups[1].keys, ['workbench.language']);
});

test('einstellungsseite: Farbe setzen, ableiten lassen, Pflichtfarbe bleibt', () => {
	const fn = row('function');
	assert.equal(isSet(classic, fn), false);
	assert.equal(effectiveColor(classic, fn), '#ffffff');
	const set = withColor(classic, fn, '#ff8800');
	assert.equal(isSet(set, fn), true);
	assert.equal(effectiveColor(set, fn), '#ff8800');
	assert.equal(classic.editor.function, undefined); // unverändert
	assert.equal(isSet(withColor(set, fn, null), fn), false);
	assert.equal(withColor(classic, row('keyword'), null), classic);
	const ui = withColor(classic, row('--accent'), '#aa3300');
	assert.equal(ui.ui['--accent'], '#aa3300');
	assert.equal(withColor(ui, row('--accent'), null).ui, undefined);
	assert.equal(effectiveColor(classic, row('--bg')), '#1e1e1e');
});

test('einstellungsseite: Kopie ohne Herkunft, Hex-Eingaben', () => {
	const copy = copyTheme({ ...classic, origin: 'user', file: 'a.json' }, { id: 'neu', label: 'Neu' });
	assert.deepEqual(Object.keys(copy).sort(), ['dark', 'editor', 'id', 'label']);
	copy.editor.keyword = '#000000';
	assert.equal(classic.editor.keyword, '#aaffff');
	assert.equal(normalizeHex('ABC'), '#aabbcc');
	assert.equal(normalizeHex('#11223344'), '#11223344');
	assert.equal(normalizeHex('#11223344', { alpha: false }), null);
	assert.equal(normalizeHex('blau'), null);
});

test('einstellungsseite: die Vorschau enthält jede Farbklasse', () => {
	const d = scanDeclarations(PREVIEW_SOURCE);
	assert.ok(d.functions.size && d.types.size && d.constants.size);
	assert.match(PREVIEW_SOURCE, /^;/m);
	assert.match(PREVIEW_SOURCE, /"[^"]+"/);
	assert.match(PREVIEW_SOURCE, /^\.\w+/m);
	assert.match(PREVIEW_SOURCE, /Goto \w+/);
});

// ----------------------------------------------------------- blitzide.prefs

test('prefs: Farben der Original-IDE, auch ohne führende Nullen', () => {
	const text = [
		'prg_debug\t1', 'font_editor\tblitz 12', 'rgb_bkgrnd\t225588', 'rgb_string\tff66', 'rgb_ident\tffffff',
		'rgb_keyword\taaffff', 'rgb_comment\tffee00', 'rgb_digit\t33ffdd', 'rgb_default\teeeeee',
		'edit_tabs\t4', 'edit_blkcursor\t1', 'cmd_line\t'
	].join('\r\n');
	const p = parsePrefs(text);
	assert.equal(p.complete, true);
	assert.equal(p.editor.string, '#00ff66');
	assert.equal(p.editor.background, '#225588');
	assert.equal(p.tabSize, 4);
	assert.equal(p.blockCursor, true);
	assert.equal(p.font, undefined); // Bitmapschrift "blitz" gibt es hier nicht
	assert.deepEqual(parsePrefs('font_editor\tCourier New 10').font, { family: 'Courier New', sizePx: 13 });
	assert.equal(parsePrefs('rgb_bkgrnd\t225588').complete, false);
	assert.equal(parsePrefs('rgb_bkgrnd\tzz').editor.background, undefined);
});

// ------------------------------------------------- Dienst im Main-Prozess

test('themes-dienst: schreiben, auflisten, löschen, nur flache .json-Namen', async () => {
	const base = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-themes-'));
	themesService.setBaseDir(base);
	const { api } = themesService;
	assert.deepEqual(await api.list(), []); // Ordner gibt es noch nicht
	await api.write('b.json', '{"x":1}');
	await api.write('a.json', 'kaputt');
	fs.writeFileSync(path.join(base, 'themes', 'nicht-json.txt'), 'x');
	const list = await api.list();
	assert.deepEqual(list.map((e) => e.file), ['a.json', 'b.json']);
	assert.equal(list[1].text, '{"x":1}');
	assert.equal(await api.exists('a.json'), true);
	await api.remove('a.json');
	await api.remove('a.json'); // zweimal ist kein Fehler
	assert.equal(await api.exists('a.json'), false);
	await assert.rejects(() => api.write('../boese.json', '{}'), /ungültiger Dateiname/);
	await assert.rejects(() => api.write('ohne-endung', '{}'), /ungültiger Dateiname/);
	await assert.rejects(() => api.write('gross.json', 'x'.repeat(300 * 1024)), /zu groß/);
	fs.writeFileSync(path.join(base, 'themes', 'riesig.json'), 'x'.repeat(300 * 1024));
	assert.match((await api.list()).find((e) => e.file === 'riesig.json').error, /larger/);
	assert.equal(await api.folder(), path.join(base, 'themes'));
	fs.rmSync(base, { recursive: true });
});

// ------------------------------------------------ Schriftschnitte (P16)

test('theme-datei: Schriftschnitte werden geschrieben und gelesen, aufgeräumt', () => {
	const theme = { ...classic, styles: { function: 'italic bold', comment: '', zukunft: 'bold' } };
	const raw = JSON.parse(serializeTheme(theme));
	assert.deepEqual(raw.styles, { function: 'bold italic' });
	const back = parseThemeFile(serializeTheme(theme), 'x.json').theme;
	assert.deepEqual(back.styles, { function: 'bold italic' });
	// ohne Schnitte kein leeres "styles" in der Datei
	assert.equal(JSON.parse(serializeTheme(classic)).styles, undefined);
	assert.match(parseThemeFile(JSON.stringify({ editor: classic.editor, styles: { keyword: 'fett' } }), 'f.json').problems[0], /^f\.json: .*keyword/);
});

test('einstellungsseite: Schriftschnitt schalten, nur bei Textklassen, Kopie trägt ihn mit', () => {
	const fn = row('function');
	assert.equal(hasStyle(fn), true);
	assert.equal(hasStyle(row('keyword')), true);
	assert.equal(hasStyle(row('background')), false);
	assert.equal(hasStyle(row('selection')), false);
	assert.equal(hasStyle(row('--bg')), false);
	const bold = withStyle(classic, fn, 'bold', true);
	assert.equal(styleOn(bold, fn, 'bold'), true);
	assert.equal(styleOn(bold, fn, 'italic'), false);
	assert.equal(classic.styles, undefined); // unverändert
	const both = withStyle(bold, fn, 'italic', true);
	assert.equal(both.styles.function, 'bold italic');
	assert.equal(withStyle(both, fn, 'bold', false).styles.function, 'italic');
	// Alles aus: "styles" verschwindet, das Theme ist wieder eins von vor P16
	assert.equal(withStyle(bold, fn, 'bold', false).styles, undefined);
	assert.equal(withStyle(classic, row('background'), 'bold', true), classic);
	assert.equal(withStyle(classic, fn, 'blink', true), classic);
	const copy = copyTheme(both, { id: 'neu', label: 'Neu' });
	assert.deepEqual(copy.styles, { function: 'bold italic' });
	copy.styles.function = 'underline';
	assert.equal(both.styles.function, 'bold italic');
});
