// P13: IntelliSense — Scanner, Zusammenhang an der Cursorstelle, Parameterhilfe.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
	callAt, completionContext, functionAt, functionSignature, mergePrograms, resolveFieldType, scanProgram
} from '../../src/extensions/language-blitz/intel.js';

const SOURCE = [
	'; Testprogramm',
	'Include "lib/vektor.bb"',
	'Const SPEED# = 2.5, MAX_BALLS = 16',
	'Global score%, player.Ball',
	'Dim grid(10, 10), names$(5)',
	'',
	'Type Vec',
	'  Field x#, y#',
	'End Type',
	'',
	'Type Ball',
	'  Field pos.Vec, dx#',
	'  Field name$',
	'End Type',
	'',
	'Function Move.Ball(b.Ball, speed# = 1.0, msg$ = "a:b")',
	'  Local tmp# = b\\dx * speed',
	'  hits = hits + 1',
	'  Return b',
	'End Function',
	'',
	'Graphics 640, 480 : SetBuffer BackBuffer()',
	'For i = 1 To MAX_BALLS',
	'  b.Ball = New Ball : b\\dx = Rnd(1, 3)',
	'Next',
	'level$ = "eins" ; Kommentar = nicht',
	'.mainloop',
	'For b.Ball = Each Ball : Move(b) : Next',
	'If score = 3 Then Goto mainloop',
	'End'
].join('\n');

test('intel: Deklarationen — Const, Global, Dim, Types mit Feldern, Labels, Include', () => {
	const p = scanProgram(SOURCE);
	assert.deepEqual(p.includes, ['lib/vektor.bb']);
	assert.deepEqual(p.constants.map((c) => `${c.name}${c.suffix}=${c.value}`), ['SPEED#=2.5', 'MAX_BALLS=16']);
	assert.deepEqual(p.globals.map((g) => `${g.name}${g.suffix}.${g.type}`), ['score%.', 'player.Ball']);
	assert.deepEqual(p.arrays.map((a) => `${a.name}${a.suffix}/${a.dims}`), ['grid/2', 'names$/1']);
	assert.deepEqual(p.types.map((t) => t.name), ['Vec', 'Ball']);
	assert.deepEqual(p.types[1].fields.map((f) => `${f.name}${f.suffix}.${f.type}`), ['pos.Vec', 'dx#.', 'name$.']);
	assert.deepEqual(p.labels.map((l) => `${l.name}@${l.line}`), ['mainloop@27']);
});

test('intel: Funktionen mit Parametern, Vorgaben, Rückgabetyp, Locals; Hauptprogramm-Variablen', () => {
	const p = scanProgram(SOURCE);
	assert.equal(p.functions.length, 1);
	const f = p.functions[0];
	assert.equal(functionSignature(f), 'Move.Ball(b.Ball, speed# = 1.0, msg$ = "a:b")');
	assert.deepEqual([f.line, f.endLine], [16, 20]);
	assert.deepEqual(f.locals.map((v) => `${v.kind}:${v.name}${v.suffix}${v.type ? '.' + v.type : ''}`), ['param:b.Ball', 'param:speed#', 'param:msg$', 'local:tmp#', 'var:hits']);
	// Hauptprogramm: For-Variable, Typvariable mit nachgetragenem Type, Zeichenkette; nicht "Kommentar"
	assert.deepEqual(p.mainVars.map((v) => `${v.name}${v.suffix}${v.type ? '.' + v.type : ''}`), ['i', 'b.Ball', 'level$']);
	assert.equal(functionAt(p, 18), f);
	assert.equal(functionAt(p, 16), null, 'die Kopfzeile gehört zum Aufrufer');
	assert.equal(functionAt(p, 23), null);
});

test('intel: Globals und Konstanten werden nicht zu lokalen Variablen', () => {
	const p = scanProgram('Global score\nscore = 5\nConst A = 1\nFunction f()\n  score = 6\nEnd Function');
	assert.deepEqual(p.mainVars, []);
	assert.deepEqual(p.functions[0].locals, []);
});

