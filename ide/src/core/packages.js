// Community-Pakete (PLAN.md, P11): Themes und Übersetzungen zum Weitergeben.
//
// Ein Paket ist eine Datei `<name>.bltzpkg`, JSON, reine Daten:
//
//   {
//     "bltzpkg": 1,
//     "id": "es-latam",                 eindeutig; ein Paket gleicher id ersetzt das alte
//     "name": "Español",
//     "version": "1.0.0",
//     "author": "...",
//     "license": "CC-BY-4.0",           frei, optional
//     "description": "...",             optional
//     "homepage": "https://...",        optional, wird nur angezeigt
//     "ide": "0.7.3",                   für welche IDE gebaut (nur Hinweis)
//     "themes": [ { id, label, dark, editor, ui?, styles?, monaco? } ],
//     "languages": [ { "code": "es", "name": "Español", "messages": { "file.save": "Guardar", ... },
//                      "source": { "file.save": "Save", ... } } ]      source: nur für Übersetzer
//   }
//
// Rein: kein DOM, kein Node.

import { messageFormatter } from './i18n.js';
import { completeStyles, validateTheme, THEME_PROBLEM_MESSAGES } from './themes.js';

export const PACKAGE_FORMAT = 1;
export const PACKAGE_EXTENSION = '.bltzpkg';
/** Größer ist kein Theme- oder Sprachpaket mehr, sondern ein Versehen. */
export const PACKAGE_MAX_BYTES = 2 * 1024 * 1024;

const ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;
/** Sprachcodes wie "es", "pt-BR", "zh-Hant" (BCP 47, vereinfacht). */
const LANG = /^[a-z]{2,3}(-[A-Za-z0-9]{2,8})*$/;
/** @param {string} code */
export const isLanguageCode = (code) => typeof code === 'string' && LANG.test(code);
const TEXT_FIELDS =['name', 'version', 'author', 'license', 'description', 'homepage', 'ide'];

/** Texte der Prüfmeldungen (Englisch); die Erweiterung "packages" trägt sie ein. */
export const PACKAGE_PROBLEM_MESSAGES = {
	'package.problem.json': 'not valid JSON ({message})',
	'package.problem.root': 'the root is not an object',
	'package.problem.format': 'not a BLTZNXT package ("bltzpkg" is missing)',
	'package.problem.newer': 'made for a newer IDE (package format {format})',
	'package.problem.id': '"id" is missing or not valid (lowercase letters, digits, ".", "_", "-")',
	'package.problem.field': '"{field}" must be text',
	'package.problem.required': '"{field}" is missing',
	'package.problem.empty': 'the package contains neither themes nor languages',
	'package.problem.list': '"{field}" must be a list',
	'package.problem.langCode': 'language {index}: "code" is not a language code like "es" or "pt-BR"',
	'package.problem.langName': 'language "{code}": "name" is missing',
	'package.problem.langMessages': 'language "{code}": "messages" must be an object of texts',
	'package.problem.langTwice': 'language "{code}" appears twice',
	'package.problem.themeTwice': 'theme "{id}" appears twice',
	'package.warning.placeholders': 'language "{code}": {count} texts have wrong placeholders and are not used ({keys})',
	'package.warning.unknown': 'language "{code}": {count} texts belong to no known key ({keys})'
};
// Themes im Paket werden mit den Meldungen der Theme-Dateien geprüft
const packageT = messageFormatter({ ...THEME_PROBLEM_MESSAGES, ...PACKAGE_PROBLEM_MESSAGES });

const placeholdersOf = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const shortList = (keys) => (keys.length > 5 ? `${keys.slice(0, 5).join(', ')}, ...` : keys.join(', '));

/**
 * Liest und prüft ein Paket. Wirft nie.
 *
 * Mit `reference` (die englische Tabelle der IDE) werden Texte mit anderen
 * Platzhaltern als im Englischen verworfen und Texte zu unbekannten
 * Schlüsseln gemeldet; beides ist eine Warnung, kein Fehler — ein Paket für
 * eine ältere oder neuere IDE bleibt brauchbar.
 *
 * @param {string} text
 * @param {{ t?: (key: string, params?: object) => string, reference?: Record<string, string> }} [opts]
 * @returns {{ pkg?: any, problems: string[], warnings: string[] }}
 */
