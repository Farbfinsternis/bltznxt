// Themes.
//
// Ein Theme ist ein Beitrag zum Punkt "themes" — reine Daten:
//
//   {
//     id: 'blitz-classic',
//     label: 'Blitz3D Classic',
//     dark: true,
//     // Pflicht: die sieben Farben der Original-IDE (blitzide.prefs: rgb_*)
//     // Freiwillig: die weiteren Klassen aus EXTRA_COLORS — was fehlt, wird
//     // aus den sieben abgeleitet (completeEditorColors)
//     editor: { background, default, identifier, keyword, comment, string, number, command?, ... },
//     // optional: Überschreibungen für Monaco-Farben ('editor.selectionBackground', ...)
//     monaco: { ... },
//     // optional: CSS-Variablen der Oberfläche ('--bg': '#1e1e1e', ...); was
//     // fehlt, kommt aus UI_DARK bzw. UI_LIGHT je nach `dark`
//     ui: { ... },
//     // optional: Schriftschnitt je Textklasse (STYLE_CLASSES), Wörter aus
//     // FONT_STYLES mit Leerzeichen getrennt; was fehlt, ist normal
//     styles: { function: 'bold', comment: 'italic', label: 'bold underline' }
//   }
//
// Wer ein Theme braucht (der Editor für Monaco, der Workbench für die
// Oberfläche), löst es hier auf. Ein unbekannter Name fällt auf das erste
// vorhandene Theme zurück — nie auf "kein Theme".
//
// Die Ableitung hält alte Themes gültig: ein Theme mit nur den sieben Farben
// sieht genauso aus wie vor den neuen Klassen (Befehle in der Farbe der
// Schlüsselwörter, eigene Funktionen wie Bezeichner, ...).

import { messageFormatter } from './i18n.js';

/** Die sieben Pflichtfarben, in der Reihenfolge der Original-IDE. */
export const EDITOR_COLORS = ['background', 'default', 'identifier', 'keyword', 'comment', 'string', 'number'];

/**
 * Weitere Farbklassen. `from` ist die Pflichtfarbe, aus der abgeleitet wird,
 * `alpha` (zwei Hex-Ziffern) macht sie durchscheinend. `syntax` unterscheidet
 * Textfarben von Flächen des Editors (Auswahl, Zeilennummern, ...).
 */
export const EXTRA_COLORS = [
	{ key: 'command', from: 'keyword', syntax: true },
	{ key: 'function', from: 'identifier', syntax: true },
	{ key: 'type', from: 'identifier', syntax: true },
	{ key: 'constant', from: 'identifier', syntax: true },
	{ key: 'label', from: 'keyword', syntax: true },
	{ key: 'operator', from: 'default', syntax: true },
	{ key: 'cursor', from: 'default' },
	{ key: 'selection', from: 'default', alpha: '40' },
	{ key: 'lineHighlight', from: 'default', alpha: '14' },
	{ key: 'lineNumber', from: 'default', alpha: '99' },
	{ key: 'lineNumberActive', from: 'default' },
	{ key: 'indentGuide', from: 'default', alpha: '20' }
];

/** Alle Farbklassen des Editors in der Reihenfolge der Einstellungsseite. */
export const ALL_EDITOR_COLORS = [...EDITOR_COLORS, ...EXTRA_COLORS.map((c) => c.key)];

/** Textklassen, die einen Schriftschnitt haben können (PLAN.md, P16) — alle außer den Flächen. */
export const STYLE_CLASSES = [
	...EDITOR_COLORS.filter((key) => key !== 'background'),
	...EXTRA_COLORS.filter((c) => c.syntax).map((c) => c.key)
];

/** Die Schriftschnitte in der Reihenfolge der Schalter (so versteht sie auch Monaco). */
export const FONT_STYLES = ['bold', 'italic', 'underline'];

/** CSS-Variablen der Oberfläche, die ein Theme setzen kann (shell.css). */
export const UI_KEYS = [
	'--bg', '--bg-alt', '--bg-raised', '--bg-hover', '--bg-active', '--border',
	'--fg', '--fg-dim', '--fg-disabled', '--accent', '--accent-fg', '--danger'
];

