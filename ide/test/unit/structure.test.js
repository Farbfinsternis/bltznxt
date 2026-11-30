// P15: Einklappen — Blöcke und Kommentarblöcke.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { foldingRanges } from '../../src/extensions/language-blitz/structure.js';

const fold = (lines) => foldingRanges(lines.join('\n')).map((r) => `${r.kind}:${r.start}-${r.end}`);

test('falten: Function, Type, For, While, Repeat, Select, mehrzeiliges If', () => {
	assert.deepEqual(fold([
		'Type Ball',          // 1
		'  Field x',          // 2
		'End Type',           // 3
		'Function Move(b.Ball)', // 4
		'  If b\\x > 640 Then', // 5
		'    b\\x = 0',       // 6
		'  Else',             // 7
		'    b\\x = b\\x + 1', // 8
		'  EndIf',            // 9
		'End Function',       // 10
		'For i = 1 To 3',     // 11
		'  While a',          // 12
		'    a = a - 1',      // 13
		'  Wend',             // 14
		'Next',               // 15
		'Repeat',             // 16
		'  Select k',         // 17
		'    Case 1',         // 18
		'  End Select',       // 19
		'Forever'             // 20
	]), ['type:1-3', 'function:4-10', 'if:5-9', 'for:11-15', 'while:12-14', 'repeat:16-20', 'select:17-19']);
});

test('falten: einzeiliges If stört nichts, If ohne Then als Block, mehrere Anweisungen je Zeile', () => {
	assert.deepEqual(fold([
		'Function f()',           // 1
		'  If KeyHit(1) Then End', // 2  einzeilig
		'  If KeyHit(2) End',     // 3  einzeilig ohne Then: findet kein EndIf
		'  If a > 1',             // 4  Block ohne Then
		'    b = 2',              // 5
		'  End If',               // 6
		'End Function',           // 7
		'For i = 1 To 2 : Print i : Next', // 8  alles in einer Zeile: nichts zu falten
		'Repeat : x = x + 1',     // 9
		'Until x > 3'             // 10
	]), ['function:1-7', 'if:4-6', 'repeat:9-10']);
});

test('falten: Kommentarblöcke von der ersten bis zur letzten ;-Zeile, einzelne nicht', () => {
	assert.deepEqual(fold([
		'; Spielerlogik',   // 1
		'; bewegt den Spieler', // 2
		';   und prüft Kollisionen', // 3
		'x = 1 ; dahinter zählt nicht', // 4
		'; einzeln',        // 5
		'',                 // 6
		'  ; eingerückt',   // 7
		'  ; auch'          // 8
	]), ['comment:1-3', 'comment:7-8']);
});

test('falten: Schlüsselwörter in Zeichenketten und Kommentaren zählen nicht, offene Blöcke auch nicht', () => {
	assert.deepEqual(fold([
		'Print "Function"',  // 1
		'Function g() ; While', // 2
		'  Print "End Function"', // 3
		'End Function',      // 4
		'While True'         // 5  ohne Wend
	]), ['function:2-4']);
});

test('sprungliste: Abschnitte mit Zeilen und Kurzangaben', async () => {
	const { outlineOf } = await import('../../src/extensions/outline/index.js');
	const o = outlineOf(['Const A# = 1.5', 'Global p.Ball, n%', 'Type Ball', 'End Type', 'Function F(x#, b.Ball)', 'End Function', '.loop'].join('\n'));
	assert.deepEqual(o.functions, [{ name: 'F', line: 5, endLine: 6, detail: '(x#, b)' }]);
	assert.deepEqual(o.types.map((t) => `${t.name}@${t.line}`), ['Ball@3']);
	assert.deepEqual(o.labels.map((t) => `${t.name}@${t.line}`), ['loop@7']);
	assert.deepEqual(o.constants, [{ name: 'A#', line: 1, detail: '= 1.5' }]);
	assert.deepEqual(o.globals.map((g) => `${g.name}${g.detail}`), ['p.Ball', 'n%']);
});
