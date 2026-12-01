// Die reinen Teile von P2: Schreibweise der Schlüsselwörter, Gliederung, Themes,
// passive Kürzel.

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { buildCaseMap, casingEdits } from '../../src/extensions/language-blitz/casing.js';
import {
	resolveTheme, validateTheme, themeToMonaco, completeEditorColors, completeUi, completeStyles, parseFontStyle,
	FONT_STYLES, STYLE_CLASSES,
	ALL_EDITOR_COLORS, UI_KEYS, UI_DARK, UI_LIGHT
} from '../../src/core/themes.js';
import {
	scanDeclarations, mergeDeclarations, semanticTokens, encodeTokens, identifiers, TOKEN_TYPES
} from '../../src/extensions/language-blitz/semantic.js';
import { createContext } from '../../src/core/context.js';
import { createContributions } from '../../src/core/contributions.js';
import { createKeybindings } from '../../src/core/keybindings.js';

// ------------------------------------------------------------- Schreibweise

const map = buildCaseMap(['Graphics', 'Print', 'If', 'Then', 'EndIf', 'Left', 'Function', 'Data', 'Repeat']);

/** Wendet die Änderungen an — von hinten, damit die Spalten stimmen. */
function apply(line, cursor = null) {
	let out = line;
	for (const e of casingEdits(line, map, cursor).reverse()) {
		out = out.slice(0, e.startColumn - 1) + e.text + out.slice(e.endColumn - 1);
	}
	return out;
}

test('casing: Wörter aus der Befehlsliste bekommen ihre Schreibweise', () => {
	assert.equal(apply('graphics 800,600'), 'Graphics 800,600');
	assert.equal(apply('IF x = 1 THEN print "a"'), 'If x = 1 Then Print "a"');
	assert.equal(apply('endif'), 'EndIf');
	assert.equal(apply('a$ = left$(b$, 2)'), 'a$ = Left$(b$, 2)'); // Typkennzeichen gehört nicht zum Wort
});

test('casing: Kommentare, Zeichenketten, Hexzahlen und Zahlen bleiben unberührt', () => {
	assert.equal(apply('print "if then print" ; graphics'), 'Print "if then print" ; graphics');
	assert.equal(apply('x = $ff00 : print x'), 'x = $ff00 : Print x');
	assert.equal(apply('x = 12if'), 'x = 12if'); // Zahl mit Suffix ist kein Wort
	assert.equal(apply('x = 1e5 : print x'), 'x = 1e5 : Print x');
	assert.equal(apply('print "offen'), 'Print "offen'); // nicht geschlossene Zeichenkette bis Zeilenende
});

test('casing: Bezeichner mit Schlüsselwort als Teil bleiben, ganze Wörter zählen', () => {
	assert.equal(apply('iffy = printer'), 'iffy = printer');
	assert.equal(apply('my_if = 1'), 'my_if = 1');
	assert.equal(apply('data1 = 2'), 'data1 = 2');
});

test('casing: das Wort am Cursor wird nicht angefasst (auch direkt dahinter), alle anderen schon', () => {
	// "graphics" steht in den Spalten 1..8; Cursor in der Mitte, am Ende, dahinter
	assert.equal(apply('graphics 800', 4), 'graphics 800');
	assert.equal(apply('graphics 800', 9), 'graphics 800'); // direkt hinter dem Wort: noch am Tippen
	assert.equal(apply('graphics 800', 10), 'Graphics 800'); // Cursor weiter weg: korrigieren
	assert.equal(apply('print graphics', 3), 'print Graphics'); // anderes Wort in der Zeile wird korrigiert
	assert.equal(apply('graphics', 1), 'graphics'); // Cursor davor
});

test('casing: richtige Schreibweise bleibt, unbekanntes Wort auch, leere Tabelle tut nichts', () => {
	assert.deepEqual(casingEdits('Graphics 800', map), []);
	assert.deepEqual(casingEdits('foo bar', map), []);
	assert.deepEqual(casingEdits('graphics', new Map()), []);
});

test('casing: erste Schreibweise gewinnt bei Doppelten', () => {
	const m = buildCaseMap(['Print', 'PRINT']);
	assert.equal(m.get('print'), 'Print');
});

// ---------------------------------------------------------------- Gliederung

// -------------------------------------------------------------------- Themes

