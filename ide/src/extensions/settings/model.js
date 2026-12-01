// Reine Logik der Einstellungsseite — ohne DOM, mit `node --test` prüfbar.

import {
	EDITOR_COLORS, EXTRA_COLORS, FONT_STYLES, STYLE_CLASSES, UI_KEYS, completeEditorColors, completeStyles, completeUi
} from '../../core/themes.js';

/** Einstellungen, die die Seite selbst darstellt und nicht in der allgemeinen Liste. */
export const OWN_KEYS = new Set(['workbench.theme']);

/** Reihenfolge der Gruppen; unbekannte kommen alphabetisch dahinter. */
const GROUP_ORDER = ['editor', 'workbench', 'program', 'build', 'files', 'explorer', 'toolchain'];

/**
 * Teilt Einstellungsschlüssel nach dem Teil vor dem ersten Punkt in Gruppen.
 * @param {string[]} keys
 * @returns {Array<{ group: string, keys: string[] }>}
 */
export function groupSettings(keys) {
	const groups = new Map();
	for (const key of keys) {
		if (OWN_KEYS.has(key)) continue;
		const group = key.includes('.') ? key.slice(0, key.indexOf('.')) : 'other';
		if (!groups.has(group)) groups.set(group, []);
		groups.get(group).push(key);
	}
	const rank = (g) => {
		const i = GROUP_ORDER.indexOf(g);
		return i < 0 ? GROUP_ORDER.length : i;
	};
	return [...groups.entries()]
		.map(([group, list]) => ({ group, keys: list.sort() }))
		.sort((a, b) => rank(a.group) - rank(b.group) || a.group.localeCompare(b.group));
}

/**
 * Die Farbzeilen der Theme-Seite in drei Blöcken. `optional`: darf fehlen
 * und wird dann abgeleitet; `scope` sagt, wo die Farbe im Theme steht.
 */
export const COLOR_SECTIONS = [
	{
		id: 'syntax',
		rows: [
			...['default', 'identifier', 'keyword', 'comment', 'string', 'number'].map((key) => ({ key, scope: 'editor', optional: false })),
			...EXTRA_COLORS.filter((c) => c.syntax).map((c) => ({ key: c.key, scope: 'editor', optional: true }))
		]
	},
	{
		id: 'surface',
		rows: [
			{ key: 'background', scope: 'editor', optional: false },
			...EXTRA_COLORS.filter((c) => !c.syntax).map((c) => ({ key: c.key, scope: 'editor', optional: true }))
		]
	},
	{
		id: 'ui',
		rows: UI_KEYS.map((key) => ({ key, scope: 'ui', optional: true }))
	}
];

/** Wert einer Farbzeile, wie er wirkt (gesetzt oder abgeleitet). */
export function effectiveColor(theme, row) {
	if (row.scope === 'ui') return completeUi(theme)[row.key];
	return completeEditorColors(theme.editor)[row.key];
}

/** Ist die Farbe im Theme ausdrücklich gesetzt? */
export function isSet(theme, row) {
	const holder = row.scope === 'ui' ? theme.ui : theme.editor;
	return Boolean(holder && holder[row.key]);
}

/**
 * Ein neues Theme mit einer geänderten (oder entfernten, `value` = null) Farbe.
 * Pflichtfarben lassen sich nicht entfernen.
 */
export function withColor(theme, row, value) {
	const next = { ...theme, editor: { ...theme.editor }, ui: { ...(theme.ui || {}) } };
	const holder = row.scope === 'ui' ? next.ui : next.editor;
	if (value === null) {
		if (row.scope === 'editor' && EDITOR_COLORS.includes(row.key)) return theme;
		delete holder[row.key];
	} else {
		holder[row.key] = value;
	}
	if (!Object.keys(next.ui).length) delete next.ui;
	return next;
}

/** Hat die Zeile Schalter für den Schriftschnitt? (nur Textklassen, keine Flächen) */
export function hasStyle(row) {
	return row.scope === 'editor' && STYLE_CLASSES.includes(row.key);
}

/** Ist der Schriftschnitt (`bold`, `italic`, `underline`) für die Zeile an? */
export function styleOn(theme, row, style) {
	return (completeStyles(theme)[row.key] || '').split(' ').includes(style);
}

/**
 * Ein neues Theme mit ein- oder ausgeschaltetem Schriftschnitt. Ist danach
 * nichts mehr gesetzt, verschwindet `styles` ganz — das Theme sieht dann aus
 * wie eines von vor P16.
 */
export function withStyle(theme, row, style, on) {
	if (!hasStyle(row) || !FONT_STYLES.includes(style)) return theme;
	const styles = completeStyles(theme);
	const words = new Set((styles[row.key] || '').split(' ').filter(Boolean));
	if (on) words.add(style);
	else words.delete(style);
	const value = FONT_STYLES.filter((w) => words.has(w)).join(' ');
	if (value) styles[row.key] = value;
	else delete styles[row.key];
	const next = { ...theme, editor: { ...theme.editor } };
	if (Object.keys(styles).length) next.styles = styles;
	else delete next.styles;
	return next;
}

/**
 * Kopie eines Themes als eigenes: neue id, neuer Name, ohne Herkunftsangaben.
 * @param {any} theme
 * @param {{ id: string, label: string }} names
 */
export function copyTheme(theme, { id, label }) {
	const copy = { id, label, dark: theme.dark !== false, editor: { ...theme.editor } };
	if (theme.ui && Object.keys(theme.ui).length) copy.ui = { ...theme.ui };
	if (theme.styles && Object.keys(theme.styles).length) copy.styles = { ...theme.styles };
	if (theme.monaco && Object.keys(theme.monaco).length) copy.monaco = { ...theme.monaco };
	return copy;
}

/** "#abc" / "abc" / "#AABBCC" / "#aabbcc80" -> "#aabbcc[80]" oder null. */
export function normalizeHex(text, { alpha = true } = {}) {
	let s = String(text || '').trim().toLowerCase();
	if (!s.startsWith('#')) s = '#' + s;
	if (/^#[0-9a-f]{3}$/.test(s)) s = '#' + [...s.slice(1)].map((c) => c + c).join('');
	if (/^#[0-9a-f]{6}$/.test(s)) return s;
	if (alpha && /^#[0-9a-f]{8}$/.test(s)) return s;
	return null;
}

/** Ein festes Beispielprogramm für die Vorschau: jede Farbklasse kommt vor. */
export const PREVIEW_SOURCE = [
	'; BLTZNXT - preview of all colour classes',
	'Const SPEED# = 2.5, MAX_BALLS = 16',
	'',
	'Type Ball',
	'  Field x#, y#, dx#',
	'End Type',
	'',
	'Function Move(b.Ball)',
	'  b\\x = b\\x + b\\dx * SPEED',
	'  If b\\x > 640 Then b\\dx = -b\\dx',
	'End Function',
	'',
	'Graphics 640, 480, 0, 2',
	'SetBuffer BackBuffer()',
	'For i = 1 To MAX_BALLS',
	'  b.Ball = New Ball : b\\dx = Rnd(1, 3)',
	'Next',
	'.mainloop',
	'For b.Ball = Each Ball : Move(b) : Next',
	'Text 10, 10, "Balls: " + MAX_BALLS',
	'Flip : If Not KeyHit(1) Goto mainloop',
	'End'
].join('\n');
