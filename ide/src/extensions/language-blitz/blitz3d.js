import * as monaco from 'monaco-editor';
import { TOKEN_TYPES, scanDeclarations, mergeDeclarations, semanticTokens, encodeTokens } from './semantic.js';
import { foldingRanges } from './structure.js';
import { callAt, completionContext, functionAt, functionSignature, mergePrograms, paramLabel, resolveFieldType, scanProgram } from './intel.js';
import { hoverParts, resolveSymbol } from './resolve.js';

// Die Sprache wird nicht beim Import registriert, sondern in install() — die
// Erweiterung "language-blitz" schaltet sich damit sauber an und ab.
const LANGUAGE_ID = 'blitz3d';
/** URI-Schema schreibgeschützter Vorschau-Editoren (editor.createPreview). */
const PREVIEW_SCHEME = 'bltznxt-preview';

// Keywords sind für die Ablaufsteuerung (control flow) — die stehen fest,
// sie gehören zur Sprache und nicht zur Runtime.
const KEYWORDS = [
	'Function', 'End', 'End Function', 'EndFunction',
	'If', 'Then', 'Else', 'ElseIf', 'End If', 'EndIf',
	'While', 'Wend', 'For', 'To', 'Next', 'Step', 'Each',
	'Repeat', 'Until', 'Forever', 'Exit',
	'Global', 'Local', 'Const', 'Dim',
	'Select', 'Case', 'Default', 'End Select', 'EndSelect',
	'Type', 'End Type', 'EndType', 'Field', 'New', 'Delete',
	'First', 'Last', 'Before', 'After', 'Insert',
	'Data', 'Read', 'Restore', 'Goto', 'Gosub', 'Return',
	'True', 'False', 'Null',
	'And', 'Or', 'Xor', 'Not', 'Mod', 'Shl', 'Shr', 'Sar'
];

// Die eingebauten Befehle kommen vom Compiler, nicht von hier. Bis
// setCommands() sie nachliefert, bleibt die Liste leer — lieber keine
// Vervollständigung als eine falsche.
//
// Diese Liste NICHT mit einer Kopie von kCommands[] füllen: sie würde still
// veralten, sobald der Compiler neue Befehle bekommt. Siehe README.md,
// Abschnitt "Repository Layout".
let commands = [];
/** Konstanten der Plugins aus `blitzcc -plugin-list` (PLUGINS.md, PL6). */
let pluginConstants = [];
/** Schlüsselwörter, wie der Compiler sie schreibt (+k); leer: KEYWORDS ohne Mehrwortformen */
let compilerKeywords = [];
/**
 * Kurzbeschreibung aus dem Hilfe-Index (HELP_PLAN.md, H2): (name, plugin|null) ->
 * { id, title, summary } | null. Gesetzt von der Erweiterung, sobald es den Dienst gibt.
 * @type {((name: string, plugin: string|null) => any) | null}
 */
let helpLookup = null;
/** Hinweis im Hover, wenn es einen Artikel gibt ("F1: Help"), übersetzt von der Erweiterung */
let hoverHint = '';
let offlineHint = '';
/** Solange nicht installiert, ist `setCommands` nur ein Merker. */
let installed = false;
/** @type {monaco.IDisposable | null} */
let tokensProvider = null;
/** Meldet Monaco, dass die semantischen Token neu berechnet werden sollen. */
const semanticChanged = new monaco.Emitter();
/** @type {Map<string, { version: number, decls: any }>} Deklarationen je Modell */
const declCache = new Map();

function declarationsOf(model) {
	const key = model.uri.toString();
	const version = model.getVersionId();
	const hit = declCache.get(key);
	if (hit && hit.version === version) return hit.decls;
	const decls = scanDeclarations(model.getValue());
	declCache.set(key, { version, decls });
	return decls;
}

/**
 * Eigene Funktionen, Types, Konstanten und Sprungziele färben. Deklarationen
 * kommen aus allen offenen Blitz-Dateien — so färbt sich auch eine Funktion,
 * die in einer anderen geöffneten Include-Datei steht.
 */
