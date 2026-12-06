// IntelliSense für Blitz3D (PLAN.md, P13): was an einer Stelle passt.
//
// Rein (kein Monaco), damit es sich mit `node --test` prüfen lässt. Drei Teile:
//
//   scanProgram(text)        Deklarationen und Variablen eines Quelltexts
//   completionContext(...)   was an der Cursorstelle erwartet wird (Felder nach
//                            `\`, Types nach `New`, Labels nach `Goto`, ...)
//   callAt(lineBefore)       in welchem Aufruf der Cursor steht, welcher Parameter
//
// Wie die Färbung (semantic.js) liest der Scanner zeilenweise und tolerant:
// ein Fehler im Rest der Datei stört die Vorschläge nicht. Blitz unterscheidet
// Groß-/Kleinschreibung nicht; verglichen wird klein, angezeigt wie deklariert.

const SUFFIX = /[%#$!]/;
const NAME = '[A-Za-z_]\\w*';

/** Schlüsselwörter, die am Anfang einer Anweisung nie eine Variable sind. */
const STATEMENT_KEYWORDS = new Set([
	'if', 'then', 'else', 'elseif', 'endif', 'end', 'while', 'wend', 'for', 'to', 'next', 'step', 'each', 'repeat',
	'until', 'forever', 'exit', 'global', 'local', 'const', 'dim', 'select', 'case', 'default', 'type', 'field',
	'function', 'return', 'new', 'delete', 'insert', 'data', 'read', 'restore', 'goto', 'gosub', 'include',
	'and', 'or', 'xor', 'not', 'mod', 'shl', 'shr', 'sar', 'true', 'false', 'null', 'pi', 'first', 'last',
	'before', 'after', 'str', 'int', 'float', 'handle', 'object'
]);

/** Der Code einer Zeile ohne Kommentar; Zeichenketten durch Leerzeichen ersetzt (Spalten bleiben). */
export function codeOf(line) {
	let out = '';
	let inString = false;
	for (const c of line) {
		if (inString) {
			out += c === '"' ? '"' : ' ';
			if (c === '"') inString = false;
		} else if (c === '"') {
			inString = true;
			out += '"';
		} else if (c === ';') {
			break;
		} else {
			out += c;
		}
	}
	return out;
}

/**
 * Teilt eine Codezeile an `:` in Anweisungen (Zeichenketten sind schon leer).
 * `raw` ist derselbe Abschnitt aus der Originalzeile — codeOf hält die Spalten,
 * so bleiben Zeichenketten in Vorgabewerten lesbar.
 */
function statements(code, rawLine) {
	const out = [];
	let start = 0;
	for (const part of code.split(':')) {
		const lead = part.length - part.trimStart().length;
		const len = part.trim().length;
		out.push({ code: part.trim(), raw: rawLine.slice(start + lead, start + lead + len) });
		start += part.length + 1;
	}
	return out;
}

/**
 * Wie splitTop, aber getrennt an den Kommas im Code und zurückgegeben aus dem
 * Originaltext an denselben Stellen (Kommas in Zeichenketten trennen nicht).
 */
function splitAt(code, raw) {
	const parts = [];
	let depth = 0;
	let start = 0;
	for (let i = 0; i < code.length; i++) {
		const ch = code[i];
		if (ch === '(' || ch === '[') depth++;
		if (ch === ')' || ch === ']') depth--;
		if (ch === ',' && depth === 0) {
			parts.push(raw.slice(start, i));
			start = i + 1;
		}
	}
	parts.push(raw.slice(start));
	return parts.map((p) => p.trim()).filter(Boolean);
}

/** Liste an Kommas auf oberster Klammerebene trennen. */
function splitTop(text) {
	const parts = [];
	let depth = 0;
	let cur = '';
	for (const ch of text) {
		if (ch === '(' || ch === '[') depth++;
		if (ch === ')' || ch === ']') depth--;
		if (ch === ',' && depth === 0) {
			parts.push(cur);
			cur = '';
		} else cur += ch;
	}
	parts.push(cur);
	return parts.map((p) => p.trim()).filter(Boolean);
}

/**
 * "x#", "b.Ball", "name$ = \"a\"", "n = 3" -> { name, suffix, type, def }
 * @returns {{ name: string, suffix: string, type: string, def: string } | null}
 */
function parseVar(text) {
	const m = new RegExp(`^(${NAME})([%#$!])?(?:\\s*\\.\\s*(${NAME}))?\\s*(?:=\\s*(.*))?$`).exec(text.trim());
	if (!m) return null;
	return { name: m[1], suffix: m[2] || '', type: m[3] || '', def: (m[4] || '').trim() };
}

/** Einen Eintrag nur einmal je Name (klein) aufnehmen; der erste gewinnt. */
function addOnce(list, seen, entry) {
	const key = entry.name.toLowerCase();
	if (seen.has(key)) {
		// Ein späterer Treffer darf den Type nachtragen (`b = New Ball` nach `Local b.Ball`)
		const old = list.find((e) => e.name.toLowerCase() === key);
		if (old && !old.type && entry.type) old.type = entry.type;
		return;
	}
	seen.add(key);
	list.push(entry);
}

/**
 * @typedef {{ name: string, suffix: string, type: string, line: number, kind: string }} VarEntry
 * @typedef {{ name: string, suffix: string, type: string, def: string }} Param
 * @typedef {{ name: string, suffix: string, params: Param[], line: number, endLine: number,
 *             locals: VarEntry[] }} FunctionEntry
 * @typedef {{ name: string, line: number, fields: Array<{ name: string, suffix: string, type: string, line: number }> }} TypeEntry
 */

/**
 * Deklarationen und Variablen eines Quelltexts. Zeilen sind 1-basiert.
 * @param {string} text
 */
export function scanProgram(text) {
	const lines = String(text).split(/\r\n|\r|\n/);
	/** @type {FunctionEntry[]} */
	const functions = [];
	/** @type {TypeEntry[]} */
	const types = [];
	const constants = [];
	const globals = [];
	const arrays = [];
	const labels = [];
	const mainVars = [];
	const includes = [];
	const seen = { functions: new Set(), types: new Set(), constants: new Set(), globals: new Set(), arrays: new Set(), labels: new Set(), main: new Set() };

	/** @type {FunctionEntry | null} */
	let fn = null;
	let fnSeen = null;
	/** @type {TypeEntry | null} */
	let type = null;
	let typeSeen = null;

	const scopeVars = () => (fn ? fn.locals : mainVars);
	const scopeSeen = () => (fn ? fnSeen : seen.main);
	const addVar = (v, line, kind) => addOnce(scopeVars(), scopeSeen(), { name: v.name, suffix: v.suffix, type: v.type, line, kind });

	for (let i = 0; i < lines.length; i++) {
		const lineNo = i + 1;
		const raw = lines[i];
		const code = codeOf(raw);
		if (!code.trim()) continue;

		const inc = /^\s*Include\s+"([^"]*)"/i.exec(raw);
		if (inc) {
			includes.push(inc[1]);
			continue;
		}
		const label = /^\s*\.\s*([A-Za-z_]\w*)/.exec(code);
		if (label) {
			addOnce(labels, seen.labels, { name: label[1], line: lineNo });
			continue;
		}

		for (const { code: stmt, raw: stmtRaw } of statements(code, raw)) {
			if (!stmt) continue;
			let m;

			if ((m = new RegExp(`^Function\\s+(${NAME})([%#$!])?(?:\\s*\\.\\s*(${NAME}))?\\s*(?:\\((.*)\\))?`, 'i').exec(stmt))) {
				// Parameter aus dem Originaltext (Zeichenketten in Vorgaben); getrennt wird am Code
				const open = stmt.indexOf('(');
				const close = stmt.lastIndexOf(')');
				const end = close > open ? close : stmt.length;
				const params = open >= 0 ? splitAt(stmt.slice(open + 1, end), stmtRaw.slice(open + 1, end)).map(parseVar).filter(Boolean) : [];
				fn = { name: m[1], suffix: m[2] || '', returnType: m[3] || '', params, line: lineNo, endLine: lines.length, locals: [] };
				fnSeen = new Set();
				for (const p of params) addOnce(fn.locals, fnSeen, { name: p.name, suffix: p.suffix, type: p.type, line: lineNo, kind: 'param' });
				if (!seen.functions.has(m[1].toLowerCase())) {
					seen.functions.add(m[1].toLowerCase());
					functions.push(fn);
				}
				continue;
			}
			if (/^End\s*Function\b/i.test(stmt)) {
				if (fn) fn.endLine = lineNo;
				fn = null;
				continue;
			}
			if ((m = new RegExp(`^Type\\s+(${NAME})`, 'i').exec(stmt))) {
				type = { name: m[1], line: lineNo, fields: [] };
				typeSeen = new Set();
				if (!seen.types.has(m[1].toLowerCase())) {
					seen.types.add(m[1].toLowerCase());
					types.push(type);
				}
				continue;
			}
			if (/^End\s*Type\b/i.test(stmt)) {
				type = null;
				continue;
			}
			if (type && (m = /^Field\s+(.*)$/i.exec(stmt))) {
				for (const v of splitTop(m[1]).map(parseVar).filter(Boolean)) {
					addOnce(type.fields, typeSeen, { name: v.name, suffix: v.suffix, type: v.type, line: lineNo });
				}
				continue;
			}
			if ((m = /^Const\s+(.*)$/i.exec(stmt))) {
				for (const v of splitAt(m[1], stmtRaw.slice(stmt.length - m[1].length)).map(parseVar).filter(Boolean)) {
					addOnce(constants, seen.constants, { name: v.name, suffix: v.suffix, value: v.def, line: lineNo });
				}
				continue;
			}
			if ((m = /^Global\s+(.*)$/i.exec(stmt))) {
				for (const v of splitTop(m[1]).map(parseVar).filter(Boolean)) {
					addOnce(globals, seen.globals, { name: v.name, suffix: v.suffix, type: v.type, line: lineNo, kind: 'global' });
				}
				continue;
			}
			if ((m = /^Local\s+(.*)$/i.exec(stmt))) {
				for (const v of splitTop(m[1]).map(parseVar).filter(Boolean)) addVar(v, lineNo, 'local');
				continue;
			}
			if ((m = /^Dim\s+(.*)$/i.exec(stmt))) {
				for (const part of splitTop(m[1])) {
					const d = new RegExp(`^(${NAME})([%#$!])?(?:\\s*\\.\\s*(${NAME}))?\\s*\\((.*)\\)`).exec(part);
					if (d) addOnce(arrays, seen.arrays, { name: d[1], suffix: d[2] || '', type: d[3] || '', dims: splitTop(d[4]).length, line: lineNo });
				}
				continue;
			}
			// For i = 1 To 10 / For b.Ball = Each Ball
			if ((m = new RegExp(`^For\\s+(${NAME})([%#$!])?(?:\\s*\\.\\s*(${NAME}))?\\s*=`, 'i').exec(stmt))) {
				if (!isKnownGlobal(m[1])) addVar({ name: m[1], suffix: m[2] || '', type: m[3] || '' }, lineNo, 'var');
				continue;
			}
			// Zuweisung am Anfang der Anweisung: x = ..., name$ = ..., b.Ball = New Ball
			if ((m = new RegExp(`^(${NAME})([%#$!])?(?:\\s*\\.\\s*(${NAME}))?\\s*=(?!=)`).exec(stmt))) {
				if (!STATEMENT_KEYWORDS.has(m[1].toLowerCase()) && !isKnownGlobal(m[1])) {
					addVar({ name: m[1], suffix: m[2] || '', type: m[3] || '' }, lineNo, 'var');
				}
				continue;
			}
		}
	}
	return { functions, types, constants, globals, arrays, labels, mainVars, includes };

	function isKnownGlobal(name) {
		const key = name.toLowerCase();
		return seen.globals.has(key) || seen.constants.has(key) || seen.arrays.has(key);
	}
}

