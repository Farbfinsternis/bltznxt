// Zweitsprache Deutsch: die Tabelle der Erweiterung "locale-de" muss jeden
// englischen Text der eingebauten Erweiterungen abdecken, mit denselben
// Platzhaltern. Dazu: jeder im Quelltext feste Schlüssel hat einen
// englischen Text, und "auto" wählt die Systemsprache.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { createI18n, pickLanguage, formatMessage } from '../../src/core/i18n.js';
import { validateProject, parseProject } from '../../src/core/project.js';
import { validateTheme } from '../../src/core/themes.js';
import { COLOR_SECTIONS } from '../../src/extensions/settings/model.js';
import { PROJECT_FIELDS } from '../../src/extensions/projects/page.js';
import { de } from '../../src/extensions/locale-de/index.js';

import buildRun from '../../src/extensions/build-run/index.js';
import explorer from '../../src/extensions/explorer/index.js';
import files from '../../src/extensions/files/index.js';
import outlineMessages from '../../src/extensions/outline/messages.js';
import projects from '../../src/extensions/projects/index.js';
import settingsPage from '../../src/extensions/settings/index.js';
import themes from '../../src/extensions/themes/index.js';
import steam from '../../src/extensions/steam/index.js';
import gameFolder from '../../src/extensions/game-folder/index.js';
import steamUpload from '../../src/extensions/steam-upload/index.js';
import toolchain from '../../src/extensions/toolchain/index.js';
// editor und workbench laden Monaco bzw. package.json: ihre Texte liegen deshalb in messages.js
import helpMessages from '../../src/extensions/help/messages.js';
import editorMessages from '../../src/extensions/editor/messages.js';
import workbenchMessages from '../../src/extensions/workbench/messages.js';
import languageMessages from '../../src/extensions/language-blitz/messages.js';
import debuggerMessages from '../../src/extensions/debugger/messages.js';
import packagesMessages from '../../src/extensions/packages/messages.js';
import { PACKAGE_PROBLEM_MESSAGES } from '../../src/core/packages.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(here, '..', '..', 'src');

const tables = [
	buildRun.messages, explorer.messages, files.messages, outlineMessages, projects.messages,
	settingsPage.messages, themes.messages, toolchain.messages, steam.messages, gameFolder.messages, steamUpload.messages, editorMessages, workbenchMessages,
	helpMessages, packagesMessages, debuggerMessages, languageMessages, { en: PACKAGE_PROBLEM_MESSAGES }
];
/** @type {Record<string, string>} */
const en = Object.assign({}, ...tables.map((m) => m.en));

const placeholders = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

function sourceFiles(dir) {
	const out = [];
	for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
		const p = path.join(dir, entry.name);
		if (entry.isDirectory()) out.push(...sourceFiles(p));
		else if (entry.name.endsWith('.js')) out.push(p);
	}
	return out;
}
const sources = sourceFiles(SRC).map((f) => ({ file: path.relative(SRC, f), text: fs.readFileSync(f, 'utf8') }));

test('i18n-de: jeder englische Text hat einen deutschen, keiner zu viel', () => {
	const missing = Object.keys(en).filter((k) => !(k in de));
	const extra = Object.keys(de).filter((k) => !(k in en));
	assert.deepEqual(missing, [], 'fehlt in locale-de');
	assert.deepEqual(extra, [], 'in locale-de, aber ohne englischen Text');
	assert.ok(Object.keys(en).length > 250, `nur ${Object.keys(en).length} Schlüssel gefunden`);
});

test('i18n-de: dieselben Platzhalter wie im Englischen, kein leerer Text', () => {
	const wrong = [];
	for (const [key, text] of Object.entries(de)) {
		if (!text.trim()) wrong.push(`${key}: leer`);
		else if (placeholders(text).join() !== placeholders(en[key]).join()) wrong.push(`${key}: {${placeholders(text)}} statt {${placeholders(en[key])}}`);
	}
	assert.deepEqual(wrong, []);
});

