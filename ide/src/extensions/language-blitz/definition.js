// Wo steht, was unter dem Cursor steht? (DEBUGGER.md, DB6)
//
// Rein (kein Monaco), auf dem Scanner von intel.js:
//
//   chainAt(line, column)      der Ausdruck bis zum Wort an der Stelle: aus
//                              `a(i)\ziel\leben` wird an "ziel" `a(i)\ziel`.
//                              Auch für Werte unter dem Mauszeiger.
//   findDefinition(...)        die Zeile der Deklaration, auch in anderen Dateien

import { codeOf, functionAt, mergePrograms, resolveFieldType } from './intel.js';

const isWord = (c) => c !== undefined && /\w/.test(c);
const OPEN = { ')': '(', ']': '[' };
const CLOSE = { '(': ')', '[': ']' };
/** Danach beginnt eine Klammer den Ausdruck, sie ist kein Index. */
const NO_INDEX = /^(and|or|xor|not|mod|shl|shr|sar|if|elseif|then|else|while|until|to|step|case|select|return|each|new|delete|print)$/i;

/** Das Wort an einer Spalte (1-basiert), samt Typkennzeichen; nicht in Kommentaren und Zeichenketten. */
export function wordAt(line, column) {
	const code = codeOf(line);
	let at = column - 1;
	if (!isWord(code[at]) && isWord(code[at - 1])) at--; // Cursor direkt hinter dem Wort
	if (!isWord(code[at])) return null;
	let start = at;
	while (isWord(code[start - 1])) start--;
	let end = at + 1;
	while (isWord(code[end])) end++;
	const name = code.slice(start, end);
	if (!/^[A-Za-z_]/.test(name) || code[start - 1] === '$') return null; // Zahl, $ff
	if (/[%#$!]/.test(code[end] || '')) end++;
	return { code, name, start, end };
}

/**
 * Der Ausdruck, der mit dem Wort an der Stelle endet, mit seinem Index.
 * @returns {{ text: string, start: number, end: number, names: string[], index: boolean } | null}
 *          start/end 0-basiert; `names` ist die Kette der Namen ohne Kennzeichen
 */
export function chainAt(line, column) {
	const word = wordAt(line, column);
	if (!word) return null;
	const { code } = word;
	const back = (i) => {
		while (/\s/.test(code[i - 1] || '')) i--;
		return i;
	};
	const names = [word.name];
	let start = word.start;
	for (;;) {
		let i = back(start);
		if (code[i - 1] !== '\\') break;
		i = back(i - 1);
		// Index vor dem "\": bis zur passenden Klammer
		while (OPEN[code[i - 1]]) {
			const stack = [];
			do {
				const c = code[--i];
				if (OPEN[c]) stack.push(OPEN[c]);
				else if (CLOSE[c] && stack.pop() !== c) return null;
			} while (stack.length && i > 0);
			if (stack.length) return null;
			i = back(i);
		}
		let m = /([A-Za-z_]\w*)[%#$!]?$/.exec(code.slice(0, i));
		if (!m) return null;
		// held.Gegner\name: der Type gehört zur Variable davor
		const typed = /([A-Za-z_]\w*)[%#$!]?\s*\.\s*$/.exec(code.slice(0, m.index));
		if (typed) m = typed;
		names.unshift(m[1]);
		start = m.index;
	}
	let end = word.end;
	let next = end;
	while (code[next] === ' ') next++;
	const index = Boolean(CLOSE[code[next]]) && !NO_INDEX.test(word.name);
	if (index) {
		const stack = [];
		let i = next;
		do {
			const c = code[i];
			if (CLOSE[c]) stack.push(CLOSE[c]);
			else if (OPEN[c] && stack.pop() !== c) return null;
			i++;
		} while (stack.length && i < code.length);
		if (stack.length) return null;
		end = i;
	}
	return { text: line.slice(start, end), start, end, names, index };
}

const same = (name) => (e) => e.name.toLowerCase() === name.toLowerCase();

/**
 * @param {{ line: string, lineNumber: number, column: number }} at
 * @param {Array<{ file: any, text: string, program: ReturnType<typeof import('./intel.js').scanProgram> }>} sources
 *        die eigene Datei zuerst, dann Includes und andere offene
 * @returns {{ include: string } | { file: any, line: number, column: number, start: number, end: number } | null}
 *          start/end: das angeklickte Wort (0-basiert)
 */
export function findDefinition({ line, lineNumber, column }, sources) {
	const inc = /^(\s*Include\s+")([^"]*)"/i.exec(line);
	if (inc) return { include: inc[2], start: inc[1].length, end: inc[1].length + inc[2].length };
	const word = wordAt(line, column);
	if (!word) return null;
	const before = word.code.slice(0, word.start);

	/** Der erste Treffer in einer der Listen, der Reihe nach durch alle Dateien. */
	const look = (pick) => {
		for (const s of sources) {
			const e = pick(s.program);
			if (e) return place(s, e);
		}
		return null;
	};
	const place = (source, entry) => {
		const text = codeOf(source.text.split(/\r\n|\r|\n/)[entry.line - 1] || '');
		const m = new RegExp(`(^|\\W)${entry.name}(?!\\w)`, 'i').exec(text);
		return { file: source.file, line: entry.line, column: m ? m.index + m[1].length + 1 : 1, start: word.start, end: word.end };
	};

	if (/\b(goto|gosub|restore)\s+$/i.test(before) || /^\s*\.\s*$/.test(before)) return look((p) => p.labels.find(same(word.name)));
	if (/\b(new|each|first|last|type)\s+$/i.test(before) || /\w[%#$!]?\s*\.\s*$/.test(before)) return look((p) => p.types.find(same(word.name)));

	const own = sources[0].program;
	const fn = functionAt(own, lineNumber);
	const locals = fn ? fn.locals : own.mainVars;

	if (/\\\s*$/.test(before)) {
		const chain = chainAt(line, column);
		if (!chain) return null;
		const all = mergePrograms(sources.map((s) => s.program));
		// Auch Funktionen, die ein Objekt liefern: Finde(3)\leben
		const made = all.functions.map((f) => ({ name: f.name, type: f.returnType }));
		const type = resolveFieldType(chain.names.slice(0, -1), { vars: [...locals, ...all.globals, ...all.arrays, ...made], types: all.types });
		if (!type) return null;
		return look((p) => p.types.includes(type) && type.fields.find(same(word.name)));
	}

	// Der Name in "Function Name(": die Funktion selbst; ihre Parameter stehen in derselben Zeile
	const head = own.functions.find((f) => f.line === lineNumber);
	if (head && !/^\s*function\s+$/i.test(before)) {
		const p = head.locals.find((v) => v.line === lineNumber && same(word.name)(v));
		if (p) return place(sources[0], p);
	}
	const call = /^\s*\(/.test(word.code.slice(word.end));
	const local = locals.find(same(word.name));
	if (local && !call) return place(sources[0], local);
	return look((p) => p.globals.find(same(word.name)) || p.constants.find(same(word.name)) || p.arrays.find(same(word.name))) ||
		look((p) => p.functions.find(same(word.name)));
}