export function parsePackage(text, { t = packageT, reference } = {}) {
	let raw;
	try {
		raw = JSON.parse(String(text));
	} catch (err) {
		return { problems: [t('package.problem.json', { message: err.message })], warnings: [] };
	}
	if (!isPlainObject(raw)) return { problems: [t('package.problem.root')], warnings: [] };
	if (raw.bltzpkg === undefined) return { problems: [t('package.problem.format')], warnings: [] };
	if (!Number.isInteger(raw.bltzpkg) || raw.bltzpkg > PACKAGE_FORMAT) {
		return { problems: [t('package.problem.newer', { format: String(raw.bltzpkg) })], warnings: [] };
	}

	const problems = [];
	const warnings = [];
	if (typeof raw.id !== 'string' || !ID.test(raw.id)) problems.push(t('package.problem.id'));
	for (const field of TEXT_FIELDS) {
		if (raw[field] !== undefined && typeof raw[field] !== 'string') problems.push(t('package.problem.field', { field }));
	}
	for (const field of ['name', 'version', 'author']) {
		if (typeof raw[field] === 'string' && !raw[field].trim()) problems.push(t('package.problem.required', { field }));
		else if (raw[field] === undefined) problems.push(t('package.problem.required', { field }));
	}

	const themes = [];
	if (raw.themes !== undefined && !Array.isArray(raw.themes)) problems.push(t('package.problem.list', { field: 'themes' }));
	const themeIds = new Set();
	for (const th of Array.isArray(raw.themes) ? raw.themes : []) {
		const theme = isPlainObject(th)
			? {
				id: th.id,
				label: typeof th.label === 'string' && th.label ? th.label : th.id,
				dark: th.dark !== false,
				editor: isPlainObject(th.editor) ? { ...th.editor } : th.editor
			}
			: th;
		if (isPlainObject(th) && th.ui !== undefined) theme.ui = isPlainObject(th.ui) ? { ...th.ui } : th.ui;
		if (isPlainObject(th) && isPlainObject(th.monaco)) theme.monaco = { ...th.monaco };
		if (isPlainObject(th) && th.styles !== undefined) theme.styles = isPlainObject(th.styles) ? { ...th.styles } : th.styles;
		const p = validateTheme(theme, t);
		if (p.length) {
			problems.push(...p);
			continue;
		}
		if (themeIds.has(theme.id)) {
			problems.push(t('package.problem.themeTwice', { id: theme.id }));
			continue;
		}
		themeIds.add(theme.id);
		themes.push(theme);
	}

	const languages = [];
	if (raw.languages !== undefined && !Array.isArray(raw.languages)) problems.push(t('package.problem.list', { field: 'languages' }));
	const codes = new Set();
	(Array.isArray(raw.languages) ? raw.languages : []).forEach((lang, index) => {
		if (!isPlainObject(lang) || typeof lang.code !== 'string' || !LANG.test(lang.code)) {
			problems.push(t('package.problem.langCode', { index: index + 1 }));
			return;
		}
		const code = lang.code;
		if (codes.has(code.toLowerCase())) {
			problems.push(t('package.problem.langTwice', { code }));
			return;
		}
		codes.add(code.toLowerCase());
		if (typeof lang.name !== 'string' || !lang.name.trim()) problems.push(t('package.problem.langName', { code }));
		if (!isPlainObject(lang.messages) || Object.values(lang.messages).some((v) => typeof v !== 'string')) {
			problems.push(t('package.problem.langMessages', { code }));
			return;
		}
		const messages = {};
		const wrong = [];
		const unknown = [];
		for (const [key, value] of Object.entries(lang.messages)) {
			if (value === '') continue; // leer = noch nicht übersetzt
			if (reference) {
				if (!(key in reference)) {
					unknown.push(key);
					continue;
				}
				if (placeholdersOf(value) !== placeholdersOf(reference[key])) {
					wrong.push(key);
					continue;
				}
			}
			messages[key] = value;
		}
		if (wrong.length) warnings.push(t('package.warning.placeholders', { code, count: wrong.length, keys: shortList(wrong) }));
		if (unknown.length) warnings.push(t('package.warning.unknown', { code, count: unknown.length, keys: shortList(unknown) }));
		// Der Name der Sprache steht auch in ihrer Tabelle: so findet ihn die Sprachauswahl
		if (typeof lang.name === 'string' && lang.name.trim()) messages['language.name'] = lang.name.trim();
		languages.push({ code, name: typeof lang.name === 'string' ? lang.name.trim() : code, messages });
	});

	if (!problems.length && themes.length === 0 && languages.length === 0) problems.push(t('package.problem.empty'));
	if (problems.length) return { problems, warnings };

	const pkg = { format: raw.bltzpkg, id: raw.id, themes, languages };
	for (const field of TEXT_FIELDS) if (typeof raw[field] === 'string') pkg[field] = raw[field].trim();
	return { pkg, problems: [], warnings };
}