/** Vorgabe der Oberfläche für dunkle Themes — dieselben Werte wie `:root` in shell.css. */
export const UI_DARK = {
	'--bg': '#1e1e1e',
	'--bg-alt': '#252526',
	'--bg-raised': '#2d2d30',
	'--bg-hover': '#37373d',
	'--bg-active': '#094771',
	'--border': '#3c3c3c',
	'--fg': '#d4d4d4',
	'--fg-dim': '#9d9d9d',
	'--fg-disabled': '#6a6a6a',
	'--accent': '#0e639c',
	'--accent-fg': '#ffffff',
	'--danger': '#f14c4c'
};

/** Vorgabe der Oberfläche für helle Themes. */
export const UI_LIGHT = {
	'--bg': '#ffffff',
	'--bg-alt': '#f3f3f3',
	'--bg-raised': '#ffffff',
	'--bg-hover': '#e8e8e8',
	'--bg-active': '#0060c0',
	'--border': '#d4d4d4',
	'--fg': '#333333',
	'--fg-dim': '#6e6e6e',
	'--fg-disabled': '#aaaaaa',
	'--accent': '#007acc',
	'--accent-fg': '#ffffff',
	'--danger': '#e51400'
};

const RGB = /^#[0-9a-fA-F]{6}$/;
const RGBA = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/;
const ID = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

/**
 * @param {Array<any>} themes    Beiträge zu "themes"
 * @param {string | undefined} id  gewünschter Name (Einstellung `workbench.theme`)
 * @returns {any | null}
 */
export function resolveTheme(themes, id) {
	if (!Array.isArray(themes) || themes.length === 0) return null;
	// Später beigetragene Themes gewinnen bei gleicher id
	for (let i = themes.length - 1; i >= 0; i--) if (themes[i].id === id) return themes[i];
	return themes[0];
}

/**
 * Texte der Prüfmeldungen (Englisch). Die Erweiterung "themes" trägt sie in
 * die Texttabelle ein; wer `validateTheme` ohne `t` aufruft, bekommt sie so.
 */
export const THEME_PROBLEM_MESSAGES = {
	'theme.problem.noId': 'Theme without id',
	'theme.problem.badId': 'Theme "{id}": the id may only contain letters, digits, ".", "_" and "-"',
	'theme.problem.noEditor': 'Theme "{id}" has no editor colours',
	'theme.problem.color': 'Theme "{id}": colour "{name}" is missing or not #RRGGBB',
	'theme.problem.extraColor': 'Theme "{id}": colour "{name}" is not #RRGGBB or #RRGGBBAA',
	'theme.problem.uiType': 'Theme "{id}": "ui" is not an object',
	'theme.problem.uiKey': 'Theme "{id}": "{name}" is not a CSS variable',
	'theme.problem.uiColor': 'Theme "{id}": "{name}" is not #RRGGBB or #RRGGBBAA',
	'theme.problem.stylesType': 'Theme "{id}": "styles" is not an object',
	'theme.problem.style': 'Theme "{id}": the style of "{name}" may only contain bold, italic and underline',
	'theme.problem.json': '{file}: not valid JSON ({message})',
	'theme.problem.root': '{file}: the root is not an object'
};

const themeT = messageFormatter(THEME_PROBLEM_MESSAGES);

/**
 * Prüft ein Theme: id, die sieben Pflichtfarben (#RRGGBB), die freiwilligen
 * Farben (#RRGGBB oder #RRGGBBAA) und die Oberflächenfarben.
 * @param {any} theme
 * @param {(key: string, params?: object) => string} [t]  Übersetzung der Meldungen
 * @returns {string[]} Fehlermeldungen, leer wenn in Ordnung
 */
export function validateTheme(theme, t = themeT) {
	const problems = [];
	if (!theme || typeof theme.id !== 'string' || !theme.id) return [t('theme.problem.noId')];
	const id = theme.id;
	if (!ID.test(id)) return [t('theme.problem.badId', { id })];
	if (!theme.editor || typeof theme.editor !== 'object') return [t('theme.problem.noEditor', { id })];
	for (const name of EDITOR_COLORS) {
		if (!RGB.test(theme.editor[name] || '')) problems.push(t('theme.problem.color', { id, name }));
	}
	for (const { key } of EXTRA_COLORS) {
		const value = theme.editor[key];
		if (value !== undefined && !RGBA.test(String(value))) problems.push(t('theme.problem.extraColor', { id, name: key }));
	}
	if (theme.ui !== undefined) {
		if (!theme.ui || typeof theme.ui !== 'object') {
			problems.push(t('theme.problem.uiType', { id }));
		} else {
			for (const [key, value] of Object.entries(theme.ui)) {
				if (!/^--[a-z][a-z0-9-]*$/.test(key)) problems.push(t('theme.problem.uiKey', { id, name: key }));
				else if (!RGBA.test(String(value))) problems.push(t('theme.problem.uiColor', { id, name: key }));
			}
		}
	}
	if (theme.styles !== undefined) {
		if (!theme.styles || typeof theme.styles !== 'object' || Array.isArray(theme.styles)) {
			problems.push(t('theme.problem.stylesType', { id }));
		} else {
			// Unbekannte Klassen stören nicht (ein neueres Theme kennt vielleicht mehr),
			// unbekannte Wörter schon: "bolt" soll auffallen, nicht still verschwinden
			for (const [key, value] of Object.entries(theme.styles)) {
				if (STYLE_CLASSES.includes(key) && parseFontStyle(value) === null) problems.push(t('theme.problem.style', { id, name: key }));
			}
		}
	}
	return problems;
}