test('intel: Zusammenhang an der Cursorstelle', () => {
	const kind = (s) => completionContext(s).kind;
	assert.equal(kind('Gra'), 'general');
	assert.equal(kind('x = Rnd(1, sc'), 'general');
	assert.equal(kind('Print "hal'), 'none');
	assert.equal(kind('x = 1 ; Komm'), 'none');
	assert.equal(kind('.main'), 'none');
	assert.equal(kind('Function Mo'), 'none');
	assert.equal(kind('Local tm'), 'none');
	assert.equal(kind('Global sc'), 'none');
	assert.deepEqual(completionContext('b\\'), { kind: 'field', chain: ['b'] });
	assert.deepEqual(completionContext('x = b\\pos\\'), { kind: 'field', chain: ['b', 'pos'] });
	assert.deepEqual(completionContext('If b\\pos\\x'), { kind: 'field', chain: ['b', 'pos'] });
	assert.equal(kind('b.Ball = New Ba'), 'type');
	assert.equal(kind('For b.'), 'type');
	assert.equal(kind('Local p.'), 'type');
	assert.equal(kind('Function f(b.B'), 'type');
	assert.equal(kind('x = 3.'), 'general', 'Zahl, kein Type');
	assert.equal(kind('Goto main'), 'label');
	assert.equal(kind('If a Then Gosub '), 'label');
	assert.equal(kind('Cls : Goto '), 'label');
});

test('intel: Felder über Ketten auflösen', () => {
	const p = scanProgram(SOURCE);
	const vars = [...p.functions[0].locals, ...p.globals];
	assert.equal(resolveFieldType(['b'], { vars, types: p.types }).name, 'Ball');
	assert.equal(resolveFieldType(['B', 'POS'], { vars, types: p.types }).name, 'Vec');
	assert.equal(resolveFieldType(['player'], { vars, types: p.types }).name, 'Ball');
	assert.equal(resolveFieldType(['b', 'dx'], { vars, types: p.types }), null, 'dx ist kein Type');
	assert.equal(resolveFieldType(['unbekannt'], { vars, types: p.types }), null);
});

test('intel: Parameterhilfe — Befehl ohne Klammern, Funktion mit Klammern, verschachtelt', () => {
	assert.deepEqual(callAt('Text 10, '), { name: 'Text', active: 1, paren: false });
	assert.deepEqual(callAt('Text '), { name: 'Text', active: 0, paren: false });
	assert.deepEqual(callAt('x = Rnd(1, '), { name: 'Rnd', active: 1, paren: true });
	assert.deepEqual(callAt('x = Rnd(Abs(y), '), { name: 'Rnd', active: 1, paren: true });
	assert.deepEqual(callAt('x = Rnd(Abs(y'), { name: 'Abs', active: 0, paren: true });
	assert.deepEqual(callAt('DrawImage img, (x + 1) * 2, '), { name: 'DrawImage', active: 2, paren: false });
	assert.deepEqual(callAt('Text 10, 10, "a, b'), { name: 'Text', active: 2, paren: false }, 'Komma in Zeichenkette zählt nicht');
	assert.deepEqual(callAt('Cls : Text 1, '), { name: 'Text', active: 1, paren: false });
	assert.equal(callAt('x = 5'), null);
	assert.equal(callAt('If a Then'), null);
	assert.equal(callAt('Text 1, 2 ; ein, Kommentar'), null);
});

test('intel: mehrere Dateien zusammenlegen, die eigene zuerst', () => {
	const main = scanProgram('Function Draw()\nEnd Function\nConst A = 1');
	const lib = scanProgram('Function draw(x)\nEnd Function\nFunction Helper()\nEnd Function\nType Vec\nField x\nEnd Type');
	const all = mergePrograms([main, lib]);
	assert.deepEqual(all.functions.map((f) => f.name), ['Draw', 'Helper']);
	assert.deepEqual(all.types.map((t) => t.name), ['Vec']);
	assert.deepEqual(all.constants.map((c) => c.name), ['A']);
});
