import * as monaco from 'monaco-editor';
import { TOKEN_TYPES, scanDeclarations, mergeDeclarations, semanticTokens, encodeTokens } from './semantic.js';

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

// 3. Autovervollständigung
function registerCompletions() {
	return monaco.languages.registerCompletionItemProvider(LANGUAGE_ID, {
		provideCompletionItems: (model, position) => {
			// Hole das Wort an der aktuellen Position, um es zu ersetzen
			const word = model.getWordUntilPosition(position);
			const range = {
				startLineNumber: position.lineNumber,
				endLineNumber: position.lineNumber,
				startColumn: word.startColumn,
				endColumn: word.endColumn
			};

			const keywordSuggestions = KEYWORDS.map((k) => ({
				label: k,
				kind: monaco.languages.CompletionItemKind.Keyword,
				insertText: k,
				range
			}));

			// Signatur aus `blitzcc +k` als Detailzeile; die Parameter werden zu
			// Tabstops, damit man nach dem Einfügen direkt weitertippen kann.
			const commandSuggestions = commands.map((c) => ({
				label: c.name,
				kind: monaco.languages.CompletionItemKind.Function,
				detail: c.signature ? `${c.name}(${c.signature})` : `${c.name}()`,
				insertText: c.params.length
					? `${c.name} ${c.params.map((p, i) => `\${${i + 1}:${p}}`).join(', ')}`
					: c.name,
				insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
				range
			}));

			return { suggestions: [...keywordSuggestions, ...commandSuggestions] };
		}
	});
}

/**
 * Befehlsliste aus `blitzcc +k` übernehmen.
 * Registriert das Highlighting neu, damit die Befehle auch eingefärbt werden.
 *
 * @param {Array<{name: string, signature: string, params: string[]}>} list
 */
export function setCommands(list) {
	commands = Array.isArray(list) ? list : [];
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
		configuration.dispose();
		if (tokensProvider) tokensProvider.dispose();
		tokensProvider = null;
	};
}

export { LANGUAGE_ID, PREVIEW_SCHEME };