/** Mehrere Scans zusammenlegen (die Datei selbst zuerst, dann Includes und andere offene Dateien). */
export function mergePrograms(list) {
	const out = { functions: [], types: [], constants: [], globals: [], arrays: [], labels: [] };
	for (const key of Object.keys(out)) {
		const seenKeys = new Set();
		for (const p of list) {
			for (const e of p[key] || []) {
				const k = e.name.toLowerCase();
				if (seenKeys.has(k)) continue;
				seenKeys.add(k);
				out[key].push(e);
			}
		}
	}
	return out;
}

/** Die Funktion, in der eine Zeile steht (des eigenen Scans), oder null fürs Hauptprogramm. */
export function functionAt(program, line) {
	return program.functions.find((f) => line > f.line && line <= f.endLine) || null;
}

/**
 * Was an der Cursorstelle erwartet wird.
 * @param {string} lineBefore  Text der Zeile vor dem Cursor
 * @returns {{ kind: 'none' } | { kind: 'field', chain: string[] } | { kind: 'type' } | { kind: 'label' } | { kind: 'general' }}
 */
export function completionContext(lineBefore) {
	// In einer Zeichenkette oder einem Kommentar: nichts
	const code = codeOf(lineBefore);
	if (code.length < lineBefore.length) return { kind: 'none' }; // Kommentar
	if ((code.match(/"/g) || []).length % 2 === 1) return { kind: 'none' }; // offene Zeichenkette
	const stmt = code.slice(code.lastIndexOf(':') + 1);
	// Label-Deklaration am Zeilenanfang (.name)
	if (/^\s*\.\s*\w*$/.test(code)) return { kind: 'none' };
	// Name, der gerade deklariert wird: nichts vorschlagen
	if (/^\s*(function|type|field|global|local|const|dim)\s+\w*$/i.test(stmt)) return { kind: 'none' };
	if (/^\s*(function|type)\s+\w+.*$/i.test(stmt) && !/[=(]/.test(stmt)) return { kind: 'none' };
	// Feldzugriff: a\b\c\x
	let m = new RegExp(`(${NAME}[%#$!]?(?:\\s*\\\\\\s*${NAME}[%#$!]?)*)\\s*\\\\\\s*(\\w*)$`).exec(stmt);
	if (m) return { kind: 'field', chain: m[1].split('\\').map((s) => s.trim().replace(SUFFIX, '')) };
	// Types: New/Each/First/Last X, var.X, Function f.X, Field n.X
	if (/\b(new|each|first|last)\s+\w*$/i.test(stmt)) return { kind: 'type' };
	if (new RegExp(`(^|[^\\w.])${NAME}[%#$!]?\\s*\\.\\s*\\w*$`).test(stmt)) {
		// "3.5" ist keine Typangabe; Zahlen fängt NAME schon ab (muss mit Buchstabe beginnen)
		return { kind: 'type' };
	}
	if (/\b(goto|gosub|restore)\s+\w*$/i.test(stmt)) return { kind: 'label' };
	return { kind: 'general' };
}

/**
 * Der Type am Ende einer Feldkette: `b\pos\x` — b ist Ball, Ball.pos ist Vec, also Felder von Vec.
 * @param {string[]} chain   Namen ohne Kennzeichen, die Variable zuerst
 * @param {{ vars: Array<{ name: string, type: string }>, types: TypeEntry[] }} scope
 * @returns {TypeEntry | null}
 */
export function resolveFieldType(chain, { vars, types }) {
	const byName = (list, name) => list.find((e) => e.name.toLowerCase() === name.toLowerCase());
	const first = byName(vars, chain[0]);
	if (!first || !first.type) return null;
	let current = byName(types, first.type);
	for (const field of chain.slice(1)) {
		if (!current) return null;
		const f = byName(current.fields, field);
		if (!f || !f.type) return null;
		current = byName(types, f.type);
	}
	return current || null;
}

/**
 * Welcher Aufruf, welcher Parameter? `Text 10, 20, "a` -> { name: 'Text', active: 2, paren: false };
 * `x = Rnd(1, ` -> { name: 'Rnd', active: 1, paren: true }.
 * @param {string} lineBefore
 * @returns {{ name: string, active: number, paren: boolean } | null}
 */
export function callAt(lineBefore) {
	// Kommentar: keine Hilfe. Eine offene Zeichenkette als Argument stört nicht —
	// codeOf hat ihren Inhalt (samt Kommas) schon durch Leerzeichen ersetzt.
	const code = codeOf(lineBefore);
	if (code.length < lineBefore.length) return null;
	const stmt = code.slice(code.lastIndexOf(':') + 1);
	// Rückwärts die innerste offene Klammer suchen
	let depth = 0;
	let commas = 0;
	for (let i = stmt.length - 1; i >= 0; i--) {
		const c = stmt[i];
		if (c === ')' || c === ']') depth++;
		else if (c === '[') depth = Math.max(0, depth - 1);
		else if (c === '(') {
			if (depth === 0) {
				const m = new RegExp(`(${NAME})[%#$!]?\\s*$`).exec(stmt.slice(0, i));
				if (m && !STATEMENT_KEYWORDS.has(m[1].toLowerCase())) return { name: m[1], active: commas, paren: true };
				// Klammer eines Ausdrucks: weiter außen suchen, ihre Kommas zählen nicht
				commas = 0;
				continue;
			}
			depth--;
		} else if (c === ',' && depth === 0) commas++;
	}
	// Anweisung ohne Klammern: "Text 10, 20, ..." (Befehl am Anfang, danach Leerzeichen)
	const m = new RegExp(`^\\s*(${NAME})[%#$!]?\\s+(?!=)(.*)$`).exec(stmt);
	if (m && !STATEMENT_KEYWORDS.has(m[1].toLowerCase())) {
		return { name: m[1], active: splitTopCount(m[2]), paren: false };
	}
	return null;
}

/** Kommas auf oberster Ebene zählen. */
function splitTopCount(text) {
	let depth = 0;
	let n = 0;
	for (const ch of text) {
		if (ch === '(' || ch === '[') depth++;
		if (ch === ')' || ch === ']') depth--;
		if (ch === ',' && depth === 0) n++;
	}
	return n;
}

/** "x#", "y# = 0" — ein Parameter einer eigenen Funktion als Text. */
export function paramLabel(p) {
	return `${p.name}${p.suffix}${p.type ? '.' + p.type : ''}${p.def ? ' = ' + p.def : ''}`;
}

/** Signaturzeile einer eigenen Funktion: "Function Move(b.Ball, speed# = 1)". */
export function functionSignature(f) {
	return `${f.name}${f.suffix}${f.returnType ? '.' + f.returnType : ''}(${f.params.map(paramLabel).join(', ')})`;
}
