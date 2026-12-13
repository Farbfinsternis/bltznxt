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
//                                         die zuletzt aktive .bb-Datei, sofern noch offen
//                            'none'       keine Quelle: nur die Plugins von BLTZNXT
//   onDidChange(fn)  fn(ctx) nur, wenn sich source, origin oder project ändern
//
// Läuft ohne DOM und ohne Electron (Tests).

import { createEmitter } from './events.js';

const isSource = (doc) => Boolean(doc && doc.kind === 'file' && doc.uri && /\.bb$/i.test(doc.uri));

/**
 * @param {{
 *   documents: { active: any, list(): any[], on(name: string, fn: Function): () => void },
 *   events?: { on(name: string, fn: Function): () => void },
 *   projects?: () => ({ buildTarget(): ({ file: string, projectName?: string } | null) } | null | undefined)
 * }} deps  `projects` wird bei jedem Aufruf neu geholt: der Dienst kommt erst
 *          mit seiner Erweiterung, der Kontext gilt schon vorher.
 */
export function createSourceContext({ documents, events, projects = () => null }) {
	const emitter = createEmitter();
	/**
	 * Id der zuletzt aktiven Quelldatei, für Seiten wie die Hilfe. Die Id, nicht
	 * der Pfad: wird die Datei umbenannt, während die Hilfe vorne ist, gilt der
	 * neue Pfad; wird sie geschlossen oder ist sie keine .bb mehr, gilt keiner.
	 */
	let rememberedId = null;
	let last = { source: '', origin: 'none', project: '' };

	const rememberedDoc = () => {
		if (rememberedId === null) return null;
		const doc = documents.list().find((d) => d.id === rememberedId) || null;
		return isSource(doc) ? doc : null;
	};

	function compute() {
		const active = documents.active;
		if (isSource(active)) rememberedId = active.id;
		let target = null;
		try {
			target = projects()?.buildTarget() ?? null;
		} catch {
			target = null;
		}
		if (target && target.file) return { source: target.file, origin: 'project', project: target.projectName || '' };
		if (isSource(active)) return { source: active.uri, origin: 'file', project: '' };
		// Nur eine Seite (Hilfe, Einstellungen) erbt die letzte Quelle; eine
		// namenlose Datei oder eine andere Datei als .bb vorne heißt: keine Quelle.
		const doc = active && active.kind === 'page' ? rememberedDoc() : null;
		if (doc) return { source: doc.uri, origin: 'remembered', project: '' };
		return { source: '', origin: 'none', project: '' };
	}

	const same = (a, b) => Boolean(a && b && a.source === b.source && a.origin === b.origin && a.project === b.project);

	function update() {
		const next = compute();
		if (same(next, last)) return;
		last = next;
		emitter.emit('change', { ...next });
	}

	const offs = [];
	for (const name of ['activated', 'opened', 'renamed', 'closed']) offs.push(documents.on(name, update));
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
