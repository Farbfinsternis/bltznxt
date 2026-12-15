// Erweiterung "language-blitz": die Sprache Blitz3D für den Editor.
//
// Färbung, Vervollständigung, Gehe zur Definition und die Schreibweise der
// Schlüsselwörter. Die
// Liste der eingebauten Befehle und Schlüsselwörter kommt vom Compiler (Dienst
// "toolchain", `blitzcc +k`) und wird bei jedem Start und nach jedem Wechsel
// des Compilers neu geholt — nie hier einkopiert.
//
// Das ist heute die einzige Sprache; eine weitere (etwa für Blitz-Includes
// oder Shader) wäre eine weitere Erweiterung dieser Form.

import { install, resolveAt, setCommands, setHelpLookup, setIncludePrograms, summaryOf } from './blitz3d.js';
import { buildCaseMap, casingEdits } from './casing.js';
import { createGoto } from './goto.js';
import { scanProgram } from './intel.js';
import messages from './messages.js';
import { decodeFile } from '../../core/encoding.js';

const INCLUDE_DEPTH = 5;
const dirOf = (p) => {
	const i = Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/'));
	return i > 0 ? p.slice(0, i) : '';
};
const isAbsolute = (p) => /^([A-Za-z]:[\\/]|[\\/])/.test(p);
const keyOf = (p) => p.replace(/\\/g, '/').toLowerCase();

const isBlitz = (d) => d.kind === 'file' && Boolean(d.uri) && /\.bb$/i.test(d.uri);

/**
 * Liest die Include-Dateien aller offenen Blitz-Dateien (auch verschachtelt).
 * Pfade gelten wie bei Blitz relativ zum Ordner der Hauptdatei.
 * @returns {Promise<Array<{ file: string, text: string, program: any }>>}
 */
async function loadIncludes(ctx) {
	if (!ctx.platform.hasBackend) return [];
	const docs = ctx.documents.list().filter(isBlitz);
	const open = new Set(docs.map((d) => keyOf(d.uri)));
	/** @type {Map<string, { file: string, text: string, program: any } | null>} */
	const found = new Map();
	const queue = docs.map((d) => ({ base: dirOf(d.uri), program: scanProgram(d.text), depth: 0 }));
	while (queue.length) {
		const { base, program, depth } = queue.shift();
		if (depth >= INCLUDE_DEPTH) continue;
		for (const inc of program.includes) {
			const path = isAbsolute(inc) ? inc : `${base}/${inc}`;
			const key = keyOf(path);
			if (open.has(key) || found.has(key)) continue;
			found.set(key, null);
			try {
				const { bytes } = await ctx.platform.invoke('files', 'read', path);
				const decoded = decodeFile(new Uint8Array(bytes));
				if (decoded.binary) continue;
				const entry = { file: path, text: decoded.text, program: scanProgram(decoded.text) };
				found.set(key, entry);
				queue.push({ base, program: entry.program, depth: depth + 1 });
			} catch {
				/* fehlende Include-Datei: meldet der Compiler */
			}
		}
	}
	return [...found.values()].filter(Boolean);
}

/**
 * Wo liegt eine Include-Datei? Relativ zur Hauptdatei, und die kennt eine
 * Teildatei nicht: der eigene Ordner, das Projekt, die Ordner der offenen Dateien.
 */
async function resolveInclude(ctx, doc, name) {
	if (!ctx.platform.hasBackend) return null;
	const main = ctx.services.tryGet('projects')?.buildTarget()?.file;
	const bases = [doc.uri, main, ...ctx.documents.list().filter(isBlitz).map((d) => d.uri)].filter(Boolean).map(dirOf);
	for (const path of isAbsolute(name) ? [name] : [...new Set(bases)].map((b) => `${b}/${name}`)) {
		if (await ctx.platform.invoke('files', 'exists', path)) return path;
	}
	return null;
}

/** Gehe zur Definition je Aktivierung, damit `activate` an das der `contributes`-Funktion kommt. */
const gotos = new WeakMap();

