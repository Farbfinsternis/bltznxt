// Erweiterung "outline": die Sprungliste (PLAN.md, P14).
//
// In der rechten Seitenleiste, wie die Listen funcs/types/labels der
// Original-IDE: Functions, Types, Labels, Konstanten und Globals der aktiven
// Datei, je Abschnitt auf- und zuklappbar, mit Filterfeld. Ein Klick springt
// zur Zeile; der Eintrag, in dem der Cursor steht, ist hervorgehoben.
//
// Gelesen wird mit dem Scanner von IntelliSense (language-blitz/intel.js) —
// bei jeder Änderung neu, kurz verzögert.

import { scanProgram } from '../language-blitz/intel.js';
import messages from './messages.js';

const SECTIONS = ['functions', 'types', 'labels', 'constants', 'globals'];
const REFRESH_DELAY_MS = 150;

export default {
	id: 'outline',
	dependsOn: ['editor'],

	messages,

	contributes: {
		views: [
			{
				id: 'outline',
				location: 'sidebar-right',
				title: 'outline.title',
				order: 10,
				when: 'document.active',
				mount: (el, ctx) => mountOutline(el, ctx)
			}
		]
	}
};

/**
 * Die Einträge der Sprungliste aus einem Quelltext.
 * @param {string} text
 * @returns {Record<string, Array<{ name: string, line: number, endLine?: number, detail: string }>>}
 */
export function outlineOf(text) {
	const p = scanProgram(text);
	const suffix = (e) => `${e.suffix || ''}${e.type ? '.' + e.type : ''}`;
	return {
		functions: p.functions.map((f) => ({
			name: f.name,
			line: f.line,
			endLine: f.endLine,
			detail: `(${f.params.map((x) => x.name + (x.suffix || '')).join(', ')})`
		})),
		types: p.types.map((t) => ({ name: t.name, line: t.line, detail: '' })),
		labels: p.labels.map((l) => ({ name: l.name, line: l.line, detail: '' })),
		constants: p.constants.map((c) => ({ name: c.name + (c.suffix || ''), line: c.line, detail: c.value ? `= ${c.value}` : '' })),
		globals: p.globals.map((g) => ({ name: g.name, line: g.line, detail: suffix(g) }))
	};
}

function mountOutline(el, ctx) {
	const { documents, i18n, state } = ctx;
	const t = (k, p) => i18n.t(k, p);
	el.classList.add('outline');

	const filter = document.createElement('input');
	filter.type = 'search';
	filter.className = 'outline-filter';
	filter.spellcheck = false;
	const head = document.createElement('div');
	head.className = 'outline-head';
	const title = document.createElement('div');
	title.className = 'outline-title';
	head.append(title, filter);
	const listEl = document.createElement('div');
	listEl.className = 'outline-list';
	listEl.setAttribute('role', 'tree');
	el.append(head, listEl);

	/** zugeklappte Abschnitte */
	let collapsed = new Set(state.get('outline.collapsed', []));
	let outline = outlineOf('');
	let cursorLine = 0;
	let timer = null;

	const reveal = (line) => {
		const editor = ctx.services.tryGet('editor');
		if (editor) {
			editor.reveal(line, 1);
			editor.focus();
		}
	};

	/** Der innerste Eintrag, in dem der Cursor steht (eine Function), sonst der letzte davor. */
	function currentKey() {
		const fn = outline.functions.find((f) => cursorLine >= f.line && cursorLine <= (f.endLine || f.line));
		return fn ? `functions:${fn.line}` : null;
	}

	function render() {
		title.textContent = t('outline.title');
		filter.placeholder = t('outline.filter');
		const query = filter.value.trim().toLowerCase();
		const active = currentKey();
		const nodes = [];
		let total = 0;
		for (const section of SECTIONS) {
			const entries = outline[section].filter((e) => !query || e.name.toLowerCase().includes(query));
			if (!entries.length && (query || !outline[section].length)) continue;
			total += entries.length;
			const open = query ? true : !collapsed.has(section);
			const header = document.createElement('button');
			header.type = 'button';
			header.className = 'outline-section' + (open ? ' open' : '');
			header.dataset.section = section;
			header.setAttribute('aria-expanded', String(open));
			header.textContent = `${open ? '▾' : '▸'} ${t('outline.' + section)} (${entries.length})`;
			header.addEventListener('click', () => {
				if (collapsed.has(section)) collapsed.delete(section);
				else collapsed.add(section);
				state.set('outline.collapsed', [...collapsed]);
				render();
			});
			nodes.push(header);
			if (!open) continue;
			for (const entry of entries) {
				const row = document.createElement('div');
				const key = `${section}:${entry.line}`;
				row.className = 'outline-item' + (key === active ? ' active' : '');
				row.setAttribute('role', 'treeitem');
				row.dataset.line = String(entry.line);
				row.dataset.section = section;
				const name = document.createElement('span');
				name.className = 'outline-name';
				name.textContent = entry.name;
				const detail = document.createElement('span');
				detail.className = 'outline-detail';
				detail.textContent = entry.detail;
				row.append(name, detail);
				row.title = `${entry.name}${entry.detail ? ' ' + entry.detail : ''} — ${t('outline.line', { line: entry.line })}`;
				row.addEventListener('click', () => reveal(entry.line));
				nodes.push(row);
			}
		}
		if (!total) {
			const empty = document.createElement('div');
			empty.className = 'outline-empty';
			empty.textContent = query ? t('outline.noMatch') : t('outline.empty');
			nodes.push(empty);
		}
		listEl.replaceChildren(...nodes);
	}

	function refresh() {
		timer = null;
		const doc = documents.active;
		outline = outlineOf(doc && doc.kind !== 'page' ? doc.text : '');
		render();
	}

	function schedule() {
		if (timer !== null) clearTimeout(timer);
		timer = setTimeout(refresh, REFRESH_DELAY_MS);
	}

	// Filter: Enter springt zum ersten Treffer, Escape leert
	filter.addEventListener('input', render);
	filter.addEventListener('keydown', (ev) => {
		if (ev.key === 'Escape') {
			filter.value = '';
			render();
		} else if (ev.key === 'Enter') {
			const first = listEl.querySelector('.outline-item');
			if (first) reveal(Number(first.dataset.line));
		}
	});

	// Hervorhebung folgt dem Cursor
	let offMount = () => {};
	let cursorSub = null;
	let unmounted = false;
	ctx.services.waitFor('editor').then((editorService) => {
		if (unmounted) return;
		offMount = editorService.onDidMount((editor) => {
			if (cursorSub) cursorSub.dispose();
			cursorSub = editor.onDidChangeCursorPosition((e) => {
				const before = currentKey();
				cursorLine = e.position.lineNumber;
				if (currentKey() !== before) render();
			});
		});
	});

	const subs = [
		documents.on('activated', refresh), // Wechsel des Tabs: sofort
		documents.on('changed', (doc) => {
			if (documents.active && doc.id === documents.active.id) schedule();
		}),
		documents.on('closed', schedule),
		i18n.onDidChange(render)
	];
	refresh();

	return () => {
		unmounted = true;
		if (timer !== null) clearTimeout(timer);
		for (const off of subs) off();
		offMount();
		if (cursorSub) cursorSub.dispose();
	};
}
