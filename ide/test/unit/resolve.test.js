// Symbolauflösung für F1, Hover und Statuszeile (HELP_PLAN.md, H2).

import test from 'node:test';
import assert from 'node:assert/strict';

import { scanProgram } from '../../src/extensions/language-blitz/intel.js';
import { resolveSymbol, signatureLine } from '../../src/extensions/language-blitz/resolve.js';

const commands = [
	{ name: 'LoadMesh', signature: 'file$[,parent]', call: true },
	{ name: 'Text', signature: 'x,y,s$', call: false },
	{ name: 'EntityX', signature: 'entity[,global]', call: true },
	{ name: 'SteamInit', signature: '[appid]', call: true, plugin: 'bltzsteam', help: 'Starts Steam' }
];
const keywords = ['If', 'Then', 'Select', 'New', 'Each'];
const constants = [{ name: 'SteamEventQuit', value: '5', plugin: 'bltzsteam' }];

/** Spalte über eine Markierung "|" in der Zeile (Cursor vor dem Zeichen danach) */
function at(source, lineNumber, extra = {}) {
	const lines = source.split('\n');
	const marked = lines[lineNumber - 1];
	const column = marked.indexOf('|') + 1;
	lines[lineNumber - 1] = marked.replace('|', '');
	const text = lines.join('\n');
	return resolveSymbol({ line: lines[lineNumber - 1], lineNumber, column, program: scanProgram(text), commands, keywords, constants, ...extra });
}
const one = (line, extra) => at(line, 1, extra);

test('Befehl mitten im Wort, am Anfang und direkt dahinter', () => {
	for (const line of ['m = Load|Mesh("a.b3d")', 'm = |LoadMesh("a.b3d")', 'm = LoadMesh|("a.b3d")']) {
		const r = one(line);
		assert.equal(r.kind, 'command', line);
		assert.equal(r.name, 'LoadMesh');
		assert.equal(r.source, 'builtin');
		assert.deepEqual(r.range, { lineNumber: 1, startColumn: 5, endColumn: 13 });
	}
});

test('Typzeichen und Schreibweise', () => {
	const r = one('x# = entityx|#(e)');
	assert.equal(r.kind, 'command');
	assert.equal(r.name, 'EntityX');
	assert.equal(r.word, 'entityx#');
	assert.equal(one('a$ = |b$').kind, 'unknown');
	assert.equal(one('a$ = |b$').name, 'b');
});

test('Leerraum, Kommentar, Zeichenkette, Zahlen', () => {
	assert.deepEqual([one('Text 1, |  2, "x"').kind, one('Text 1, |  2, "x"').reason], ['none', 'whitespace']);
	assert.equal(one('Text 1,2,"x" ; Load|Mesh here').reason, 'comment');
	assert.equal(one('Text 1,2,"Load|Mesh"').reason, 'string');
	// ein Semikolon in der Zeichenkette ist kein Kommentar
	assert.equal(one('Text 1,2,"a;b" : Load|Mesh("x")').kind, 'command');
	assert.equal(one('x = 1e|5').kind, 'none');
	assert.equal(one('c = $F|F').kind, 'none');
});

test('Schlüsselwörter, Plugin-Befehle und -Konstanten', () => {
	assert.equal(one('|If a Then b').kind, 'keyword');
	const s = one('ok = Steam|Init(480)');
	assert.deepEqual([s.kind, s.source, s.plugin, s.help], ['command', 'plugin', 'bltzsteam', 'Starts Steam']);
	const k = one('If e = SteamEvent|Quit Then End');
	assert.deepEqual([k.kind, k.source, k.plugin], ['constant', 'plugin', 'bltzsteam']);
});

test('eigene Funktionen gehen vor, auch in anderen Dateien', () => {
	const src = 'Function Spawn(x)\nEnd Function\nSp|awn 3';
	const r = at(src, 3);
	assert.deepEqual([r.kind, r.name, r.source, r.line], ['function', 'Spawn', 'user', 1]);
	const inc = scanProgram('Function Helper()\nEnd Function');
	assert.equal(one('Hel|per()', { programs: [inc] }).kind, 'function');
});