const classic = {
	id: 'classic', label: 'Classic', dark: true,
	editor: { background: '#225588', default: '#eeeeee', identifier: '#ffffff', keyword: '#aaffff', comment: '#ffee00', string: '#00ff66', number: '#33ffdd' }
};

test('themes: auflösen mit Rückfall auf das erste, später beigetragene gewinnt', () => {
	const light = { ...classic, id: 'light', dark: false };
	assert.equal(resolveTheme([classic, light], 'light').id, 'light');
	assert.equal(resolveTheme([classic, light], 'gibt-es-nicht').id, 'classic');
	assert.equal(resolveTheme([], 'x'), null);
	const override = { ...classic, label: 'Neu' };
	assert.equal(resolveTheme([classic, override], 'classic').label, 'Neu');
});

test('themes: Prüfung der sieben Farben', () => {
	assert.deepEqual(validateTheme(classic), []);
	assert.match(validateTheme({ ...classic, editor: { ...classic.editor, keyword: 'blau' } })[0], /keyword/);
	assert.match(validateTheme({ id: 'x' })[0], /no editor colours/);
	assert.match(validateTheme({})[0], /without id/);
});

test('themes: Übersetzung für Monaco — Schlüsselwort und Befehl gleiche Farbe, Bezeichner eigene', () => {
	const m = themeToMonaco(classic);
	assert.equal(m.base, 'vs-dark');
	const color = (token) => m.rules.find((r) => r.token === token).foreground;
	assert.equal(color('keyword'), 'aaffff');
	assert.equal(color('type.identifier'), 'aaffff'); // eingebaute Befehle wie im Original
	assert.equal(color('identifier'), 'ffffff');
	assert.equal(color('comment'), 'ffee00');
	assert.equal(color('string'), '00ff66');
	assert.equal(color('number'), '33ffdd');
	assert.equal(m.colors['editor.background'], '#225588');
	assert.equal(themeToMonaco({ ...classic, dark: false }).base, 'vs');
	assert.equal(themeToMonaco({ ...classic, monaco: { 'editor.background': '#000000' } }).colors['editor.background'], '#000000');
});

test('themes: weitere Farbklassen werden aus den sieben abgeleitet', () => {
	const c = completeEditorColors(classic.editor);
	assert.equal(c.command, '#aaffff'); // wie Schlüsselwort
	assert.equal(c.label, '#aaffff');
	assert.equal(c.function, '#ffffff'); // wie Bezeichner
	assert.equal(c.type, '#ffffff');
	assert.equal(c.constant, '#ffffff');
	assert.equal(c.operator, '#eeeeee'); // wie Standard
	assert.equal(c.selection, '#eeeeee40');
	assert.equal(c.lineNumber, '#eeeeee99');
	for (const key of ALL_EDITOR_COLORS) assert.ok(c[key], key);
	const own = completeEditorColors({ ...classic.editor, function: '#123456', selection: '#00000080' });
	assert.equal(own.function, '#123456');
	assert.equal(own.selection, '#00000080');
});

test('themes: Monaco bekommt eigene Regeln für Befehle, Labels und semantische Token', () => {
	const m = themeToMonaco({ ...classic, editor: { ...classic.editor, command: '#111111', function: '#222222', type: '#333333', constant: '#444444', label: '#555555' } });
	const color = (token) => m.rules.find((r) => r.token === token).foreground;
	assert.equal(color('command'), '111111');
	assert.equal(color('userFunction'), '222222');
	assert.equal(color('userType'), '333333');
	assert.equal(color('userConstant'), '444444');
	assert.equal(color('label'), '555555');
	assert.equal(color('keyword'), 'aaffff');
	// Jeder semantische Tokentyp braucht eine Regel, sonst fiele er auf die Standardfarbe
	for (const type of TOKEN_TYPES) assert.ok(m.rules.some((r) => r.token === type), type);
	assert.equal(color('userLabel'), '555555');
	// Durchscheinende Farbe: Regeln nehmen nur RGB, Flächen behalten Alpha
	const t = themeToMonaco({ ...classic, editor: { ...classic.editor, operator: '#ff000080', selection: '#ff000080' } });
	assert.equal(t.rules.find((r) => r.token === 'operator').foreground, 'ff0000');
	assert.equal(t.colors['editor.selectionBackground'], '#ff000080');
	assert.equal(t.colors['editor.inactiveSelectionBackground'], '#ff000025');
});