/**
 * Wie vollständig ist eine Übersetzung?
 * @param {Record<string, string>} messages
 * @param {Record<string, string>} reference  die englische Tabelle
 * @returns {{ translated: number, total: number, percent: number, missing: string[] }}
 */
export function completeness(messages, reference) {
	const keys = Object.keys(reference).filter((k) => k !== 'language.name');
	const missing = keys.filter((k) => !messages || typeof messages[k] !== 'string' || messages[k] === '');
	const total = keys.length;
	const translated = total - missing.length;
	// Abrunden: 100 % nur, wenn wirklich nichts fehlt
	const percent = total ? Math.floor((translated / total) * 100) : 100;
	return { translated, total, percent, missing };
}

const sortedObject = (obj) => Object.fromEntries(Object.keys(obj).sort().map((k) => [k, obj[k]]));

/** Paket als Text: feste Reihenfolge, Tabulator-Einrückung wie die Theme-Dateien. */
export function serializePackage(pkg) {
	const out = { bltzpkg: PACKAGE_FORMAT, id: pkg.id };
	for (const field of TEXT_FIELDS) if (pkg[field] !== undefined && pkg[field] !== '') out[field] = pkg[field];
	if (pkg.themes && pkg.themes.length) {
		out.themes = pkg.themes.map((th) => {
			const theme = { id: th.id, label: th.label, dark: th.dark !== false, editor: th.editor };
			if (th.ui && Object.keys(th.ui).length) theme.ui = th.ui;
			const styles = completeStyles(th);
			if (Object.keys(styles).length) theme.styles = styles;
			if (th.monaco && Object.keys(th.monaco).length) theme.monaco = th.monaco;
			return theme;
		});
	}
	if (pkg.languages && pkg.languages.length) {
		out.languages = pkg.languages.map((l) => {
			const lang = { code: l.code, name: l.name, messages: sortedObject(l.messages) };
			if (l.source) lang.source = sortedObject(l.source);
			return lang;
		});
	}
	return JSON.stringify(out, null, '\t') + '\n';
}

/**
 * Übersetzungsvorlage: alle Schlüssel der IDE. `source` trägt den englischen
 * Text, `messages` die vorhandene Übersetzung oder "" (noch zu übersetzen).
 * @param {{ reference: Record<string, string>, code: string, name: string, existing?: Record<string, string>,
 *           author?: string, version?: string, ide?: string }} opts
 */
export function languageTemplate({ reference, code, name, existing = {}, author = '', version = '1.0.0', ide = '' }) {
	const source = {};
	const messages = {};
	for (const [key, text] of Object.entries(reference)) {
		if (key === 'language.name') continue;
		source[key] = text;
		messages[key] = typeof existing[key] === 'string' ? existing[key] : '';
	}
	return {
		id: `lang-${code.toLowerCase()}`,
		name,
		version,
		author,
		ide,
		languages: [{ code, name, messages, source }]
	};
}

/** Ein Theme als Paket zum Weitergeben. */
export function themePackage(theme, { id, name, author, version, license = '', description = '', ide = '' }) {
	const th = { id: theme.id, label: theme.label, dark: theme.dark !== false, editor: { ...theme.editor } };
	if (theme.ui && Object.keys(theme.ui).length) th.ui = { ...theme.ui };
	const styles = completeStyles(theme);
	if (Object.keys(styles).length) th.styles = styles;
	if (theme.monaco && Object.keys(theme.monaco).length) th.monaco = { ...theme.monaco };
	return { id, name, version, author, license, description, ide, themes: [th] };
}

/** Name der Paketdatei im Paketordner. */
export const packageFileName = (id) => `${id}${PACKAGE_EXTENSION}`;

/** "Mein Theme!" -> "mein-theme" (für Paket-ids). */
export function packageId(name) {
	const slug = String(name || '')
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/ß/g, 'ss')
		.replace(/[^a-z0-9._-]+/g, '-')
		.replace(/^[^a-z0-9]+|-+$/g, '')
		.slice(0, 64);
	return slug || 'package';
}
