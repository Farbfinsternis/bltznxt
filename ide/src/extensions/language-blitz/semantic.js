// Semantische Färbung: eigene Funktionen, Types, Konstanten und Sprungmarken.
//
// Die Färbung per Monarch (blitz3d.js) kennt nur feste Listen — Schlüsselwörter
// und die Befehle des Compilers. Was der Benutzer selbst deklariert, findet
// dieser Durchlauf: erst die Deklarationen sammeln, dann jedes Vorkommen
// markieren. Rein (kein Monaco), damit er sich mit `node --test` prüfen lässt.
//
// Types werden nur an Stellen gefärbt, an denen die Sprache einen Type erwartet
// (`p.Punkt`, `New Punkt`, `Each Punkt`, `First`/`Last Punkt`, `Type Punkt`).
// Blitz trennt die Namensräume: `punkt.Punkt` ist eine Variable "punkt" vom
// Type "Punkt" — nach Namen allein wäre beides ein Type. Funktionen und
// Konstanten werden nach Namen gefärbt, ohne Rücksicht auf Groß-/Kleinschreibung,
// wie Blitz sie auch auflöst.

/** Reihenfolge = Index in der Legende der semantischen Token. */
export const TOKEN_TYPES = ['userFunction', 'userType', 'userConstant', 'userLabel'];

const IDENT_START = /[A-Za-z_]/;
const IDENT_CHAR = /\w/;
const TYPE_KEYWORDS = new Set(['new', 'each', 'first', 'last', 'type']);
const LABEL_KEYWORDS = new Set(['goto', 'gosub', 'restore']);

/**
 * Zerlegt eine Zeile in Bezeichner außerhalb von Zeichenketten und Kommentaren.
 * @param {string} line
 * @returns {Array<{ name: string, start: number, length: number, before: string, prevWord: string }>}
 *   `before` ist das Zeichen direkt davor (ohne Leerraum zu überspringen),
 *   `prevWord` der vorige Bezeichner in Kleinbuchstaben, wenn nur Leerraum dazwischen liegt.
 */
export function identifiers(line) {
	const out = [];
	let i = 0;
	let lastWord = '';
	let lastWordEnd = -1;
	while (i < line.length) {
		const c = line[i];
		if (c === ';') break;
		if (c === '"') {
			const end = line.indexOf('"', i + 1);
			i = end < 0 ? line.length : end + 1;
			lastWord = '';
			continue;
		}
		if (IDENT_START.test(c)) {
			let j = i + 1;
			while (j < line.length && IDENT_CHAR.test(line[j])) j++;
			const name = line.slice(i, j);
			// Typkennzeichen gehört zum Namen, zählt aber nicht zur Länge der Färbung
			let k = j;
			if (k < line.length && '%#!$'.includes(line[k])) k++;
			const gap = line.slice(lastWordEnd, i);
			const prevWord = lastWordEnd >= 0 && /^\s+$/.test(gap) ? lastWord : '';
			out.push({ name, start: i, length: j - i, before: i > 0 ? line[i - 1] : '', beforeBefore: i > 1 ? line[i - 2] : '', prevWord });
			lastWord = name.toLowerCase();
			lastWordEnd = k;
			i = k;
			continue;
		}
		if (/[0-9]/.test(c)) {
			// Zahl samt Nachkommastellen/Exponent überspringen, damit "1e5" kein Bezeichner wird
			let j = i + 1;
			while (j < line.length && /[0-9.eE]/.test(line[j])) j++;
			i = j;
			lastWord = '';
			continue;
		}
		if (c === '$' || c === '%') {
			// Hex/Binär: $FF, %1010
			let j = i + 1;
			while (j < line.length && /[0-9A-Fa-f]/.test(line[j])) j++;
			if (j > i + 1) {
				i = j;
				lastWord = '';
				continue;
			}
		}
		if (!/\s/.test(c)) lastWord = '';
		i++;
	}
	return out;
}

/** Der Code einer Zeile ohne Kommentar, Zeichenketten durch Leerzeichen ersetzt. */
function codeOf(line) {
	let out = '';
	let inString = false;
	for (const c of line) {
		if (inString) {
			out += ' ';
			if (c === '"') inString = false;
		} else if (c === '"') {
			inString = true;
			out += ' ';
		} else if (c === ';') {
			break;
		} else {
			out += c;
		}
	}
	return out;
}

