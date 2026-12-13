// Artikel der Hilfe lesen und prüfen (ide/help/SCHEMA.md): Front Matter,
// Pflichtfelder, Rumpf. Keine Abhängigkeiten, keine Dateizugriffe außer über
// die übergebenen Funktionen — so lässt es sich ohne Dateisystem testen.

'use strict';

const { renderMarkdown } = require('./markdown');

const KINDS = new Set(['command', 'keyword', 'constant', 'topic', 'tutorial', 'page']);
const SYMBOL_KINDS = new Set(['command', 'keyword', 'constant']);
const COMPAT = new Set(['original', 'extended', 'changed', 'new']);
const KEYS = new Set(['id', 'kind', 'title', 'symbol', 'category', 'summary', 'plugin', 'compat', 'since', 'see', 'example', 'samples', 'aliases']);
const LIST_KEYS = new Set(['see', 'samples', 'aliases']);
const ID_RE = /^[a-z][a-z0-9]*(\.[a-z0-9][a-z0-9_-]*)+$/;
const SUMMARY_MAX = 160;

/**
 * Front Matter: zwei Zeilen "---", dazwischen "key: value", Listen als [a, b].
 * @param {string} text
 * @returns {{ data: Record<string, any>, body: string, bodyLine: number, errors: Array<{ line: number, message: string }> }}
 */
function parseFrontMatter(text) {
	const lines = String(text).replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n');
	const errors = [];
	const data = {};
	if (lines[0] !== '---') {
		errors.push({ line: 1, message: 'front matter missing: the file must start with ---' });
		return { data, body: lines.join('\n'), bodyLine: 1, errors };
	}
	let i = 1;
	for (; i < lines.length && lines[i] !== '---'; i++) {
		const l = lines[i];
		if (/^\s*$/.test(l)) continue;
		const m = /^([a-z]+):\s*(.*)$/.exec(l);
		if (!m) {
			errors.push({ line: i + 1, message: `front matter line is not "key: value": ${l}` });
			continue;
		}
		const [, key, raw] = m;
		if (!KEYS.has(key)) errors.push({ line: i + 1, message: `unknown key "${key}"` });
		if (key in data) errors.push({ line: i + 1, message: `key "${key}" given twice` });
		let value = raw.trim();
		if (LIST_KEYS.has(key)) {
			const lm = /^\[(.*)\]$/.exec(value);
			if (!lm) {
				errors.push({ line: i + 1, message: `"${key}" must be a list: [a, b]` });
				value = [];
			} else {
				value = lm[1].split(',').map((s) => unquote(s.trim())).filter(Boolean);
			}
		} else {
			value = unquote(value);
		}
		data[key] = value;
	}
	if (i >= lines.length) {
		errors.push({ line: 1, message: 'front matter is not closed with ---' });
		return { data, body: '', bodyLine: lines.length, errors };
	}
	return { data, body: lines.slice(i + 1).join('\n'), bodyLine: i + 2, errors };
}

function unquote(s) {
	const m = /^"(.*)"$|^'(.*)'$/.exec(s);
	return m ? (m[1] ?? m[2]) : s;
}

/**
 * Ein Artikel: Front Matter prüfen, Rumpf rendern.
 * @param {string} text
 * @param {{ file: string, lang: string }} where
 */
function readArticle(text, { file, lang }) {
	const fm = parseFrontMatter(text);
	const errors = fm.errors.map((e) => ({ file, ...e }));
	const warnings = [];
	const d = fm.data;
	const err = (message, line = 1) => errors.push({ file, line, message });

	for (const key of ['id', 'kind', 'title', 'summary']) if (!d[key]) err(`missing required key "${key}"`);
	if (d.id && !ID_RE.test(d.id)) err(`invalid id "${d.id}" (lower case, parts separated by dots)`);
	if (d.kind && !KINDS.has(d.kind)) err(`invalid kind "${d.kind}"`);
	if (SYMBOL_KINDS.has(d.kind)) {
		if (!d.symbol) err(`kind "${d.kind}" needs "symbol"`);
		else if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(d.symbol)) err(`invalid symbol "${d.symbol}" (no type sign, no spaces)`);
		if (d.symbol && d.title && d.title !== d.symbol) err(`title "${d.title}" must equal symbol "${d.symbol}"`);
	} else if (d.symbol) {
		err(`kind "${d.kind}" has no symbol`);
	}
	if (d.kind && d.kind !== 'page' && !d.category) err('missing required key "category"');
	if (d.category && !/^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(d.category)) err(`invalid category "${d.category}" (lower case, / between levels)`);
	if (d.summary && d.summary.length > SUMMARY_MAX) err(`summary is longer than ${SUMMARY_MAX} characters`);
	if (d.compat && !COMPAT.has(d.compat)) err(`invalid compat "${d.compat}" (original, extended, changed, new)`);
	if (d.since && !/^\d+\.\d+\.\d+$/.test(d.since)) err(`invalid since "${d.since}" (a version like 0.8.0)`);
	if (d.plugin && !/^[a-z0-9_-]+$/.test(d.plugin)) err(`invalid plugin "${d.plugin}"`);
	for (const id of d.see || []) if (!ID_RE.test(id)) err(`invalid id in see: "${id}"`);

	const md = renderMarkdown(fm.body, { line: fm.bodyLine });
	for (const e of md.errors) errors.push({ file, ...e });
	if (d.compat && d.compat !== 'original' && !md.headings.some((h) => h.anchor === 'differences-to-blitz3d')) {
		warnings.push({ file, line: 1, message: `compat "${d.compat}" without "## Differences to Blitz3D"` });
	}

	return {
		lang,
		file,
		data: { see: [], samples: [], aliases: [], ...d },
		html: md.html,
		headings: md.headings,
		links: md.links,
		errors,
		warnings
	};
}

module.exports = { parseFrontMatter, readArticle, ID_RE, KINDS, SYMBOL_KINDS };