/**
 * Liest einen Schriftschnitt: "Italic bold" -> ['bold', 'italic'] (in der
 * Reihenfolge von FONT_STYLES, ohne Doppelte); "" oder "normal" -> [].
 * @param {unknown} value
 * @returns {string[] | null}  null, wenn es kein Schriftschnitt ist
 */
export function parseFontStyle(value) {
	if (typeof value !== 'string') return null;
	const words = value.trim().toLowerCase().split(/\s+/).filter(Boolean);
	if (words.length === 1 && words[0] === 'normal') return [];
	if (words.some((w) => !FONT_STYLES.includes(w))) return null;
	return FONT_STYLES.filter((w) => words.includes(w));
}

/**
 * Die Schriftschnitte eines gültigen Themes, aufgeräumt: nur bekannte Klassen,
 * nur gesetzte Schnitte, Wörter in fester Reihenfolge. Altes Theme -> {}.
 * @returns {Record<string, string>}
 */
export function completeStyles(theme) {
	const out = {};
	const styles = theme && theme.styles;
	if (!styles || typeof styles !== 'object') return out;
	for (const key of STYLE_CLASSES) {
		const words = parseFontStyle(styles[key]);
		if (words && words.length) out[key] = words.join(' ');
	}
	return out;
}

/**
 * Alle Farbklassen des Editors: die gesetzten, der Rest abgeleitet.
 * @param {Record<string, string>} editor  die Editorfarben eines gültigen Themes
 * @returns {Record<string, string>}
 */
export function completeEditorColors(editor) {
	const out = {};
	for (const name of EDITOR_COLORS) out[name] = editor[name];
	for (const { key, from, alpha } of EXTRA_COLORS) {
		out[key] = editor[key] || (alpha ? `${editor[from]}${alpha}` : editor[from]);
	}
	return out;
}

/**
 * Die Oberflächenfarben eines Themes, vollständig.
 * @returns {Record<string, string>}
 */
export function completeUi(theme) {
	const base = theme && theme.dark === false ? UI_LIGHT : UI_DARK;
	return { ...base, ...((theme && theme.ui) || {}) };
}

// ---- Theme-Dateien ----------------------------------------------------------
//
// Eine Theme-Datei ist JSON in der Form oben, mit einer Formatversion:
//
//   { "format": 1, "id": "mein-theme", "label": "Mein Theme", "dark": true,
//     "editor": { ... }, "ui": { ... } }
//
// `id` fehlt? Dann gilt der Dateiname. `label` fehlt? Dann die id.

export const THEME_FILE_FORMAT = 1;

/** Aus einem Namen eine id/einen Dateinamen machen: "Mein Theme!" -> "mein-theme". */
export function slugify(name) {
	const slug = String(name || '')
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[̀-ͯ]/g, '')
		.replace(/ß/g, 'ss')
		.replace(/[^a-z0-9._-]+/g, '-')
		.replace(/^[^a-z0-9]+|-+$/g, '');
	return slug || 'theme';
}

/**
 * Liest eine Theme-Datei. Wirft nie.
 * @param {string} text
 * @param {string} [file]  Dateiname, liefert die id, wenn die Datei keine hat
 * @param {(key: string, params?: object) => string} [t]  Übersetzung der Meldungen
 * @returns {{ theme?: any, problems: string[] }}
 */