test('themes: Prüfung der freiwilligen Farben und der Oberfläche', () => {
	assert.deepEqual(validateTheme({ ...classic, editor: { ...classic.editor, function: '#12345678' } }), []);
	assert.match(validateTheme({ ...classic, editor: { ...classic.editor, function: 'rot' } })[0], /function/);
	assert.match(validateTheme({ ...classic, ui: { '--bg': 'schwarz' } })[0], /--bg/);
	assert.match(validateTheme({ ...classic, ui: { bg: '#000000' } })[0], /CSS variable/);
	assert.match(validateTheme({ ...classic, id: 'mit leerzeichen' })[0], /the id may only/);
});

test('themes: Oberfläche ergänzt sich aus heller oder dunkler Vorgabe', () => {
	assert.equal(completeUi(classic)['--bg'], UI_DARK['--bg']);
	assert.equal(completeUi({ ...classic, dark: false })['--bg'], UI_LIGHT['--bg']);
	const own = completeUi({ ...classic, ui: { '--accent': '#ff0000' } });
	assert.equal(own['--accent'], '#ff0000');
	assert.equal(own['--fg'], UI_DARK['--fg']);
	for (const key of UI_KEYS) assert.ok(own[key], key);
});

// ------------------------------------------------------- semantische Färbung

const SRC = [
	'Const MAX_X = 10, MAX_Y = 20 : Const SPEED# = 1.5',
	'Type Punkt',
	'  Field x, y',
	'  Field naechster.Punkt',
	'End Type',
	'',
	'Function Bewege.Punkt(punkt.Punkt, dx)',
	'  punkt\\x = punkt\\x + dx * SPEED',
	'  Return punkt',
	'End Function',
	'',
	'p.Punkt = New Punkt : Print "Bewege MAX_X" ; Bewege im Kommentar',
	'For q.Punkt = Each Punkt : Bewege(q, MAX_X) : Next',
	'Goto ende',
	'.ende',
	'x = First Punkt : y = Last Punkt'
].join('\n');

test('semantic: Deklarationen von Funktionen, Types und Konstanten', () => {
	const d = scanDeclarations(SRC);
	assert.deepEqual([...d.functions], ['bewege']);
	assert.deepEqual([...d.types], ['punkt']);
	assert.deepEqual([...d.constants].sort(), ['max_x', 'max_y', 'speed']);
	assert.deepEqual([...scanDeclarations('Print "Const A = 1" ; Const B = 2').constants], []);
});

test('semantic: Vorkommen werden gefärbt, Strings, Kommentare und Felder nicht', () => {
	const lines = SRC.split('\n');
	const tokens = semanticTokens(SRC, scanDeclarations(SRC), new Set(['print', 'return']));
	const at = (ln) => tokens.filter((t) => t.line === ln).map((t) => `${lines[ln].substr(t.start, t.length)}:${t.type}`);
	assert.deepEqual(at(0), ['MAX_X:userConstant', 'MAX_Y:userConstant', 'SPEED:userConstant']);
	assert.deepEqual(at(1), ['Punkt:userType']);
	assert.deepEqual(at(3), ['Punkt:userType']);
	// "punkt" ist eine Variable vom Type Punkt — nur der Type hinter dem Punkt wird gefärbt
	assert.deepEqual(at(6), ['Bewege:userFunction', 'Punkt:userType', 'Punkt:userType']);
	// Felder hinter "\" nicht, Konstante schon
	assert.deepEqual(at(7), ['SPEED:userConstant']);
	assert.deepEqual(at(11), ['Punkt:userType', 'Punkt:userType']);
	assert.deepEqual(at(12), ['Punkt:userType', 'Punkt:userType', 'Bewege:userFunction', 'MAX_X:userConstant']);
	assert.deepEqual(at(13), ['ende:userLabel']);
	assert.deepEqual(at(14), []); // Sprungmarke am Zeilenanfang färbt Monarch
	assert.deepEqual(at(15), ['Punkt:userType', 'Punkt:userType']);
});