export default {
	id: 'language-blitz',
	dependsOn: ['toolchain'],

	messages,

	contributes: (ctx) => {
		const state = { includes: [] };
		const goto = createGoto(ctx, { includes: () => state.includes, resolveInclude: (doc, name) => resolveInclude(ctx, doc, name) });
		gotos.set(ctx, { goto, state });
		return {
			commands: [{
				id: 'edit.gotoDefinition', title: 'edit.gotoDefinition', enabledWhen: 'document.active',
				run: () => {
					const mounted = ctx.services.tryGet('editor')?.monaco;
					return mounted ? goto.go(mounted.editor) : undefined;
				}
			}],
			menus: [{ menu: 'edit', command: 'edit.gotoDefinition', group: '4_navigate', order: 2 }],
			keybindings: [{ command: 'edit.gotoDefinition', key: 'F12' }],
			statusItems: [{ id: 'language.note', align: 'left', priority: 5 }]
		};
	},

	activate(ctx) {
		const { goto, state } = gotos.get(ctx);
		ctx.subscriptions.add(() => goto.dispose());
		ctx.subscriptions.add(install());

		// Symbol an einer Stelle, für F1 und Statuszeile der Hilfe (HELP_PLAN.md, H2;
		// Felder der Auflösung in resolve.js)
		ctx.services.provide('blitzSymbols', {
			/** @param {any} model  ein Monaco-Modell  @param {{ lineNumber: number, column: number }} position */
			resolve: (model, position) => resolveAt(model, position),
			/** Am Cursor des Editors: { uri, docId, resolution } oder null, wenn kein Text vorne ist */
			atCursor() {
				const editor = ctx.services.tryGet('editor')?.monaco?.editor;
				const model = editor && editor.getModel();
				const position = editor && editor.getPosition();
				const doc = ctx.documents.active;
				if (!model || !position || !doc || doc.kind === 'page') return null;
				return { uri: doc.uri || '', docId: doc.id, resolution: resolveAt(model, position) };
			},
			/** Kurzbeschreibung aus dem Hilfe-Index zu einer Auflösung, "" ohne */
			summary: (resolution) => summaryOf(resolution)
		});

		// Kurzbeschreibungen aus dem Hilfe-Index für Hover, Vorschläge und
		// Parameterhilfe, sobald die Hilfe ihren Index anbietet
		let helpIndex = null, latestContext = null;
		const connectHelp = () => {
			if (!helpIndex) return;
			const hint = ctx.i18n.t('language.hover.helpHint');
			setHelpLookup((name, plugin) => helpIndex.bySymbol(name, plugin), hint, hint + ' · ' + ctx.i18n.t('help.offline'));
		};
		ctx.services.waitFor('helpIndex').then((idx) => {
			helpIndex = idx;
			if (latestContext) idx.setContext(latestContext);
			connectHelp();
		});
		ctx.subscriptions.add(ctx.i18n.onDidChange(connectHelp));
		ctx.subscriptions.add(() => {
			helpIndex = null;
			setHelpLookup(null);
		});

		/** klein -> Schreibweise; leer, solange kein Compiler geantwortet hat */
		let caseMap = new Map();

		// Plugins neben der Quelldatei gelten für dieses Programm (PLUGINS.md):
		// die Liste hängt am Ordner der Datei, die gebaut wird — bei offenem
		// Projekt dessen Hauptdatei, auch wenn eine Include-Datei im Unterordner
		// vorne ist (core/source-context.js). Neu geholt, wenn der Ordner wechselt
		// oder dort gespeichert wird (ein neu gebautes Plugin).
		const sources = ctx.services.tryGet('sourceContext');
		const activeSource = () => {
			if (sources) return sources.get().source;
			const d = ctx.documents.active;
			return d && d.kind === 'file' && d.uri && /\.bb$/i.test(d.uri) ? d.uri : '';
		};
		let sourceDir = null;
		let core = null;
		function publish(symbols) {
			const { commands, constants = [], keywords } = symbols;
			latestContext = symbols;
			helpIndex?.setContext(symbols);
			setCommands(commands, constants, keywords);
			caseMap = buildCaseMap([...keywords, ...commands.map(c => c.name), ...constants.map(k => k.name)]);
		}
		let seq = 0;
		const refresh = async () => {
			const source = activeSource();
			// Bis zur Antwort dürfen weder F1 noch Monaco Plugins des alten Ordners anbieten.
			if (core && sourceDir !== dirOf(source)) publish(core);
			sourceDir = dirOf(source);
			const mine = ++seq;
			try {
				const symbols = await ctx.services.get('toolchain').context(source);
				if (mine !== seq) return; // eine neuere Anfrage ist unterwegs
				core = { commands: symbols.commands.filter(c => !c.plugin), keywords: symbols.keywords };
				publish(symbols);
				const count = symbols.commands.length;
				console.info(`[language-blitz] ${count} eingebaute Befehle, ${symbols.keywords.length} Schlüsselwörter geladen.`);
			} catch (err) {
				if (mine !== seq) return;
				publish(core || { commands: [], keywords: [] });
				console.warn('[language-blitz] Befehlsliste nicht verfügbar:', err.message);
			}
		};

		// Nicht abwarten: die Aktivierung soll nicht am Compiler hängen.
		refresh();
		ctx.subscriptions.add(ctx.events.on('toolchain:changed', () => {
			core = null;
			publish({ commands: [], keywords: [] });
			refresh();
		}));
		const refreshIfMoved = () => {
			if (dirOf(activeSource()) !== sourceDir) refresh();
		};
		if (sources) ctx.subscriptions.add(sources.onDidChange(refreshIfMoved));
		else for (const name of ['activated', 'opened', 'renamed']) ctx.subscriptions.add(ctx.documents.on(name, refreshIfMoved));
		ctx.subscriptions.add(ctx.documents.on('saved', refresh));
		ctx.subscriptions.add(ctx.events.on('plugins:changed', refresh));

		// Include-Dateien für IntelliSense lesen, auch wenn sie nicht offen sind
		// (offene kennt der Editor ohnehin). Neu gelesen beim Öffnen, Speichern und
		// Wechseln — gebündelt, nicht je Tastendruck.
		let includeTimer = null;
		const scheduleIncludes = () => {
			clearTimeout(includeTimer);
			includeTimer = setTimeout(async () => {
				try {
					state.includes = await loadIncludes(ctx);
					setIncludePrograms(state.includes.map((i) => i.program));
				} catch (err) {
					console.warn('[language-blitz] Includes nicht lesbar:', err.message);
				}
			}, 300);
		};
		for (const name of ['opened', 'saved', 'activated', 'closed', 'renamed']) ctx.subscriptions.add(ctx.documents.on(name, scheduleIncludes));
		ctx.subscriptions.add(() => clearTimeout(includeTimer));
		scheduleIncludes();

		// Schreibweise korrigieren, sobald der Editor da ist
		ctx.services.waitFor('editor').then((editorService) => {
			const off = editorService.onDidMount((editor, monaco) => {
				attachCasing(editor, monaco, () => caseMap);
				goto.attach(editor, monaco);
			});
			ctx.subscriptions.add(off);
		});
	}
};

