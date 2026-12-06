// Der Debugger im Editor: Punkte am Rand, die aktuelle Zeile, der Laufzeitfehler
// über seiner Zeile. Monaco steckt nur hier.
//
// Die Punkte sind Dekorationen des Modells und wandern beim Bearbeiten mit;
// nach jeder Änderung liest die Liste der Haltepunkte die neuen Zeilen ab.

import { LANGUAGE_ID } from '../language-blitz/blitz3d.js';
import { chainAt } from '../language-blitz/definition.js';
import { fileOf } from './breakpoints.js';

const MAX_HOVER = 500;

/** Der Ausdruck am Cursor, oder was markiert ist. */
export function expressionAtCursor(editor) {
	const model = editor.getModel();
	const selection = editor.getSelection();
	if (!model || !selection) return '';
	if (!selection.isEmpty()) return selection.startLineNumber === selection.endLineNumber ? model.getValueInRange(selection) : '';
	return chainAt(model.getLineContent(selection.startLineNumber), selection.startColumn)?.text ?? '';
}

export function attachEditor(editor, monaco, ctx, controller) {
	const { documents } = ctx;
	const { breakpoints } = controller;
	const GLYPH = monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN;
	const STICKY = monaco.editor.TrackedRangeStickiness.NeverGrowsWhenTypingAtEdges;
	/** Dekorationen der Haltepunkte je Modell: Nummer der Dekoration -> Zeile */
	const points = new WeakMap();
	let place = null; // Dekorationen der aktuellen Zeile
	let hover = null;
	let zone = null;

	const docHere = () => {
		const doc = documents.active;
		return doc && doc.kind !== 'page' && editor.getModel() ? doc : null;
	};

	// ---- Haltepunkte ------------------------------------------------------------

	function paintPoints() {
		const doc = docHere();
		const model = editor.getModel();
		if (!doc) return;
		const file = fileOf(doc);
		const lines = breakpoints.lines(file).filter((n) => n <= model.getLineCount());
		const ids = model.deltaDecorations(points.get(model) ?? [], lines.map((line) => ({
			range: new monaco.Range(line, 1, line, 1),
			options: {
				glyphMarginClassName: 'debug-point' + (breakpoints.isOff(file, line) ? ' off' : ''),
				stickiness: STICKY
			}
		})));
		points.set(model, ids);
	}

	function readPoints(e) {
		const doc = docHere();
		const model = editor.getModel();
		if (!doc) return;
		// Der ganze Text kam neu: die Dekorationen sind weg, die Zeilen gelten weiter
		if (e.isFlush) return paintPoints();
		const ids = points.get(model) ?? [];
		if (ids.length) breakpoints.set(fileOf(doc), ids.map((id) => model.getDecorationRange(id)).filter(Boolean).map((r) => r.startLineNumber));
	}

	// ---- Wo das Programm steht -----------------------------------------------------

	function paintPlace() {
		const doc = docHere();
		const at = doc ? controller.placeIn(doc) : null;
		const line = at ? Math.min(at.line, editor.getModel().getLineCount()) : 0;
		place.set(at ? [{
			range: new monaco.Range(line, 1, line, 1),
			options: {
				isWholeLine: true,
				className: at.message ? 'debug-line failed' : at.top ? 'debug-line' : 'debug-line caller',
				glyphMarginClassName: at.top ? 'debug-arrow' : 'debug-arrow caller',
				stickiness: STICKY
			}
		}] : []);
		editor.changeViewZones((zones) => {
			if (zone !== null) zones.removeZone(zone);
			zone = null;
			if (!at || !at.message) return;
			const dom = document.createElement('div');
			dom.className = 'debug-error';
			dom.textContent = `${ctx.i18n.t('debug.status.exception')}: ${at.message}`;
			zone = zones.addZone({ afterLineNumber: line - 1, heightInLines: at.message.split('\n').length, domNode: dom });
		});
	}

	// ---- Wert unter dem Mauszeiger ---------------------------------------------------

	const hovers = monaco.languages.registerHoverProvider(LANGUAGE_ID, {
		async provideHover(model, position) {
			if (model !== editor.getModel() || !controller.shown) return null;
			const chain = chainAt(model.getLineContent(position.lineNumber), position.column);
			const value = chain ? await controller.evaluate(chain.text) : null;
			if (value === null) return null; // ein Befehl, eine Funktion, ein Schlüsselwort
			const text = value.length > MAX_HOVER ? `${value.slice(0, MAX_HOVER)}...` : value;
			return {
				range: new monaco.Range(position.lineNumber, chain.start + 1, position.lineNumber, chain.end + 1),
				contents: [{ value: `~~~~\n${chain.text} = ${text}\n~~~~` }]
			};
		}
	});

	// ---- Maus am Rand ------------------------------------------------------------------

	const subs = [
		editor.onMouseDown((e) => {
			if (e.target.type === GLYPH && e.event.leftButton) controller.toggleBreakpoint(e.target.position.lineNumber);
		}),
		editor.onMouseMove((e) => {
			const line = e.target.type === GLYPH && docHere() ? e.target.position.lineNumber : 0;
			hover.set(line ? [{ range: new monaco.Range(line, 1, line, 1), options: { glyphMarginClassName: 'debug-point hint' } }] : []);
		}),
		editor.onMouseLeave(() => hover.clear()),
		editor.onDidChangeModelContent(readPoints),
		editor.onDidChangeModel(() => {
			zone = null; // die Zonen gehen mit dem Modell
			paintPoints();
			paintPlace();
		})
	];
	place = editor.createDecorationsCollection();
	hover = editor.createDecorationsCollection();
	const off = controller.onDidChange((what) => {
		if (what === 'breakpoints') paintPoints();
		if (what === 'halt' || what === 'session') paintPlace();
	});
	paintPoints();
	paintPlace();

	return () => {
		off();
		hovers.dispose();
		for (const sub of subs) sub.dispose();
	};
}
