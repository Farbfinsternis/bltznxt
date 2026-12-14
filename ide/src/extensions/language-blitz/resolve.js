// Welches Symbol steht an einer Stelle (HELP_PLAN.md, H2)? Gemeinsame Grundlage
// für F1, Hover und Statuszeile.
//
// Rein (kein Monaco), damit es sich mit `node --test` prüfen lässt. Blitz
// unterscheidet Groß-/Kleinschreibung nicht; verglichen wird klein.
//
// Eigene Namen gehen vor: eine eigene Funktion, eine Variable, ein Feld oder
// ein Type bekommt nie die Seite eines gleichnamigen Befehls. Nur wo der Name
// wie ein Befehl benutzt wird (am Anfang einer Anweisung oder mit Klammer
// dahinter), gilt der Befehl.

import { codeOf, functionAt, functionSignature, mergePrograms } from './intel.js';

const WORD = /[A-Za-z_][A-Za-z0-9_]*[%#$]?/g;

/** Wörter, nach denen ein Type-Name steht */
const TYPE_AFTER = new Set(['new', 'each', 'first', 'last']);
/** Wörter, nach denen ein Label steht */
const LABEL_AFTER = new Set(['goto', 'gosub', 'restore']);

/**
 * @typedef {{
 *   kind: 'command'|'keyword'|'constant'|'function'|'type'|'variable'|'field'|'label'|'unknown'|'none',
 *   name: string, word: string,
 *   range: { lineNumber: number, startColumn: number, endColumn: number } | null,
 *   source: 'builtin'|'plugin'|'user'|null, plugin: string|null,
 *   signature: string|null, help: string|null,
 *   displaySignature: string|null,   Statuszeile/Hover: "LoadMesh ( file$[,parent] )" oder "Text x,y,s$"
 *   value?: string,                  bei Konstanten der Plugins
 *   line?: number,
 *   reason?: 'comment'|'string'|'whitespace'
 * }} Resolution
 */

const none = (reason) => ({ kind: 'none', name: '', word: '', range: null, source: null, plugin: null, signature: null, help: null, displaySignature: null, reason });

/**
 * @param {{
 *   line: string,             Text der Zeile
 *   lineNumber: number,       1-basiert
 *   column: number,           1-basiert, wie Monaco (Cursor vor dem Zeichen an column)
 *   program?: any,            scanProgram der Datei selbst (Locals, Funktion an der Zeile)
 *   programs?: any[],         weitere Scans (Includes, andere offene Dateien)
 *   commands?: Array<{ name: string, signature?: string, plugin?: string, help?: string }>,
 *   keywords?: string[],
 *   constants?: Array<{ name: string, value?: string, plugin?: string }>
 * }} at
 * @returns {Resolution}
 */
export function resolveSymbol({ line, lineNumber, column, program = null, programs = [], commands = [], keywords = [], constants = [] }) {
	const text = String(line);
	const idx = column - 1;
	const code = codeOf(text);

	// Kommentar: alles ab dem ersten ";" außerhalb einer Zeichenkette
	if (code.length < text.length && idx >= code.length) return none('comment');
	// Zeichenkette: ungerade Zahl von Anführungszeichen vor der Stelle
	if (((code.slice(0, Math.max(0, idx)).match(/"/g) || []).length % 2 === 1)) return none('string');

	// Das Wort an der Stelle, auch direkt dahinter (Cursor nach dem Tippen)
	let hit = null;
	for (const m of code.matchAll(WORD)) {
		const start = m.index;
		const end = start + m[0].length;
		if (idx >= start && idx <= end) {
			// Liegt der Cursor genau zwischen zwei Wörtern, gewinnt das rechte
			hit = { word: m[0], start, end };
			if (idx < end) break;
		}
	}
	if (!hit) return none('whitespace');
	// Teil einer Zahl: "e5" in 1e5, "FF" in $FF (ein Bezeichner schlösse die Ziffer davor ein)
	const prev = code[hit.start - 1] || '';
	if (/[0-9$]/.test(prev) || (prev === '.' && /\d/.test(code[hit.start - 2] || ''))) return none('whitespace');

	const word = hit.word;
	const name = word.replace(/[%#$]$/, '');
	const key = name.toLowerCase();
	const range = { lineNumber, startColumn: hit.start + 1, endColumn: hit.end + 1 };
	const base = { word, range, source: null, plugin: null, signature: null, help: null, displaySignature: null };
	const before = code.slice(0, hit.start);
	const after = code.slice(hit.end);
	const prevChar = before.trimEnd().slice(-1);
	const prevWord = (/([A-Za-z_][A-Za-z0-9_]*)\s*$/.exec(before) || [])[1]?.toLowerCase() || '';
	const stmtStart = /(^|:)\s*$/.test(before);
	const callLike = /^\s*\(/.test(after) || (stmtStart && !/^\s*(=|\\|\.|\()/.test(after));

	const merged = mergePrograms([program, ...programs].filter(Boolean));
	const find = (list) => (list || []).find((e) => e.name.toLowerCase() === key) || null;

	// Zusammenhang vor dem Namen
	if (prevChar === '\\' || prevWord === 'field') return { ...base, kind: 'field', name, source: 'user' };
	if (/^\s*\.\s*$/.test(before)) {
		const label = find(merged.labels);
		return { ...base, kind: 'label', name: label ? label.name : name, source: 'user', ...(label ? { line: label.line } : {}) };
	}
	if (prevChar === '.' || prevWord === 'type' || TYPE_AFTER.has(prevWord)) {
		const type = find(merged.types);
		return { ...base, kind: 'type', name: type ? type.name : name, source: 'user', ...(type ? { line: type.line } : {}) };
	}
	if (LABEL_AFTER.has(prevWord)) {
		const label = find(merged.labels);
		return { ...base, kind: 'label', name: label ? label.name : name, source: 'user', ...(label ? { line: label.line } : {}) };
	}

	// Eigene Funktion: Blitz erlaubt keine gleichnamige mit einem Befehl, sie geht trotzdem vor
	const fn = find(merged.functions);
	if (fn) return { ...base, kind: 'function', name: fn.name, source: 'user', line: fn.line, displaySignature: 'Function ' + functionSignature(fn) };

	const keyword = keywords.find((k) => k.toLowerCase() === key);
	const command = commands.find((c) => c.name.toLowerCase() === key);

	// Eigene Variablen und Konstanten: im Gültigkeitsbereich der Zeile
	const scope = program ? functionAt(program, lineNumber) : null;
	const own =
		(scope && (find(scope.params) || find(scope.locals))) ||
		(!scope && program && find(program.mainVars)) ||
		find(merged.globals) ||
		find(merged.arrays) ||
		find(merged.constants);
	// Klammern gehören auch zu Dim-Feldern, selbst am Anweisungsanfang.
	const indexed = /^\s*\(/.test(after) && find(merged.arrays);
	if (indexed) return { ...base, kind: 'variable', name: indexed.name, source: 'user', line: indexed.line };
	if (own && !(command && callLike) && !keyword) {
		const kind = merged.constants.includes(own) ? 'constant' : 'variable';
		return { ...base, kind, name: own.name, source: 'user', ...(own.line ? { line: own.line } : {}) };
	}

	if (keyword) return { ...base, kind: 'keyword', name: keyword, source: 'builtin', displaySignature: keyword };
	if (command) {
		const r = {
			...base,
			kind: 'command',
			name: command.name,
			source: command.plugin ? 'plugin' : 'builtin',
			plugin: command.plugin || null,
			signature: command.signature ?? null,
			help: command.help || null
		};
		return { ...r, displaySignature: signatureLine(r, command) };
	}
	const constant = constants.find((k) => k.name.toLowerCase() === key);
	if (constant) {
		const value = constant.value === undefined ? null : String(constant.value);
		return { ...base, kind: 'constant', name: constant.name, source: constant.plugin ? 'plugin' : 'builtin', plugin: constant.plugin || null, ...(value === null ? {} : { value }), displaySignature: value === null ? constant.name : `Const ${constant.name} = ${value}` };
	}

	return { ...base, kind: 'unknown', name };
}

/**
 * Text für Statuszeile und Hover: "LoadMesh ( file$[,parent] )" bzw. "Text x,y,s$"
 * wie in der Vervollständigung.
 * @param {{ name: string, signature?: string|null }} r
 * @param {{ call?: boolean }} [command]  aus der Befehlsliste: liefert einen Wert?
 */
export function signatureLine(r, command) {
	const sig = (r.signature || '').trim();
	if (command && command.call) return `${r.name} ( ${sig} )`.replace('(  )', '()');
	return sig ? `${r.name} ${sig}` : r.name;
}

/**
 * Inhalt des Hovers (Markdown-Abschnitte) oder null. Dieselbe Kurzbeschreibung
 * wie Statuszeile und Vorschläge: aus dem Hilfe-Index, sonst die Kurzhilfe des
 * Plugins. Variablen und Felder bekommen keinen: dort zeigt der Debugger Werte.
 * Ein Schlüsselwort nur, wenn es dazu einen Artikel gibt (sonst stört es bei
 * jedem If).
 *
 * @param {Resolution} r
 * @param {{ summary?: string|null, hint?: string }} [extra]  hint: z. B. "F1: Help", nur mit Artikel
 * @returns {string[] | null}
 */
export function hoverParts(r, { summary = null, hint = '' } = {}) {
	if (!r || !r.displaySignature) return null;
	if (r.kind === 'keyword' && !summary) return null;
	if (!['command', 'keyword', 'constant', 'function'].includes(r.kind)) return null;
	const parts = ['```blitz3d\n' + r.displaySignature + '\n```'];
	const text = summary || r.help;
	if (text) parts.push(escapeMarkdown(text));
	if (r.plugin) parts.push(`Plugin ${escapeMarkdown(r.plugin)}`);
	if (summary && hint) parts.push(`*${escapeMarkdown(hint)}*`);
	return parts;
}

/** Text aus Index oder Plugin wörtlich zeigen, nicht als Markdown deuten. */
function escapeMarkdown(s) {
	return String(s).replace(/[\\`*_{}[\]()#+\-.!<>|]/g, '\\$&');
}
