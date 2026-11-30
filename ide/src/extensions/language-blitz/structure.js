// Struktur eines Blitz-Programms fürs Einklappen (PLAN.md, P15).
//
// Rein (kein Monaco). Einklappbar sind:
//   * Blöcke: Function…End Function, Type…End Type, If…EndIf (mehrzeilig),
//     Select…End Select, For…Next, While…Wend, Repeat…Until/Forever
//   * Kommentarblöcke: aufeinanderfolgende Zeilen, die mit `;` beginnen — von
//     der ersten bis zur letzten; die erste bleibt sichtbar (entschieden
//     2026-11-30, keine eigene Marken-Syntax)
//
// Tolerant wie die Original-IDE: ein Block ohne Ende wird nicht gefaltet, und
// ein einzeiliges If ("If KeyHit(1) End") stört nichts — ein If, das kein
// EndIf findet, fällt weg, sobald der umgebende Block schließt.

import { codeOf } from './intel.js';

const OPENERS = [
	{ kind: 'function', re: /^Function\b/i },
	{ kind: 'type', re: /^Type\s+\w/i },
	{ kind: 'select', re: /^Select\b/i },
	{ kind: 'for', re: /^For\b/i },
	{ kind: 'while', re: /^While\b/i },
	{ kind: 'repeat', re: /^Repeat\b/i }
];
const CLOSERS = [
	{ kind: 'function', re: /^End\s*Function\b/i },
	{ kind: 'type', re: /^End\s*Type\b/i },
	{ kind: 'if', re: /^End\s*If\b/i },
	{ kind: 'select', re: /^End\s*Select\b/i },
	{ kind: 'for', re: /^Next\b/i },
	{ kind: 'while', re: /^Wend\b/i },
	{ kind: 'repeat', re: /^(Until|Forever)\b/i }
];

/**
 * Ist diese Anweisung ein mehrzeiliges If? `If a Then` am Zeilenende oder `If a`
 * als letzte Anweisung der Zeile. `If a Then b` ist einzeilig.
 * @param {string} stmt   eine Anweisung (Code, ohne Zeichenketteninhalt)
 * @param {boolean} last  letzte Anweisung der Zeile?
 */
function isBlockIf(stmt, last) {
	if (!/^If\b/i.test(stmt) || !last) return false;
	const then = /\bThen\b(.*)$/i.exec(stmt);
	return then ? then[1].trim() === '' : true;
}

/**
 * @param {string} text
 * @returns {Array<{ start: number, end: number, kind: string }>}  Zeilen 1-basiert, end > start
 */
export function foldingRanges(text) {
	const lines = String(text).split(/\r\n|\r|\n/);
	const ranges = [];
	/** @type {Array<{ kind: string, line: number }>} */
	const stack = [];
	let commentStart = 0;

	const closeComment = (lastLine) => {
		if (commentStart && lastLine > commentStart) ranges.push({ start: commentStart, end: lastLine, kind: 'comment' });
		commentStart = 0;
	};

	for (let i = 0; i < lines.length; i++) {
		const lineNo = i + 1;
		const raw = lines[i];
		if (/^\s*;/.test(raw)) {
			if (!commentStart) commentStart = lineNo;
			continue;
		}
		closeComment(lineNo - 1);
		const code = codeOf(raw);
		if (!code.trim()) continue;
		const parts = code.split(':').map((s) => s.trim()).filter(Boolean);
		parts.forEach((stmt, index) => {
			const last = index === parts.length - 1;
			const closer = CLOSERS.find((c) => c.re.test(stmt));
			if (closer) {
				// Bis zum passenden Öffner abräumen; was dazwischen liegt (einzeiliges If ohne Then) fällt weg
				for (let k = stack.length - 1; k >= 0; k--) {
					if (stack[k].kind === closer.kind) {
						const open = stack[k];
						stack.length = k;
						if (lineNo > open.line) ranges.push({ start: open.line, end: lineNo, kind: closer.kind });
						break;
					}
				}
				return;
			}
			if (isBlockIf(stmt, last)) {
				stack.push({ kind: 'if', line: lineNo });
				return;
			}
			const opener = OPENERS.find((o) => o.re.test(stmt));
			if (opener) stack.push({ kind: opener.kind, line: lineNo });
		});
	}
	closeComment(lines.length);
	return ranges.sort((a, b) => a.start - b.start || b.end - a.end);
}