/**
 * Sammelt die Deklarationen eines Quelltexts.
 * @param {string} text
 * @returns {{ functions: Set<string>, types: Set<string>, constants: Set<string> }}  Namen in Kleinbuchstaben
 */
export function scanDeclarations(text) {
	const functions = new Set();
	const types = new Set();
	const constants = new Set();
	for (const raw of String(text).split('\n')) {
		const line = codeOf(raw);
		let m = /^\s*Function\s+([A-Za-z_]\w*)/i.exec(line);
		if (m) functions.add(m[1].toLowerCase());
		m = /^\s*Type\s+([A-Za-z_]\w*)/i.exec(line);
		if (m) types.add(m[1].toLowerCase());
		// Const am Anfang einer Anweisung (Zeilenanfang oder nach ":"), mehrere durch Komma
		const re = /(?:^|:)\s*Const\b([^:]*)/gi;
		let c;
		while ((c = re.exec(line))) {
			let depth = 0;
			let part = '';
			const parts = [];
			for (const ch of c[1]) {
				if (ch === '(') depth++;
				if (ch === ')') depth--;
				if (ch === ',' && depth === 0) {
					parts.push(part);
					part = '';
				} else part += ch;
			}
			parts.push(part);
			for (const p of parts) {
				const n = /^\s*([A-Za-z_]\w*)/.exec(p);
				if (n) constants.add(n[1].toLowerCase());
			}
		}
	}
	return { functions, types, constants };
}

/** Mehrere Deklarationsmengen zusammenlegen (etwa aus allen offenen Dateien). */
export function mergeDeclarations(list) {
	const out = { functions: new Set(), types: new Set(), constants: new Set() };
	for (const d of list) {
		for (const key of ['functions', 'types', 'constants']) for (const n of d[key]) out[key].add(n);
	}
	return out;
}

/**
 * Die semantischen Token eines Quelltexts.
 * @param {string} text
 * @param {{ functions: Set<string>, types: Set<string>, constants: Set<string> }} decls
 * @param {Set<string>} [reserved]  Schlüsselwörter und Befehle (klein) — die färbt Monarch
 * @returns {Array<{ line: number, start: number, length: number, type: string }>}  0-basiert
 */
export function semanticTokens(text, decls, reserved = new Set()) {
	const out = [];
	const lines = String(text).split('\n');
	for (let ln = 0; ln < lines.length; ln++) {
		const line = lines[ln];
		const labelLine = /^\s*\./.test(line);
		for (const id of identifiers(line)) {
			const lower = id.name.toLowerCase();
			// Feldzugriff: p\x
			if (id.before === '\\') continue;
			// Sprungmarke am Zeilenanfang färbt Monarch
			if (labelLine && id.before === '.' && /^\s*$/.test(line.slice(0, id.start - 1))) continue;
			let type = null;
			if (id.before === '.' && /[\w)\]%#!$]/.test(id.beforeBefore)) type = 'userType';
			else if (TYPE_KEYWORDS.has(id.prevWord)) type = 'userType';
			else if (LABEL_KEYWORDS.has(id.prevWord)) type = 'userLabel';
			else if (reserved.has(lower)) continue;
			else if (decls.functions.has(lower)) type = 'userFunction';
			else if (decls.constants.has(lower)) type = 'userConstant';
			if (type) out.push({ line: ln, start: id.start, length: id.length, type });
		}
	}
	return out;
}

/**
 * Kodiert Token für Monaco (`provideDocumentSemanticTokens`): je Token fünf
 * Zahlen — Zeilenabstand, Spalte (relativ in derselben Zeile), Länge, Typ, Modifikatoren.
 * @param {Array<{ line: number, start: number, length: number, type: string }>} tokens
 */
export function encodeTokens(tokens) {
	const data = new Uint32Array(tokens.length * 5);
	let prevLine = 0;
	let prevStart = 0;
	tokens.forEach((t, i) => {
		const dl = t.line - prevLine;
		data[i * 5] = dl;
		data[i * 5 + 1] = dl === 0 ? t.start - prevStart : t.start;
		data[i * 5 + 2] = t.length;
		data[i * 5 + 3] = TOKEN_TYPES.indexOf(t.type);
		data[i * 5 + 4] = 0;
		prevLine = t.line;
		prevStart = t.start;
	});
	return data;
}