/**
 * Wie die Original-IDE: ein getipptes Wort wird zur Schreibweise der
 * Befehlsliste, sobald der Cursor es verlässt. Angefasst werden nur Zeilen,
 * die der Benutzer selbst bearbeitet hat — eine geöffnete Datei bleibt, wie
 * sie ist, auch wenn man durch sie hindurchklickt.
 *
 * Eine bearbeitete Zeile ist "offen", bis der Cursor sie verlässt: solange er
 * darin steht, wird jedes Wort außer dem am Cursor schon korrigiert, das
 * Wort am Cursor erst, wenn er weiterrückt.
 */
function attachCasing(editor, monaco, getMap) {
	/** Eigene Änderung: löst keine neue Korrektur aus. */
	let applying = false;
	/** Rückgängig/Wiederholen/Laden: die folgende Cursorbewegung soll nichts korrigieren. */
	let skip = false;
	/** @type {Set<number>} bearbeitete Zeilen, die noch nicht abgeschlossen sind */
	let open = new Set();

	function fix(lines, cursor) {
		const model = editor.getModel();
		const map = getMap();
		if (!model || !map.size) return;
		const edits = [];
		for (const line of lines) {
			if (line < 1 || line > model.getLineCount()) continue;
			const column = cursor && cursor.lineNumber === line ? cursor.column : null;
			for (const e of casingEdits(model.getLineContent(line), map, column)) {
				edits.push({ range: new monaco.Range(line, e.startColumn, line, e.endColumn), text: e.text });
			}
		}
		if (!edits.length) return;
		applying = true;
		try {
			// executeEdits legt keinen eigenen Rückgängig-Schritt an: die Korrektur
			// gehört zur Eingabe, die sie ausgelöst hat.
			editor.executeEdits('blitz-casing', edits);
		} finally {
			applying = false;
		}
	}

	const subs = [
		editor.onDidChangeModel(() => {
			open = new Set();
		}),
		editor.onDidChangeModelContent((e) => {
			if (applying) return;
			if (e.isFlush || e.isUndoing || e.isRedoing) {
				skip = true;
				open = new Set();
				// Falls danach keine Cursorbewegung kommt, das Merken nicht hängen lassen
				setTimeout(() => { skip = false; }, 0);
				return;
			}
			for (const change of e.changes) {
				const extra = change.text.split('\n').length - 1;
				for (let i = 0; i <= extra; i++) open.add(change.range.startLineNumber + i);
			}
		}),
		editor.onDidChangeCursorPosition((e) => {
			if (applying) return;
			if (skip) {
				skip = false;
				return;
			}
			if (!open.size) return;
			fix([...open].sort((a, b) => a - b), e.position);
			// Nur die Zeile mit dem Cursor bleibt offen — dort kann noch getippt werden
			open = open.has(e.position.lineNumber) ? new Set([e.position.lineNumber]) : new Set();
		})
	];

	return () => {
		for (const s of subs) s.dispose();
	};
}