export function parseThemeFile(text, file = '', t = themeT) {
	let raw;
	try {
		raw = JSON.parse(String(text));
	} catch (err) {
		return { problems: [t('theme.problem.json', { file: file || 'Theme', message: err.message })] };
	}
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { problems: [t('theme.problem.root', { file: file || 'Theme' })] };
	// Ein neueres `format` wird nicht abgewiesen: gelesen wird, was wir verstehen,
	// und die Prüfung unten sagt, ob das für ein Theme reicht.
	const id = typeof raw.id === 'string' && raw.id ? raw.id : file.replace(/\.json$/i, '');
	const theme = {
		id,
		label: typeof raw.label === 'string' && raw.label ? raw.label : id,
		dark: raw.dark !== false,
		editor: raw.editor && typeof raw.editor === 'object' ? { ...raw.editor } : raw.editor
	};
	if (raw.ui !== undefined) theme.ui = raw.ui && typeof raw.ui === 'object' ? { ...raw.ui } : raw.ui;
	if (raw.monaco && typeof raw.monaco === 'object') theme.monaco = { ...raw.monaco };
	if (raw.styles !== undefined) theme.styles = raw.styles && typeof raw.styles === 'object' ? { ...raw.styles } : raw.styles;
	const problems = validateTheme(theme, t).map((p) => (file ? `${file}: ${p}` : p));
	return problems.length ? { problems } : { theme, problems: [] };
}

/**
 * Text einer Theme-Datei. Nur die Felder des Formats — Herkunft, Datei und
 * was die IDE sonst anhängt, gehören nicht hinein.
 */
export function serializeTheme(theme) {
	const out = { format: THEME_FILE_FORMAT, id: theme.id, label: theme.label || theme.id, dark: theme.dark !== false, editor: {} };
	for (const key of ALL_EDITOR_COLORS) if (theme.editor && theme.editor[key]) out.editor[key] = theme.editor[key];
	if (theme.ui && Object.keys(theme.ui).length) out.ui = { ...theme.ui };
	const styles = completeStyles(theme);
	if (Object.keys(styles).length) out.styles = styles;
	if (theme.monaco && Object.keys(theme.monaco).length) out.monaco = { ...theme.monaco };
	return JSON.stringify(out, null, '\t') + '\n';
}

/**
 * Übersetzt ein Theme in die Form, die `monaco.editor.defineTheme` erwartet.
 * Rein — Monaco selbst kommt nicht vor, damit es sich ohne Editor prüfen lässt.
 *
 * Token-Namen kommen von der Sprache "blitz3d" (language-blitz): `command`,
 * `label`, `operator` aus der Färbung, `userFunction`, `userType`,
 * `userConstant` aus den semantischen Token (eigene Funktionen, Types,
 * Konstanten der Datei). `type.identifier` bleibt für ältere Färbungen.
 *
 * Jede Regel trägt ihren Schriftschnitt ausdrücklich (`fontStyle: ''` heißt
 * normal), sonst erbten alle Klassen den Schnitt von "Normaler Text". Monaco
 * wendet dieselben Regeln auch auf die semantischen Token an.
 */
export function themeToMonaco(theme) {
	const c = completeEditorColors(theme.editor);
	const s = completeStyles(theme);
	const hex = (color) => color.replace('#', '').slice(0, 6);
	const rule = (token, cls) => ({ token, foreground: hex(c[cls]), fontStyle: s[cls] || '' });
	return {
		base: theme.dark === false ? 'vs' : 'vs-dark',
		inherit: false,
		rules: [
			rule('', 'default'),
			rule('source', 'default'),
			rule('operator', 'operator'),
			rule('delimiter', 'operator'),
			rule('identifier', 'identifier'),
			rule('keyword', 'keyword'),
			rule('command', 'command'),
			rule('type.identifier', 'command'),
			rule('label', 'label'),
			rule('comment', 'comment'),
			rule('string', 'string'),
			rule('number', 'number'),
			rule('userFunction', 'function'),
			rule('userType', 'type'),
			rule('userConstant', 'constant'),
			rule('userLabel', 'label')
		],
		colors: {
			'editor.background': c.background,
			'editor.foreground': c.default,
			'editorCursor.foreground': c.cursor,
			'editorLineNumber.foreground': c.lineNumber,
			'editorLineNumber.activeForeground': c.lineNumberActive,
			'editor.selectionBackground': c.selection,
			'editor.inactiveSelectionBackground': c.selection.length === 9 ? `${c.selection.slice(0, 7)}25` : `${c.selection}25`,
			'editor.lineHighlightBackground': c.lineHighlight,
			'editorIndentGuide.background1': c.indentGuide,
			'editorGutter.background': c.background,
			...(theme.monaco || {})
		}
	};
}
