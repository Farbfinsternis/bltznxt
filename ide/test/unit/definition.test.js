// Gehe zur Definition und der Ausdruck unter dem Mauszeiger (DEBUGGER.md, DB6).

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { scanProgram } from '../../src/extensions/language-blitz/intel.js';
import { chainAt, findDefinition, wordAt } from '../../src/extensions/language-blitz/definition.js';

/** `|` ist die Mausstelle. */
const at = (marked) => ({ line: marked.replace('|', ''), column: marked.indexOf('|') + 1 });
const chain = (marked) => {
	const { line, column } = at(marked);
	return chainAt(line, column)?.text ?? null;
};

test('definition: das Wort an einer Stelle, nicht in Kommentaren, Zeichenketten und Zahlen', () => {
	const word = (m) => wordAt(at(m).line, at(m).column)?.name ?? null;
	assert.equal(word('x = pun|kte# + 1'), 'punkte');
	assert.equal(word('x = punkte|'), 'punkte');
	assert.equal(word('|x = 1'), 'x');
	for (const m of ['x = 1 ; pun|kte', 'Print "pun|kte"', 'x = 12|3', 'x = $f|f', 'x =| 1', '|']) assert.equal(word(m), null, m);
});

test('definition: der Ausdruck bis zum Wort, mit seinem Index', () => {
	assert.equal(chain('held\\ziel\\le|ben = 3'), 'held\\ziel\\leben');
	assert.equal(chain('held\\zi|el\\leben = 3'), 'held\\ziel');
	assert.equal(chain('he|ld\\ziel\\leben = 3'), 'held');
	assert.equal(chain('x = feinde(i, a(2))\\le|ben'), 'feinde(i, a(2))\\leben');
	assert.equal(chain('x = fein|de(i, a(2))\\leben'), 'feinde(i, a(2))');
	assert.equal(chain('x = feinde(i, a|(2))\\leben'), 'a(2)');
	assert.equal(chain('x = held\\beu|te[n - 1] + 2'), 'held\\beute[n - 1]');
	assert.equal(chain('held.Gegner\\na|me$ = "x"'), 'held.Gegner\\name$');
	assert.equal(chain('x = held \\ na|me'), 'held \\ name');
	assert.equal(chain('If no|t (x) Then'), 'not');
	assert.equal(chain('x = feinde(i|'), 'i');
	assert.equal(chain('x = fein|de(i'), null);
	assert.equal(chain('x = )\\le|ben'), null);
});

const main = [
	'Include "teile/gegner.bb"', // 1
	'Const ANZAHL = 3, ZWEI = 2', // 2
	'Global punkte, held.Gegner', // 3
	'Dim feinde.Gegner(ANZAHL)', // 4
	'lauf = 1', // 5
	'.schleife', // 6
	'Zeige(lauf, "ANZAHL")', // 7
	'Goto schleife', // 8
	'Function Zeige(n, t$)', // 9
	'  Local punkte', // 10
	'  punkte = n + ANZAHL', // 11
	'  held\\ziel\\leben = feinde(1)\\leben + Finde(2)\\leben', // 12
	'  g.Gegner = New Gegner', // 13
	'  Zeige(n, t$)', // 14
	'End Function' // 15
].join('\r\n');
const teil = ['Type Gegner', '  Field leben, ziel.Gegner', 'End Type', 'Function Finde.Gegner(i)', 'End Function', 'Global anders'].join('\n');
const sources = [main, teil].map((text, i) => ({ file: ['main', 'teil'][i], text, program: scanProgram(text) }));

/** Die Definition des n-ten Vorkommens von `word` in einer Zeile. */
function go(lineNumber, word, nth = 1) {
	const line = main.split('\r\n')[lineNumber - 1];
	let i = -1;
	while (nth--) i = line.indexOf(word, i + 1);
	assert.ok(i >= 0, `${word} steht nicht in Zeile ${lineNumber}`);
	const d = findDefinition({ line, lineNumber, column: i + 2 }, sources);
	return d && d.file ? `${d.file}:${d.line}:${d.column}` : d;
}

test('definition: Funktionen, Types, Konstanten, Globale, Felder, Labels, auch in anderen Dateien', () => {
	assert.equal(go(7, 'Zeige'), 'main:9:10');
	assert.equal(go(14, 'Zeige'), 'main:9:10');
	assert.equal(go(9, 'Zeige'), 'main:9:10');
	assert.equal(go(12, 'Finde'), 'teil:4:10');
	assert.equal(go(13, 'Gegner'), 'teil:1:6');
	assert.equal(go(13, 'Gegner', 2), 'teil:1:6');
	assert.equal(go(3, 'Gegner'), 'teil:1:6');
	assert.equal(go(11, 'ANZAHL'), 'main:2:7');
	assert.equal(go(4, 'ANZAHL'), 'main:2:7');
	assert.equal(go(12, 'held'), 'main:3:16');
	assert.equal(go(12, 'feinde'), 'main:4:5');
	assert.equal(go(8, 'schleife'), 'main:6:2');
	assert.equal(go(6, 'schleife'), 'main:6:2');
});

test('definition: Felder über Ketten, Felder und Rückgaben', () => {
	assert.equal(go(12, 'ziel'), 'teil:2:16');
	for (const n of [1, 2, 3]) assert.equal(go(12, 'leben', n), 'teil:2:9');
});

test('definition: Lokale und Parameter gehen vor, sonst die erste Zuweisung', () => {
	assert.equal(go(11, 'punkte'), 'main:10:9');
	assert.equal(go(11, 'n '), 'main:9:16');
	assert.equal(go(9, 't$'), 'main:9:19');
	assert.equal(go(7, 'lauf'), 'main:5:1');
});

test('definition: Include öffnet die Datei; Befehle, Zeichenketten und Unbekanntes nichts', () => {
	assert.deepEqual(go(1, 'gegner'), { include: 'teile/gegner.bb', start: 9, end: 24 });
	assert.equal(go(7, 'ANZAHL'), null);
	assert.equal(findDefinition({ line: 'Print xyz', lineNumber: 5, column: 2 }, sources), null);
	assert.equal(findDefinition({ line: 'Print xyz', lineNumber: 5, column: 8 }, sources), null);
});