function registerSemanticTokens() {
	return monaco.languages.registerDocumentSemanticTokensProvider(LANGUAGE_ID, {
		onDidChange: semanticChanged.event,
		getLegend: () => ({ tokenTypes: TOKEN_TYPES, tokenModifiers: [] }),
		provideDocumentSemanticTokens(model) {
			const models = monaco.editor.getModels().filter((m) => m.getLanguageId() === LANGUAGE_ID && !m.isDisposed());
			for (const key of declCache.keys()) if (!models.some((m) => m.uri.toString() === key)) declCache.delete(key);
			// Vorschau-Modelle (Einstellungsseite) zählen nur für sich selbst
			const sources = models.filter((m) => m === model || m.uri.scheme !== PREVIEW_SCHEME);
			const decls = mergeDeclarations(sources.map(declarationsOf));
			// Plugin-Konstanten färben sich wie eigene
			for (const k of pluginConstants) decls.constants.add(k.name.toLowerCase());
			const reserved = new Set([...KEYWORDS, ...commands.map((c) => c.name)].map((n) => n.toLowerCase()));
			return { data: encodeTokens(semanticTokens(model.getValue(), decls, reserved)) };
		},
		releaseDocumentSemanticTokens() {}
	});
}

// 2. Syntax Highlighting mit Monarch definieren
function registerTokens() {
	if (!installed) return;
	if (tokensProvider) tokensProvider.dispose();
	tokensProvider = monaco.languages.setMonarchTokensProvider(LANGUAGE_ID, {
		ignoreCase: true,
		keywords: KEYWORDS,
		commands: commands.map((c) => c.name),

		tokenizer: {
			root: [
				// Kommentare (beginnen mit ;)
				[/;.*/, 'comment'],

				// Preprocessor
				[/^\s*#\w+/, 'keyword.directive'],

				// Label: .name am Zeilenanfang
				[/^\s*\.[a-zA-Z_]\w*/, 'label'],

				// Hex- und Binärliterale ($FF, %1010) vor den Type-Hints
				[/\$[0-9a-fA-F]+/, 'number.hex'],
				[/%[01]+/, 'number.binary'],

				// Identifier mit optionalem Type-Hint (%, #, !, $)
				[/[a-zA-Z_]\w*[%#!$]?/, {
					cases: {
						'@keywords': 'keyword',
						'@commands': 'command',
						'@default': 'identifier'
					}
				}],

				// Strings. Blitz kennt keine Escape-Folgen: "C:\daten\" ist vollständig.
				[/"[^"]*$/, 'string.invalid'], // nicht geschlossener String
				[/"/, 'string', '@string'],

				// Zahlen (vor den Operatoren, damit ".5" eine Zahl bleibt)
				[/\d*\.\d+([eE][\-+]?\d+)?/, 'number.float'],
				[/\d+/, 'number'],

				// Feldzugriff auf Typen, Rechen- und Vergleichszeichen, Klammern
				[/\\/, 'operator'],
				[/[=<>+\-*\/^&|~.]/, 'operator'],
				[/[()[\],:]/, 'delimiter']
			],

			string: [
				[/[^"]+/, 'string'],
				[/"/, 'string', '@pop']
			]
		}
	});
}

// 3. IntelliSense (PLAN.md, P13): Vorschläge nach Zusammenhang und Parameterhilfe.
// Was an einer Stelle passt, entscheidet intel.js (rein, getestet); hier nur
// die Übersetzung in Monaco-Vorschläge.

/** @type {Map<string, { version: number, program: any }>} Scan je Modell */
const programCache = new Map();
/** @type {any[]} Scans der Include-Dateien, die nicht offen sind (setIncludePrograms) */
let includePrograms = [];

function programOf(model) {
	const key = model.uri.toString();
	const version = model.getVersionId();
	const hit = programCache.get(key);
	if (hit && hit.version === version) return hit.program;
	const program = scanProgram(model.getValue());
	programCache.set(key, { version, program });
	return program;
}

/** Die Datei selbst zuerst, dann Includes und die anderen offenen Blitz-Dateien. */
function programsFor(model) {
	const others = monaco.editor.getModels().filter((m) => m !== model && m.getLanguageId() === LANGUAGE_ID && !m.isDisposed() && m.uri.scheme !== PREVIEW_SCHEME);
	for (const key of programCache.keys()) if (!monaco.editor.getModels().some((m) => m.uri.toString() === key)) programCache.delete(key);
	return [programOf(model), ...includePrograms, ...others.map(programOf)];
}

/**
 * Scans der Include-Dateien (aus der Erweiterung, die Dateien lesen darf).
 * @param {any[]} programs
 */
export function setIncludePrograms(programs) {
	includePrograms = programs;
}

/** "Plugin bltzsteam" - woher ein Befehl oder eine Konstante kommt. */
function pluginNote(plugin) {
	return plugin ? `Plugin ${plugin}` : undefined;
}

/** Kurzbeschreibung aus dem Hilfe-Index, "" ohne Index oder Artikel */
function helpSummary(name, plugin) {
	try {
		return (helpLookup && helpLookup(name, plugin || null)?.summary) || '';
	} catch {
		return '';
	}
}

/**
 * Kurzbeschreibung eines Befehls für Vorschläge und Parameterhilfe: aus dem
 * Hilfe-Index, sonst die Kurzhilfe des Plugins — dieselbe wie Hover und Statuszeile.
 */
function commandHelp(c) {
	const text = helpSummary(c.name, c.plugin) || c.help || '';
	if (!c.plugin) return text || undefined;
	return text ? `${text}\n\nPlugin ${c.plugin}` : pluginNote(c.plugin);
}

/**
 * Das Symbol an einer Stelle (resolve.js) mit dem, was der Editor gerade weiß:
 * Befehle und Konstanten vom Compiler, eigene Deklarationen aus allen offenen
 * Dateien und Includes.
 * @param {monaco.editor.ITextModel} model
 * @param {{ lineNumber: number, column: number }} position
 */
export function resolveAt(model, position) {
	const programs = programsFor(model);
	return resolveSymbol({
		line: model.getLineContent(position.lineNumber),
		lineNumber: position.lineNumber,
		column: position.column,
		program: programs[0],
		programs: programs.slice(1),
		commands,
		keywords: compilerKeywords.length ? compilerKeywords : KEYWORDS.filter((k) => !k.includes(' ')),
		constants: pluginConstants
	});
}

/** Kurzbeschreibung zu einer Auflösung (für Hover und Statuszeile) */
export function summaryOf(r) {
	if (!r || r.source === 'user' || !['command', 'keyword', 'constant'].includes(r.kind)) return '';
	return helpSummary(r.name, r.plugin);
}

/**
 * @param {((name: string, plugin: string|null) => any) | null} lookup
 * @param {string} [hint]
 */
export function setHelpLookup(lookup, hint = '', offline = '') {
	helpLookup = typeof lookup === 'function' ? lookup : null;
	hoverHint = hint;
	offlineHint = offline;
}

// 4. Hover (HELP_PLAN.md, H2): Signatur und Kurzbeschreibung. Registriert beim
// Installieren, also vor dem Wert-Hover des Debuggers (der kommt beim Anhängen
// an den Editor); Monaco zeigt den neueren Anbieter zuerst, der Wert steht oben.
function registerHover() {
	return monaco.languages.registerHoverProvider(LANGUAGE_ID, {
		provideHover(model, position) {
			const r = resolveAt(model, position);
			// An offline article may describe a plugin that is absent in this project.
			// Leave resolution unchanged for completion, builds and the debugger.
			const article = r.kind === 'unknown' && helpLookup?.(r.name, undefined);
			const parts = article
				? hoverParts({ ...r, kind: 'command', displaySignature: article.displaySignature || article.title },
					{ summary: article.summary, hint: offlineHint })
				: hoverParts(r, { summary: summaryOf(r) || null, hint: hoverHint });
			if (!parts) return null;
			const { lineNumber, startColumn, endColumn } = r.range;
			return {
				range: new monaco.Range(lineNumber, startColumn, lineNumber, endColumn),
				contents: parts.map((value) => ({ value }))
			};
		}
	});
}

/** Pflichtparameter als Tabstops, optionale ("[glob]") weggelassen. */
function snippetArgs(params) {
	return params.filter((p) => !p.startsWith('[')).map((p, i) => `\${${i + 1}:${p.replace(/[[\]]/g, '')}}`).join(', ');
}

function registerCompletions() {
	const K = monaco.languages.CompletionItemKind;
	const Snippet = monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet;
	return monaco.languages.registerCompletionItemProvider(LANGUAGE_ID, {
		triggerCharacters: ['\\', '.'],
		provideCompletionItems: (model, position) => {
			const lineBefore = model.getLineContent(position.lineNumber).slice(0, position.column - 1);
			const context = completionContext(lineBefore);
			if (context.kind === 'none') return { suggestions: [] };
			const word = model.getWordUntilPosition(position);
			const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: word.startColumn, endColumn: word.endColumn };
			const own = programOf(model);
			const all = mergePrograms(programsFor(model));
			const fn = functionAt(own, position.lineNumber);
			// Blitz: im Hauptprogramm gesetzte Variablen sieht eine Funktion nicht, Globals schon
			const scopeVars = fn ? fn.locals : own.mainVars;
			const item = (label, kind, insertText, detail, sortGroup, snippet = false, documentation = undefined) => ({
				label, kind, insertText, detail, range, sortText: `${sortGroup}${label.toLowerCase()}`,
				...(snippet ? { insertTextRules: Snippet } : {}),
				...(documentation ? { documentation } : {})
			});
			const typed = (v) => `${v.name}${v.suffix || ''}${v.type ? '.' + v.type : ''}`;

			if (context.kind === 'field') {
				const type = resolveFieldType(context.chain, { vars: [...scopeVars, ...all.globals, ...all.arrays], types: all.types });
				if (!type) return { suggestions: [] };
				return { suggestions: type.fields.map((f) => item(f.name + (f.suffix || ''), K.Field, f.name + (f.suffix || ''), `Field ${typed(f)} (${type.name})`, '0')) };
			}
			if (context.kind === 'type') {
				return { suggestions: all.types.map((t) => item(t.name, K.Struct, t.name, `Type ${t.name}`, '0')) };
			}
			if (context.kind === 'label') {
				return { suggestions: all.labels.map((l) => item(l.name, K.Reference, l.name, `.${l.name}`, '0')) };
			}

			// Am Anfang einer Anweisung steht ein Befehl ohne Klammern, sonst ein Ausdruck
			const stmt = lineBefore.slice(lineBefore.lastIndexOf(':') + 1);
			const atStatementStart = /^\s*\w*$/.test(stmt);
			const suggestions = [];
			for (const v of scopeVars) suggestions.push(item(v.name + (v.suffix || ''), K.Variable, v.name + (v.suffix || ''), `${v.kind === 'param' ? 'Parameter' : 'Local'} ${typed(v)}`, '0'));
			for (const g of all.globals) suggestions.push(item(g.name + (g.suffix || ''), K.Variable, g.name + (g.suffix || ''), `Global ${typed(g)}`, '1'));
			for (const c of all.constants) suggestions.push(item(c.name + (c.suffix || ''), K.Constant, c.name + (c.suffix || ''), `Const ${c.name}${c.suffix || ''}${c.value ? ' = ' + c.value : ''}`, '1'));
			// Eine eigene Deklaration mit demselben Namen geht vor, wie beim Übersetzen
			const ownNames = new Set([...scopeVars, ...all.globals, ...all.constants, ...all.arrays].map((v) => v.name.toLowerCase()));
			for (const k of pluginConstants) {
				if (ownNames.has(k.name.toLowerCase())) continue;
				suggestions.push(item(k.name, K.Constant, k.name, `Const ${k.name}${k.type} = ${k.value}`, '3', false, pluginNote(k.plugin)));
			}
			for (const a of all.arrays) {
				suggestions.push(item(a.name + (a.suffix || ''), K.Variable, `${a.name}${a.suffix || ''}(\${1})`, `Dim ${typed(a)}(${Array(a.dims).fill('…').join(', ')})`, '1', true));
			}
			for (const f of all.functions) {
				const args = f.params.filter((p) => !p.def).map((p, i) => `\${${i + 1}:${p.name}${p.suffix}}`).join(', ');
				suggestions.push(item(f.name, K.Function, `${f.name}(${args})`, `Function ${functionSignature(f)}`, '2', true));
			}
			// Signatur aus `blitzcc +k`; Pflichtparameter werden Tabstops
			for (const c of commands) {
				const args = snippetArgs(c.params);
				const asCall = c.call || !atStatementStart;
				const insert = asCall ? `${c.name}(${args})` : args ? `${c.name} ${args}` : c.name;
				const detail = c.call ? `${c.name}${c.ret || ''}(${c.signature})` : `${c.name} ${c.signature}`.trim();
				suggestions.push(item(c.name, K.Method, insert, detail, '3', true, commandHelp(c)));
			}
			for (const k of KEYWORDS) suggestions.push(item(k, K.Keyword, k, undefined, '4'));
			return { suggestions };
		}
	});
}

/** Einklappen (P15): Blöcke und Kommentarblöcke aus structure.js. */
function registerFolding() {
	return monaco.languages.registerFoldingRangeProvider(LANGUAGE_ID, {
		provideFoldingRanges(model) {
			return foldingRanges(model.getValue()).map((r) => ({
				start: r.start,
				end: r.end,
				kind: r.kind === 'comment' ? monaco.languages.FoldingRangeKind.Comment : undefined
			}));
		}
	});
}

/** Symbole der Datei für "Gehe zu Function/Type/Label" (Strg+Umschalt+O). */
function registerSymbols() {
	const S = monaco.languages.SymbolKind;
	return monaco.languages.registerDocumentSymbolProvider(LANGUAGE_ID, {
		provideDocumentSymbols(model) {
			const p = programOf(model);
			const lineLen = (n) => model.getLineMaxColumn(Math.min(Math.max(1, n), model.getLineCount()));
			const sym = (name, detail, kind, line, endLine = line) => ({
				name,
				detail,
				kind,
				tags: [],
				range: { startLineNumber: line, startColumn: 1, endLineNumber: endLine, endColumn: lineLen(endLine) },
				selectionRange: { startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: lineLen(line) }
			});
			return [
				...p.functions.map((f) => sym(f.name, functionSignature(f), S.Function, f.line, f.endLine)),
				...p.types.map((t) => sym(t.name, 'Type', S.Struct, t.line)),
				...p.labels.map((l) => sym(`.${l.name}`, 'Label', S.Key, l.line)),
				...p.constants.map((c) => sym(c.name + (c.suffix || ''), c.value ? `Const = ${c.value}` : 'Const', S.Constant, c.line)),
				...p.globals.map((g) => sym(g.name + (g.suffix || ''), 'Global', S.Variable, g.line))
			].sort((a, b) => a.range.startLineNumber - b.range.startLineNumber);
		}
	});
}

/** Parameterhilfe: Signatur des Aufrufs, in dem der Cursor steht, aktueller Parameter hervorgehoben. */
function registerSignatureHelp() {
	return monaco.languages.registerSignatureHelpProvider(LANGUAGE_ID, {
		signatureHelpTriggerCharacters: ['(', ',', ' '],
		signatureHelpRetriggerCharacters: [','],
		provideSignatureHelp(model, position) {
			const lineBefore = model.getLineContent(position.lineNumber).slice(0, position.column - 1);
			const call = callAt(lineBefore);
			if (!call) return null;
			const key = call.name.toLowerCase();
			const all = mergePrograms(programsFor(model));
			let head;
			let params;
			let close = '';
			let documentation;
			const own = all.functions.find((f) => f.name.toLowerCase() === key);
			if (own) {
				head = `${own.name}${own.suffix}(`;
				params = own.params.map(paramLabel);
				close = ')';
			} else {
				if (call.paren && all.arrays.some(a => a.name.toLowerCase() === key)) return null;
				const c = commands.find((x) => x.name.toLowerCase() === key);
				if (!c) return null;
				// Ein Befehl mit Klammern geschrieben ("Text(1, 2)") bekommt seine Signatur trotzdem
				head = c.call || call.paren ? `${c.name}${c.ret || ''}(` : `${c.name} `;
				params = c.params;
				close = c.call || call.paren ? ')' : '';
				documentation = commandHelp(c);
			}
			let label = head;
			const parameters = params.map((p, i) => {
				if (i > 0) label += ', ';
				const start = label.length;
				label += p;
				return { label: [start, label.length] };
			});
			label += close;
			return {
				value: { signatures: [{ label, parameters, ...(documentation ? { documentation } : {}) }], activeSignature: 0, activeParameter: Math.min(call.active, Math.max(0, params.length - 1)) },
				dispose() {}
			};
		}
	});
}

/**
 * Befehlsliste aus `blitzcc +k` übernehmen.
 * Registriert das Highlighting neu, damit die Befehle auch eingefärbt werden.
 *
 * @param {Array<{name: string, signature: string, params: string[], plugin?: string, help?: string}>} list
 * @param {Array<{name: string, type: string, value: string, plugin: string}>} [constants]  der Plugins
 * @param {string[]} [keywords]  Schlüsselwörter aus +k (für Hover und F1)
 */
export function setCommands(list, constants = [], keywords = []) {
	commands = Array.isArray(list) ? list : [];
	pluginConstants = Array.isArray(constants) ? constants : [];
	compilerKeywords = Array.isArray(keywords) ? keywords : [];
	registerTokens();
	semanticChanged.fire();
	return commands.length;
}

/**
 * Registriert Sprache, Färbung und Vervollständigung bei Monaco.
 * @returns {() => void} macht alles wieder rückgängig
 */
export function install() {
	monaco.languages.register({ id: LANGUAGE_ID });
	installed = true;
	registerTokens();
	const completions = registerCompletions();
	const signatureHelp = registerSignatureHelp();
	const hover = registerHover();
	const folding = registerFolding();
	const symbols = registerSymbols();
	const semantic = registerSemanticTokens();
	// Ändert sich eine andere Datei (neue Funktion in einer Include), sollen
	// alle offenen Dateien neu gefärbt werden — gebündelt, nicht je Tastendruck.
	let pending = null;
	const refreshAll = () => {
		clearTimeout(pending);
		pending = setTimeout(() => semanticChanged.fire(), 400);
	};
	const watchModel = (m) => (m.getLanguageId() === LANGUAGE_ID ? m.onDidChangeContent(refreshAll) : null);
	const modelSubs = monaco.editor.getModels().map(watchModel).filter(Boolean);
	const onCreate = monaco.editor.onDidCreateModel((m) => {
		const sub = watchModel(m);
		if (sub) modelSubs.push(sub);
		refreshAll();
	});
	const onDispose = monaco.editor.onWillDisposeModel(refreshAll);
	// Kommentare mit ";", Klammern; nichts wird von selbst geschlossen (wie im
	// Original). Ein Wort ist ein Bezeichner mit optionalem Typkennzeichen.
	const configuration = monaco.languages.setLanguageConfiguration(LANGUAGE_ID, {
		comments: { lineComment: ';' },
		brackets: [['(', ')'], ['[', ']']],
		wordPattern: /[A-Za-z_][A-Za-z0-9_]*[%#$]?/
	});
	return () => {
		installed = false;
		clearTimeout(pending);
		semantic.dispose();
		onCreate.dispose();
		onDispose.dispose();
		for (const s of modelSubs) s.dispose();
		declCache.clear();
		completions.dispose();
		signatureHelp.dispose();
		hover.dispose();
		folding.dispose();
		symbols.dispose();
		programCache.clear();
		configuration.dispose();
		if (tokensProvider) tokensProvider.dispose();
		tokensProvider = null;
	};
}

export { LANGUAGE_ID, PREVIEW_SCHEME };