test('i18n-de: jeder feste Schlüssel im Quelltext hat einen englischen Text', () => {
	const unknown = [];
	for (const { file, text } of sources) {
		if (file.startsWith('extensions' + path.sep + 'locale-')) continue;
		// t('x.y') / i18n.t('x.y'), dazu Beiträge mit title/label/description/text/tooltip als Schlüssel
		for (const m of text.matchAll(/\bt\(\s*'([a-zA-Z][\w.-]*)'\s*[,)]/g)) if (!(m[1] in en)) unknown.push(`${file}: ${m[1]}`);
		for (const m of text.matchAll(/\b(?:title|label|description|tooltip|placeholderKey):\s*'([a-z][\w-]*\.[\w.-]+)'/g)) {
			if (!(m[1] in en)) unknown.push(`${file}: ${m[1]}`);
		}
	}
	assert.deepEqual(unknown, []);
});

test('i18n-de: zusammengesetzte Schlüssel (Farben, Gruppen, Abschnitte, Bauarten, Übersicht)', () => {
	const keys = [
		...COLOR_SECTIONS.flatMap((s) => [`settings.section.${s.id}`, ...s.rows.map((r) => `settings.color.${r.key}`)]),
		...['editor', 'workbench', 'program', 'build', 'files', 'explorer', 'toolchain', 'steam'].map((g) => `settings.group.${g}`),
		...['general', 'output', 'version', 'program', 'game', 'steam'].map((s) => `project.section.${s}`),
		...['run', 'check', 'publish'].map((m) => `build.start.${m}`),
		...['functions', 'types', 'labels', 'constants', 'globals'].map((n) => `outline.${n}`),
		'setting.workbench.language.auto', 'language.name',
		...['Ctrl', 'Shift', 'Alt', 'Meta', 'Escape'].map((k) => `key.${k}`)
	];
	assert.ok(PROJECT_FIELDS.length > 0);
	assert.deepEqual(keys.filter((k) => !(k in en) || !(k in de)), []);
});

test('i18n-de: Einstellungen beschreiben sich über Schlüssel, nicht über fertigen Text', () => {
	const literal = [];
	for (const { file, text } of sources) {
		for (const m of text.matchAll(/description:\s*'([^']*)'/g)) {
			if (m[1] !== '...' && !m[1].startsWith('setting.')) literal.push(`${file}: ${m[1]}`);
		}
	}
	assert.deepEqual(literal, []);
});

test('i18n: pickLanguage folgt der ersten Systemsprache mit Tabelle', () => {
	assert.equal(pickLanguage(['de-DE', 'en-US'], ['en', 'de']), 'de');
	assert.equal(pickLanguage(['fr-FR', 'de-AT'], ['en', 'de']), 'de');
	assert.equal(pickLanguage(['fr-FR'], ['en', 'de']), 'en');
	assert.equal(pickLanguage(['EN_gb'], ['en', 'de']), 'en');
	assert.equal(pickLanguage([], ['en', 'de']), 'en');
	assert.equal(pickLanguage(undefined, ['de']), 'en');
});

test('i18n: languages() und table() für eingetragene Tabellen', () => {
	const i = createI18n();
	const off = i.add({ en: { a: 'A' }, de: { a: 'Ä' } });
	assert.deepEqual(i.languages().sort(), ['de', 'en']);
	assert.deepEqual(i.table('de'), { a: 'Ä' });
	off();
	assert.deepEqual(i.languages(), []);
	assert.equal(formatMessage('{a} und {b}', { a: 1 }), '1 und {b}');
});

test('i18n-de: Prüfmeldungen von Projekt und Theme in beiden Sprachen', () => {
	const i = createI18n({ language: 'de' });
	i.add(projects.messages);
	i.add(themes.messages);
	i.add({ de });
	assert.deepEqual(validateProject({ name: '', main: 'x.txt' }, i.t), ['"name" fehlt', '"main" muss eine .bb-Datei sein']);
	assert.match(parseProject('{', 'a.bltzprj', i.t).problems[0], /^kein gültiges JSON/);
	assert.deepEqual(validateTheme({ id: 'x y' }, i.t), ['Theme "x y": die id darf nur Buchstaben, Ziffern, ".", "_" und "-" enthalten']);
	// ohne Übersetzung: Englisch
	assert.deepEqual(validateProject({ name: 'p', main: 'p.bb', icon: 'p.bmp' }), ['"icon" must be an .ico or .png file']);
	assert.deepEqual(validateTheme({ id: 't' }), ['Theme "t" has no editor colours']);
});