test('semantic: Deklarationen aus mehreren Dateien, Kodierung für Monaco', () => {
	const a = scanDeclarations('Function Laden()\nEnd Function');
	const b = scanDeclarations('Const LEBEN = 3');
	const both = mergeDeclarations([a, b]);
	const tokens = semanticTokens('Laden() : x = LEBEN', both);
	assert.deepEqual(tokens.map((t) => t.type), ['userFunction', 'userConstant']);
	const data = encodeTokens([
		{ line: 0, start: 2, length: 3, type: 'userType' },
		{ line: 0, start: 8, length: 2, type: 'userFunction' },
		{ line: 2, start: 1, length: 4, type: 'userLabel' }
	]);
	assert.deepEqual([...data], [0, 2, 3, 1, 0, 0, 6, 2, 0, 0, 2, 1, 4, 3, 0]);
	assert.equal(TOKEN_TYPES.length, 4);
});

test('semantic: Bezeichner-Zerlegung überspringt Zahlen, Hex und Typkennzeichen', () => {
	const ids = identifiers('a$ = $FF + 1e5 + b# ; c').map((i) => i.name);
	assert.deepEqual(ids, ['a', 'b']);
});

// ---------------------------------------------------------- passive Kürzel

test('keybindings: passive Kürzel erscheinen im Menü, lösen aber nie etwas aus', () => {
	const context = createContext();
	const contributions = createContributions();
	const kb = createKeybindings({ contributions, context });
	contributions.contribute('keybindings', [
		{ command: 'edit.copy', key: 'Ctrl+C', passive: true },
		{ command: 'edit.find', key: 'Ctrl+F' }
	], 'e');
	assert.equal(kb.keyFor('edit.copy'), 'Ctrl+C');
	assert.equal(kb.resolve('Ctrl+C'), null);
	assert.equal(kb.resolve('Ctrl+F').command, 'edit.find');
});

// ------------------------------------------------ Schriftschnitte (P16)

test('themes: Schriftschnitt je Klasse geht als fontStyle an Monaco, auch an die semantischen Token', () => {
	const m = themeToMonaco({ ...classic, styles: { function: 'bold', comment: 'italic', label: 'underline bold', keyword: 'normal' } });
	const style = (token) => m.rules.find((r) => r.token === token).fontStyle;
	assert.equal(style('userFunction'), 'bold');
	assert.equal(style('comment'), 'italic');
	assert.equal(style('label'), 'bold underline'); // feste Reihenfolge
	assert.equal(style('userLabel'), 'bold underline');
	assert.equal(style('keyword'), '');
	// Jede Regel sagt ihren Schnitt ausdrücklich, sonst erbten alle den von "Normaler Text"
	const bold = themeToMonaco({ ...classic, styles: { default: 'bold' } });
	assert.equal(bold.rules.find((r) => r.token === '').fontStyle, 'bold');
	for (const r of bold.rules.filter((x) => x.token !== '' && x.token !== 'source')) assert.equal(r.fontStyle, '', r.token);
	// Altes Theme ohne "styles": alles normal
	for (const r of themeToMonaco(classic).rules) assert.equal(r.fontStyle, '', r.token);
});

test('themes: Prüfung der Schriftschnitte; alte Themes bleiben gültig', () => {
	assert.deepEqual(validateTheme(classic), []);
	assert.deepEqual(validateTheme({ ...classic, styles: { function: 'Bold Italic', comment: '', zukunft: 'glitzer' } }), []);
	assert.match(validateTheme({ ...classic, styles: { function: 'bolt' } })[0], /style of "function"/);
	assert.match(validateTheme({ ...classic, styles: { comment: 3 } })[0], /style of "comment"/);
	assert.match(validateTheme({ ...classic, styles: ['bold'] })[0], /"styles" is not an object/);
	assert.deepEqual(parseFontStyle('italic  BOLD bold'), ['bold', 'italic']);
	assert.deepEqual(parseFontStyle('normal'), []);
	assert.equal(parseFontStyle('kursiv'), null);
	assert.deepEqual(completeStyles({ ...classic, styles: { function: 'italic bold', comment: '', background: 'bold', zukunft: 'bold' } }), { function: 'bold italic' });
	assert.deepEqual(completeStyles(classic), {});
	assert.ok(!STYLE_CLASSES.includes('background') && !STYLE_CLASSES.includes('selection'));
	assert.deepEqual(FONT_STYLES, ['bold', 'italic', 'underline']);
});