test('lokale Namen gleich einem Befehl bekommen keine Befehlsseite', () => {
	const src = ['Function Draw(text$)', '  Print te|xt$', '  Text 0,0,text$', 'End Function', 'Local text = 1'].join('\n');
	const param = at(src, 2);
	assert.deepEqual([param.kind, param.name, param.source], ['variable', 'text', 'user']);
	// als Befehl benutzt (am Anfang der Anweisung) bleibt es der Befehl
	const cmd = at(src.replace('  Text 0,0,text$', '  Te|xt 0,0,text$').replace('  Print te|xt$', '  Print text$'), 3);
	assert.equal(cmd.kind, 'command');
	// außerhalb der Funktion gilt der Parameter nicht, aber die Variable des Hauptprogramms
	const main = at('Local text = 1\nPrint te|xt', 2);
	assert.equal(main.kind, 'variable');
	// ohne eigene Deklaration ist es der Befehl
	assert.equal(at('Function A()\nPrint te|xt\nEnd Function', 2).kind, 'command');
});

test('Deklarationen und Arrayzugriffe mit Befehlsnamen bleiben eigene Symbole', () => {
	assert.equal(one('Type Load|Mesh').kind, 'type');
	assert.equal(one('Field Lo|adMesh$').kind, 'field');
	assert.equal(one('Dim Load|Mesh(10)').kind, 'variable');
	assert.equal(at('Dim LoadMesh(10)\nPrint Load|Mesh(1)', 2).kind, 'variable');
});

test('Felder, Types und Labels nach ihrem Zusammenhang', () => {
	const src = ['Type Player', '  Field text$', 'End Type', 'p.Player = New Play|er', 'p\\te|xt = "x"', 'For q.Player = Each Pl|ayer', 'Goto sta|rt', '.st|art'].join('\n');
	assert.deepEqual([at(src, 4).kind, at(src, 4).line], ['type', 1]);
	assert.equal(at(src, 5).kind, 'field');
	assert.equal(at(src, 6).kind, 'type');
	assert.equal(at(src, 7).kind, 'label');
	assert.equal(at(src, 8).kind, 'label');
	assert.equal(at('Local p.Pla|yer', 1).kind, 'type');
});

test('Unbekanntes Wort und Signaturtext', () => {
	const r = one('Fooba|r 1');
	assert.deepEqual([r.kind, r.name], ['unknown', 'Foobar']);
	assert.equal(signatureLine(one('m = Load|Mesh(f$)'), commands[0]), 'LoadMesh ( file$[,parent] )');
	assert.equal(signatureLine(one('Te|xt 1,2,"x"'), commands[1]), 'Text x,y,s$');
	assert.equal(signatureLine({ name: 'Cls', signature: '' }, { call: false }), 'Cls');
});

test('displaySignature für Statuszeile und Hover', () => {
	assert.equal(one('m = Load|Mesh(f$)').displaySignature, 'LoadMesh ( file$[,parent] )');
	assert.equal(one('Te|xt 1,2,"x"').displaySignature, 'Text x,y,s$');
	assert.equal(one('If e = SteamEvent|Quit Then End').displaySignature, 'Const SteamEventQuit = 5');
	assert.equal(at('Function Spawn(x#, y# = 1)\nEnd Function\nSp|awn 3', 3).displaySignature, 'Function Spawn(x#, y# = 1)');
	assert.equal(one('|If a Then b').displaySignature, 'If');
	assert.equal(one('Fooba|r 1').displaySignature, null);
	assert.equal(one('Text 1,2 ; Lo|ad').displaySignature, null);
});

test('Hover: Inhalt nach Art, gleiche Kurzbeschreibung, keiner für Variablen', async () => {
	const { hoverParts } = await import('../../src/extensions/language-blitz/resolve.js');
	const load = one('m = Load|Mesh(f$)');
	assert.deepEqual(hoverParts(load, { summary: 'Loads a mesh.', hint: 'F1: Help' }), ['```blitz3d\nLoadMesh ( file$[,parent] )\n```', 'Loads a mesh\\.', '*F1: Help*']);
	// ohne Artikel: Signatur, Plugin-Kurzhilfe, kein Hinweis auf F1
	assert.deepEqual(hoverParts(one('ok = Steam|Init(480)'), { hint: 'F1: Help' }), ['```blitz3d\nSteamInit ( [appid] )\n```', 'Starts Steam', 'Plugin bltzsteam']);
	assert.equal(hoverParts(one('|If a Then b')), null);
	assert.ok(hoverParts(one('|If a Then b'), { summary: 'Runs code if a condition is true.' }));
	assert.equal(hoverParts(at('Local text = 1\nPrint te|xt', 2)), null);
	assert.equal(hoverParts(one('Fooba|r 1')), null);
	assert.equal(hoverParts(one('Text 1,2 ; Lo|ad')), null);
	// Texte aus dem Index werden nicht als Markdown/HTML gedeutet
	assert.deepEqual(hoverParts(load, { summary: '<img src=x> [a](b)' })[1], '\\<img src=x\\> \\[a\\]\\(b\\)');
});
