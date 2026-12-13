// Quellkontext: zu welcher Quelldatei Vervollständigung, Hilfe und Plugin-
// Liste gehören (HELP_PLAN.md, H0).
//
// Der Compiler sucht Plugins in `plugins/` neben der Datei, die er baut
// (PLUGINS.md, PL7). Gebaut wird bei offenem Projekt dessen Hauptdatei, egal
// welche Datei vorne ist (projects.buildTarget, PLAN.md P9), sonst die aktive
// Datei. Damit eine Include-Datei im Unterordner dieselben Plugins zeigt, die
// der Build sieht, fragen alle hier nach statt selbst den Ordner der aktiven
// Datei zu nehmen.
//
//   get()            { source, origin, project }
//                    origin: 'project'    Hauptdatei des offenen Projekts
//                            'file'       die aktive .bb-Datei
//                            'remembered' eine Seite (Hilfe, Einstellungen) ist vorne:
//                                         die zuletzt aktive .bb-Datei
//                            'none'       keine Quelle: nur die Plugins von BLTZNXT
//   onDidChange(fn)  fn(ctx) nur, wenn sich source, origin oder project ändern
//
// Läuft ohne DOM und ohne Electron (Tests).

import { createEmitter } from './events.js';

const isSource = (doc) => Boolean(doc && doc.kind === 'file' && doc.uri && /\.bb$/i.test(doc.uri));

/**
 * @param {{
 *   documents: { active: any, on(name: string, fn: Function): () => void },
 *   events?: { on(name: string, fn: Function): () => void },
 *   projects?: () => ({ buildTarget(): ({ file: string, projectName?: string } | null) } | null | undefined)
 * }} deps  `projects` wird bei jedem Aufruf neu geholt: der Dienst kommt erst
 *          mit seiner Erweiterung, der Kontext gilt schon vorher.
 */
export function createSourceContext({ documents, events, projects = () => null }) {
	const emitter = createEmitter();
	/** zuletzt aktive Quelldatei, für Seiten wie die Hilfe */
	let remembered = '';
	let last = { source: '', origin: 'none', project: '' };

	function compute() {
		const active = documents.active;
		if (isSource(active)) remembered = active.uri;
		let target = null;
		try {
			target = projects()?.buildTarget() ?? null;
		} catch {
			target = null;
		}
		if (target && target.file) return { source: target.file, origin: 'project', project: target.projectName || '' };
		if (isSource(active)) return { source: active.uri, origin: 'file', project: '' };
		if (active && remembered) return { source: remembered, origin: 'remembered', project: '' };
		return { source: '', origin: 'none', project: '' };
	}

	const same = (a, b) => Boolean(a && b && a.source === b.source && a.origin === b.origin && a.project === b.project);

	function update() {
		const next = compute();
		if (same(next, last)) return;
		last = next;
		emitter.emit('change', { ...next });
	}

	function forget(doc) {
		// Eine geschlossene oder umbenannte Datei ist keine gültige Erinnerung mehr
		if (doc && doc.uri && doc.uri === remembered && documents.active !== doc) remembered = '';
	}

	const offs = [];
	for (const name of ['activated', 'opened', 'renamed']) offs.push(documents.on(name, update));
	offs.push(documents.on('closed', (doc) => {
		forget(doc);
		update();
	}));
	if (events) offs.push(events.on('project:changed', update));

	return {
		get() {
			const now = compute();
			if (!same(now, last)) update();
			return { ...now };
		},
		/** @param {(ctx: {source: string, origin: string, project: string}) => void} fn */
		onDidChange: (fn) => emitter.on('change', fn),
		/** Neu bestimmen, z. B. nachdem sich die Hauptdatei des Projekts geändert hat */
		refresh: update,
		dispose() {
			for (const off of offs.splice(0)) if (typeof off === 'function') off();
		}
	};
}
