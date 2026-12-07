// Der Debugger ohne Oberfläche: Sitzung, Halt, Schritte, Aufrufe, Werte.
//
// Das Programm spricht das Debug Adapter Protocol (DEBUGGER.md); der Dienst
// "debug" im Main-Prozess hält die Verbindung. Hier steht, was die IDE davon
// weiß. Wer etwas zeigt (editor.js, views.js), hört auf `onDidChange`.
//
// Es gibt eine Sitzung zur Zeit. Startet ein zweites Programm, läuft das
// erste ohne Debugger weiter.
//
// Kontext: debug.active (Sitzung), debug.halted, debug.failed (Laufzeitfehler),
// debug.shown (hat schon gehalten: Ansichten zeigen), debug.hasLog,
// debug.hasBreakpoints

import { chunks, createBreakpoints, fileOf, mapLine, sameKey } from './breakpoints.js';

const MAX_LOG = 5000;
const MAX_CALLS = 200;
// Ein Schritt hält meist nach Millisekunden wieder: so lange bleibt alles
// stehen, sonst flackern Ansichten und Knöpfe
const SETTLE_MS = 150;
const REASONS = new Set(['breakpoint', 'step', 'pause', 'entry', 'exception']);

export function createController(ctx) {
	const { documents, settings, state, context, platform, i18n } = ctx;
	const t = i18n.t;
	const breakpoints = createBreakpoints(state.get('debug.breakpoints', []));
	const listeners = new Set();
	/** Was beim Start im Editor stand, nach Token des Laufs. @type {Map<string, object>} */
	const starts = new Map();
	/** Unter welchem Namen ein Dokument seine Haltepunkte hat. @type {Map<number, string>} */
	const names = new Map();
	/** @type {null | object} die Sitzung */
	let s = null;
	/** Die letzte, auch nach ihrem Ende: das Debug-Log verweist noch auf sie. */
	let last = null;
	/** @type {Array<{ text: string, file?: string, line?: number }>} */
	let log = [];
	let logDropped = 0;
	/** Aufgeklappte Knoten, nach Pfad; bleibt über Halte und Sitzungen. */
	const open = new Set(['Local']);

	/** Überwachte Ausdrücke, über alle Sitzungen. @type {string[]} */
	let watches = [state.get('debug.watches', [])].flat().filter((x) => typeof x === 'string' && x);

	const files = () => ctx.services.get('files');

	function changed(what) {
		context.set('debug.active', Boolean(s));
		context.set('debug.halted', Boolean(s && s.shown));
		context.set('debug.failed', Boolean(s && s.shown && s.shown.failed));
		context.set('debug.shown', Boolean(s && s.everHalted));
		context.set('debug.hasLog', log.length > 0);
		context.set('debug.hasBreakpoints', breakpoints.any);
		for (const fn of listeners) fn(what);
	}

	/** Eine Anfrage an das Programm; wirft, wenn es ablehnt. */
	async function ask(session, command, args = {}) {
		const r = await platform.invoke('debug', 'request', session.token, command, args);
		if (r.error) throw new Error(r.error);
		return r.body;
	}

	// ---- Quelltext: im Programm und im Editor --------------------------------------

	const docFor = (file) => documents.list().find((d) => d.kind !== 'page' && sameKey(fileOf(d)) === sameKey(file)) ?? null;
	// Ein namenloser Tab läuft als Datei im Temp-Ordner (build-run); er bleibt
	// derselbe, auch wenn er inzwischen einen Namen hat
	const pathOf = (session, doc, file) => (session.scratchFile && doc && doc.id === session.docId ? session.scratchFile : file);
	/** Das Dokument zu einem Pfad des Programms, wenn es offen ist. */
	const docOf = (session, path) =>
		session.scratchFile && sameKey(path) === sameKey(session.scratchFile) ? documents.get(session.docId) ?? null : docFor(path);
	const remember = (session, doc) => {
		if (doc.kind !== 'page' && !session.texts.has(doc.id)) session.texts.set(doc.id, doc.text);
	};
	const toEditor = (session, doc, line) => (doc && session.texts.has(doc.id) ? mapLine(session.texts.get(doc.id), doc.text, line) : line);
	const toProgram = (session, doc, line) => (doc && session.texts.has(doc.id) ? mapLine(doc.text, session.texts.get(doc.id), line) : line);
	const isChanged = (session, doc) => Boolean(doc && session.texts.has(doc.id) && session.texts.get(doc.id) !== doc.text);

	// ---- Haltepunkte ------------------------------------------------------------------

	async function sendBreakpoints(session, file) {
		const doc = docFor(file);
		const lines = breakpoints.lines(file);
		const wanted = lines.map((n) => toProgram(session, doc, n));
		const key = sameKey(file);
		if ((session.sent.get(key) ?? '') === wanted.join()) return;
		session.sent.set(key, wanted.join());
		const { breakpoints: got } = await ask(session, 'setBreakpoints', {
			source: { path: pathOf(session, doc, file) },
			breakpoints: wanted.map((line) => ({ line }))
		});
		// Inzwischen schon wieder anders: die nächste Antwort gilt
		if (session !== s || breakpoints.lines(file).join() !== lines.join()) return;
		const off = lines.filter((_, i) => !got[i] || !got[i].verified);
		if (!isChanged(session, doc)) {
			// Auf die Zeile rücken, auf der das Programm wirklich hält
			const real = lines.map((n, i) => (got[i] && got[i].verified ? got[i].line : n));
			session.sent.set(key, [...new Set(real)].sort((a, b) => a - b).join());
			breakpoints.set(file, real);
		}
		breakpoints.setOff(file, off);
	}

	function onBreakpoints(file) {
		state.set('debug.breakpoints', breakpoints.saved());
		changed('breakpoints');
		if (s && s.ready) sendBreakpoints(s, file).catch(() => {}); // das Programm ist gerade zu Ende
	}

	/** F9: die Zeile des Cursors, oder eine bestimmte. */
	function toggleBreakpoint(line) {
		const doc = documents.active;
		if (!doc || doc.kind === 'page') return;
		const at = line ?? ctx.services.tryGet('editor')?.monaco?.editor.getPosition()?.lineNumber;
		if (at) breakpoints.toggle(fileOf(doc), at);
	}

	// ---- Sitzung ------------------------------------------------------------------------

	async function begin(start, token) {
		if (s) await drop();
		s = {
			...start, token,
			ready: false, halted: false, everHalted: false, gameWasFront: false,
			halts: 0, // wie oft gehalten: eine Antwort vom letzten Halt gilt nicht mehr
			shown: null, // was die Ansichten zeigen
			before: null, // was sie beim vorigen Halt zeigten
			old: new Map(), // Werte vom vorigen Halt
			sent: new Map(), timer: null
		};
		const session = (last = s);
		log = [];
		logDropped = 0;
		for (const file of breakpoints.files()) breakpoints.setOff(file, []);
		changed('session');
		changed('log');
		try {
			await ask(session, 'initialize', { clientID: 'bltznxt-ide', adapterID: 'bltznxt', linesStartAt1: true, columnsStartAt1: true, pathFormat: 'path' });
			await ask(session, 'launch', { fullscreen: settings.get('program.debugFullscreen') });
			session.ready = true;
			for (const file of breakpoints.files()) await sendBreakpoints(session, file);
			await ask(session, 'configurationDone');
		} catch (err) {
			// Lieber ohne Debugger laufen als gar nicht: das Programm wartet noch
			console.warn(`[debugger] ${err.message}`);
			if (s === session) await drop();
		}
	}

	/** Die Sitzung loslassen; das Programm läuft weiter. */
	async function drop() {
		const { token } = s;
		finish();
		await platform.invoke('debug', 'detach', token);
	}

	function finish() {
		clearTimeout(s.timer);
		s = null;
		for (const file of breakpoints.files()) breakpoints.setOff(file, []);
		ctx.services.tryGet('statusbar')?.clear('debug.status');
		changed('session');
	}

	async function onStopped(session, body) {
		clearTimeout(session.timer);
		const halt = ++session.halts;
		session.halted = true;
		const gone = () => s !== session || session.halts !== halt || !session.halted;
		const { stackFrames, totalFrames } = await ask(session, 'stackTrace', { threadId: 1, levels: MAX_CALLS });
		if (gone()) return;
		const frames = stackFrames.map((f) => ({ id: f.id, name: f.name, path: f.source ? f.source.path : '', line: f.line, column: f.column }));
		const next = {
			halt, frames, more: Math.max(0, totalFrames - frames.length), frame: 0,
			reason: body.reason, failed: body.reason === 'exception', message: body.text || '', roots: [], watches: []
		};
		await loadValues(session, next).catch(() => {});
		if (gone()) return;
		session.everHalted = true;
		session.old = valuesOf(session.before);
		session.shown = session.before = next;
		ctx.services.tryGet('statusbar')?.setText('debug.status', t(`debug.status.${REASONS.has(next.reason) ? next.reason : 'step'}`));
		const was = await platform.invoke('debug', 'front', true);
		session.gameWasFront = session.gameWasFront || !was;
		if (gone()) return;
		await showFrame();
		changed('halt');
	}

	function running(session) {
		session.halted = false;
		clearTimeout(session.timer);
		session.timer = setTimeout(() => {
			if (s !== session || session.halted) return;
			session.shown = null;
			ctx.services.tryGet('statusbar')?.clear('debug.status');
			changed('halt');
		}, SETTLE_MS);
	}

	/** @param {'continue' | 'next' | 'stepIn' | 'stepOut'} command */
	async function resume(command) {
		const session = s;
		if (!session || !session.halted) return; // der letzte Schritt läuft noch
		running(session);
		// Das Spiel soll nach vorn: es stellt sich vor der Antwort hinter die IDE,
		// sonst bekäme ein Fenster den Fokus, das im Halt dazwischenkam. Nach einem
		// Laufzeitfehler endet es gleich, dann bleibt die IDE vorn
		const front = command === 'continue' && session.gameWasFront && !(session.shown && session.shown.failed);
		try {
			await ask(session, command, { threadId: 1, ...(front && { front }) });
		} catch {
			return; // zu Ende gegangen; das meldet die Verbindung
		}
		if (front && s === session) {
			session.gameWasFront = false;
			await platform.invoke('debug', 'front', false);
		}
	}

	async function pause() {
		if (s && !s.halted) await ask(s, 'pause', { threadId: 1 }).catch(() => {});
	}

	// ---- Aufrufe ---------------------------------------------------------------------------

	async function showFrame() {
		const frame = s.shown.frames[s.shown.frame];
		if (frame && frame.path) await goTo(frame.path, frame.line, frame.column);
	}

	/** Eine Stelle des Programms im Editor zeigen. */
	async function goTo(path, line, column = 1) {
		const session = s ?? last;
		const doc = docOf(session, path) ?? (sameKey(path) === sameKey(session.scratchFile) ? null : await files().openPath(path));
		if (!doc) return;
		documents.activate(doc.id);
		ctx.services.tryGet('editor')?.reveal(toEditor(session, doc, line), column);
	}

	async function selectFrame(index) {
		const session = s;
		const shown = session && session.shown;
		if (!shown || !shown.frames[index]) return;
		shown.frame = index;
		session.old = new Map(); // andere Variablen, kein Vergleich
		await loadValues(session, shown).catch(() => {});
		if (s !== session || session.shown !== shown || shown.frame !== index) return;
		await showFrame();
		changed('halt');
	}

	// ---- Werte -------------------------------------------------------------------------------
	//
	// Ein Knoten: { path, name, value, type, ref, count, base, editable, owner, children }
	//   ref/count  was sich nachladen lässt; count > 0: so viele nummerierte Einträge
	//   owner      Verweis, unter dem setVariable ihn findet
	//   children   null, solange nicht geladen

	async function loadValues(session, shown) {
		const index = shown.frame;
		const [roots, list] = await Promise.all([loadScopes(session, shown), loadWatches(session, shown)]);
		if (shown.frame !== index) return; // inzwischen ein anderer Aufruf
		shown.roots = roots;
		shown.watches = list;
	}

	function loadWatches(session, shown) {
		const frameId = shown.frames[shown.frame]?.id;
		return Promise.all(watches.map(async (expression, index) => {
			const node = {
				path: `Watch/${expression}`, scope: '', watch: index, name: expression, value: '', type: '', ref: 0, count: 0, base: 0,
				editable: false, owner: 0, children: null
			};
			try {
				const v = await ask(session, 'evaluate', { expression, frameId, context: 'watch' });
				Object.assign(node, { value: v.result, type: v.type || '', ref: v.variablesReference, count: v.indexedVariables || 0 });
				await loadOpen(session, node);
			} catch (err) {
				Object.assign(node, { value: err.message, bad: true });
			}
			return node;
		}));
	}

	/** Einen Ausdruck ändern (`index`), anhängen (ohne) oder mit '' entfernen. */
	async function setWatch(text, index = watches.length) {
		const expression = text.trim();
		const next = [...watches];
		next.splice(index, 1, ...(expression ? [expression] : []));
		watches = next.filter((x, i) => next.indexOf(x) === i);
		state.set('debug.watches', watches);
		const session = s;
		const shown = session && session.shown;
		if (shown && session.halted) {
			const list = await loadWatches(session, shown);
			if (s === session && session.shown === shown) shown.watches = list;
		}
		changed('values');
	}

	/** Der Wert eines Ausdrucks für den Mauszeiger, oder null: keine Variable, kein Halt. */
	async function evaluate(expression) {
		const session = s;
		if (!session || !session.shown || !session.halted) return null;
		const frameId = session.shown.frames[session.shown.frame]?.id;
		return ask(session, 'evaluate', { expression, frameId, context: 'hover' }).then((v) => v.result, () => null);
	}

	async function loadScopes(session, shown) {
		const frame = shown.frames[shown.frame];
		if (!frame) return [];
		const { scopes } = await ask(session, 'scopes', { frameId: frame.id });
		const roots = scopes.map((x) => ({
			path: x.name, scope: x.name, name: x.name, value: '', type: '', ref: x.variablesReference, count: 0, base: 0,
			editable: false, owner: 0, children: null
		}));
		await Promise.all(roots.map((n) => loadOpen(session, n)));
		return roots;
	}

	/** Was aufgeklappt war, gleich mitladen. */
	async function loadOpen(session, node) {
		if (!open.has(node.path) || !node.ref) return;
		await loadChildren(session, node);
		await Promise.all(node.children.map((c) => loadOpen(session, c)));
	}

	async function loadChildren(session, node) {
		const start = node.start ?? 0;
		const blocks = node.count ? chunks(start, node.count) : null;
		if (blocks) {
			node.children = blocks.map((b) => ({
				...node, path: `${node.path}/${b.start}+${b.count}`, scope: '', block: true, start: b.start, count: b.count,
				name: `${b.start + node.base} … ${b.start + b.count - 1 + node.base}`, value: '', type: '', editable: false, children: null
			}));
			return;
		}
		const page = node.count ? { filter: 'indexed', start, count: node.count } : {};
		const { variables } = await ask(session, 'variables', { variablesReference: node.ref, ...page });
		const types = node.scope === 'Types';
		node.children = variables.map((v) => ({
			path: `${node.path}/${v.name}`, scope: '', name: v.name, value: v.value, type: v.type || '',
			ref: v.variablesReference, count: v.indexedVariables || 0,
			base: types ? 1 : 0, // die Objekte eines Type zählen ab 1
			list: types,
			// Felder und ganze Listen nicht, Konstanten nicht, abgeschnittene Texte nicht
			editable: !types && !node.list && !v.indexedVariables && v.value.length < 10000 && !/^[([]/.test(v.value) &&
				!(v.presentationHint?.attributes || []).includes('readOnly'),
			owner: node.ref, children: null
		}));
	}

	async function toggleNode(node) {
		const session = s;
		if (open.delete(node.path)) return changed('values');
		open.add(node.path);
		if (session && !node.children) await loadOpen(session, node).catch(() => {});
		changed('values');
	}

	/** @returns {Promise<string>} warum es nicht ging, sonst '' */
	async function setValue(node, value) {
		const session = s;
		const shown = session && session.shown;
		if (!shown || !session.halted) return t('debug.running');
		try {
			await ask(session, 'setVariable', { variablesReference: node.owner, name: node.name, value });
		} catch (err) {
			return err.message;
		}
		// Derselbe Wert kann an mehreren Stellen stehen: alles neu lesen
		await loadValues(session, shown).catch(() => {});
		if (s === session && session.shown === shown) changed('values');
		return '';
	}

	/** Alle geladenen Werte nach Pfad; für "hat sich geändert" beim nächsten Halt. */
	function valuesOf(shown) {
		const out = new Map();
		if (!shown) return out;
		const call = shown.frames[shown.frame];
		const walk = (n) => {
			if (n.value) out.set(n.path, n.value);
			for (const c of n.children || []) walk(c);
		};
		for (const n of [...shown.roots, ...shown.watches]) walk(n);
		out.call = call ? `${shown.frames.length + shown.more - shown.frame} ${call.name}` : '';
		return out;
	}

	function differs(node) {
		if (!s || !s.shown) return false;
		const { old, shown } = s;
		if (!old.has(node.path) || old.get(node.path) === node.value) return false;
		// Lokale Variablen eines anderen Aufrufs sind andere, auch wenn sie gleich heißen;
		// ein überwachter Name kann eine sein
		const call = shown.frames[shown.frame];
		return !/^(Local|Watch)\//.test(node.path) || old.call === `${shown.frames.length + shown.more - shown.frame} ${call.name}`;
	}

	// ---- Ereignisse ---------------------------------------------------------------------------

	function addLog(body) {
		const text = String(body.output ?? '').replace(/\n$/, '');
		log.push({ text, file: body.source?.path, line: body.line });
		if (log.length > MAX_LOG + 500) {
			logDropped += log.length - MAX_LOG;
			log = log.slice(-MAX_LOG);
		}
		changed('log');
	}

	async function onEvent(ev) {
		if (ev.type === 'connected') {
			const start = starts.get(ev.token);
			if (start) await begin(start, ev.token);
			else await platform.invoke('debug', 'detach', ev.token);
			return;
		}
		if (!s || s.token !== ev.token) return;
		if (ev.type === 'closed' || ev.event === 'terminated') finish();
		else if (ev.event === 'stopped') await onStopped(s, ev.body);
		else if (ev.event === 'output') addLog(ev.body);
	}

	function start() {
		const subs = ctx.subscriptions;
		subs.add(ctx.events.on('build:started', (b) => {
			if (!b.debugger) return;
			const session = { file: b.file, scratchFile: b.scratchFile, docId: b.docId, texts: new Map() };
			for (const doc of documents.list()) remember(session, doc);
			starts.set(b.token, session);
		}));
		subs.add(ctx.events.on('build:finished', (b) => starts.delete(b.token)));
		subs.add(platform.on('debug:event', (ev) => {
			onEvent(ev).catch((err) => console.warn(`[debugger] ${err.message}`));
		}));
		subs.add(breakpoints.onDidChange(onBreakpoints));
		for (const doc of documents.list()) names.set(doc.id, fileOf(doc));
		subs.add(documents.on('opened', (doc) => {
			names.set(doc.id, fileOf(doc));
			if (s) remember(s, doc);
		}));
		subs.add(documents.on('renamed', (doc) => {
			breakpoints.move(names.get(doc.id), fileOf(doc));
			names.set(doc.id, fileOf(doc));
		}));
		subs.add(documents.on('changed', (doc) => s && s.shown && s.texts.has(doc.id) && changed('source')));
		subs.add(documents.on('closed', (doc) => {
			names.delete(doc.id);
			if (s) s.texts.delete(doc.id);
			if (!doc.uri) breakpoints.set(fileOf(doc), []);
		}));
		subs.add(() => s && clearTimeout(s.timer));
		changed('session');
	}

	return {
		start, breakpoints, toggleBreakpoint,
		clearBreakpoints: () => breakpoints.clear(),
		resume, pause, selectFrame, goTo, toggleNode, setValue, differs, setWatch, evaluate,
		/** Die überwachten Ausdrücke; im Halt mit Wert. */
		get watches() { return s && s.shown ? s.shown.watches : watches.map((name, watch) => ({ path: `Watch/${name}`, scope: '', watch, name, value: '', ref: 0 })); },
		isOpen: (node) => open.has(node.path),
		get shown() { return s ? s.shown : null; },
		get log() { return log; },
		get logDropped() { return logDropped; },
		/** Weicht ein Quelltext vom laufenden Programm ab? */
		get sourceChanged() { return Boolean(s) && documents.list().some((d) => isChanged(s, d)); },
		/** Wo das Programm in diesem Dokument steht: { line, column, top, message } oder null. */
		placeIn(doc) {
			const shown = s && s.shown;
			const frame = shown && shown.frames[shown.frame];
			if (!frame || !frame.path || !doc || docOf(s, frame.path) !== doc) return null;
			return { line: toEditor(s, doc, frame.line), column: frame.column, top: shown.frame === 0, message: shown.frame === 0 && shown.failed ? shown.message : '' };
		},
		/** @param {(what: string) => void} fn */
		onDidChange(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		}
	};
}
