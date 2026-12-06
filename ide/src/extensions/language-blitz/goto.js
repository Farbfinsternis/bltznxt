// Gehe zur Definition: F12 und Strg+Klick (DEBUGGER.md, DB6).
//
// Wo etwas deklariert ist, sagt definition.js. Hier kommen die Quelltexte dazu
// (die eigene Datei, Includes, andere offene) und der Sprung. Nicht über
// Monacos eigenen Mechanismus: der kennt nur Dateien, die schon offen sind.

import { scanProgram } from './intel.js';
import { findDefinition } from './definition.js';

const NOTE_MS = 4000;

/**
 * @param {any} ctx
 * @param {{ includes(): Array<{ file: string, text: string, program: any }>, resolveInclude(doc: any, name: string): Promise<string | null> }} files
 */
export function createGoto(ctx, files) {
	const { documents } = ctx;
	/** @type {WeakMap<object, { text: string, program: any }>} */
	const cache = new WeakMap();
	let noteTimer = null;

	function sourceOf(doc) {
		let hit = cache.get(doc);
		if (!hit || hit.text !== doc.text) cache.set(doc, (hit = { text: doc.text, program: scanProgram(doc.text) }));
		return { file: doc, text: hit.text, program: hit.program };
	}

	function definitionAt(model, position) {
		const doc = documents.active;
		if (!doc || doc.kind === 'page') return null;
		const others = documents.list().filter((d) => d !== doc && d.kind !== 'page');
		return findDefinition(
			{ line: model.getLineContent(position.lineNumber), lineNumber: position.lineNumber, column: position.column },
			[sourceOf(doc), ...files.includes(), ...others.map(sourceOf)]
		);
	}

	function note(text) {
		const bar = ctx.services.tryGet('statusbar');
		if (!bar) return;
		clearTimeout(noteTimer);
		bar.setText('language.note', text);
		noteTimer = setTimeout(() => bar.clear('language.note'), NOTE_MS);
	}

	async function go(editor, position = editor.getPosition()) {
		const model = editor.getModel();
		if (!model || !position) return;
		const def = definitionAt(model, position);
		if (!def) {
			const word = model.getWordAtPosition(position);
			return note(word ? ctx.i18n.t('edit.gotoDefinition.none', { name: word.word }) : ctx.i18n.t('edit.gotoDefinition.nothing'));
		}
		let file = def.file;
		if (def.include) {
			file = await files.resolveInclude(documents.active, def.include);
			if (!file) return note(ctx.i18n.t('edit.gotoDefinition.none', { name: def.include }));
		}
		const doc = typeof file === 'string' ? await ctx.services.get('files').openPath(file) : file;
		if (!doc) return;
		documents.activate(doc.id);
		if (!def.include) ctx.services.get('editor').reveal(def.line, def.column);
	}

	/** Mit gedrückter Strg-Taste ist ein bekannter Name unterstrichen und ein Klick springt. */
	function attach(editor, monaco) {
		const link = editor.createDecorationsCollection();
		const TEXT = monaco.editor.MouseTargetType.CONTENT_TEXT;
		const only = (e) => (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey;
		let last = null;
		const show = (position) => {
			const def = position ? definitionAt(editor.getModel(), position) : null;
			link.set(def ? [{
				range: new monaco.Range(position.lineNumber, def.start + 1, position.lineNumber, def.end + 1),
				options: { inlineClassName: 'goto-link' }
			}] : []);
		};
		const subs = [
			editor.onMouseMove((e) => {
				last = e.target.type === TEXT ? e.target.position : null;
				show(only(e.event) ? last : null);
			}),
			editor.onMouseLeave(() => {
				last = null;
				show(null);
			}),
			editor.onKeyDown((e) => (e.keyCode === monaco.KeyCode.Ctrl || e.keyCode === monaco.KeyCode.Meta) && show(last)),
			editor.onKeyUp(() => show(null)),
			editor.onMouseDown((e) => {
				if (e.target.type !== TEXT || !e.event.leftButton || !only(e.event.browserEvent)) return;
				if (!definitionAt(editor.getModel(), e.target.position)) return;
				show(null);
				// Erst den Klick zu Ende bringen: er setzt sonst danach den Cursor
				const position = e.target.position;
				setTimeout(() => go(editor, position), 0);
			})
		];
		return () => subs.forEach((s) => s.dispose());
	}

	return { go, attach, dispose: () => clearTimeout(noteTimer) };
}
