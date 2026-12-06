// Die Ansichten des Debuggers: Variablen, Aufrufliste, Debug-Log.

import { h } from '../../shell/dom.js';

const basename = (p) => String(p).split(/[\\/]/).pop();

function panel(el, title, ...body) {
	el.classList.add('debug-view');
	const head = h('div', { class: 'outline-title debug-title' });
	el.append(head, ...body);
	return () => { head.textContent = title(); };
}

export function mountVariables(el, ctx, controller) {
	const t = ctx.i18n.t;
	const note = h('div', { class: 'debug-note', hidden: true });
	const list = h('div', { class: 'debug-list', role: 'tree' });
	const renderTitle = panel(el, () => t('debug.variables'), note, list);
	/** Der Knoten, dessen Wert gerade getippt wird: so lange nicht neu zeichnen. */
	let editing = null;

	function row(node, depth) {
		const isOpen = Boolean(node.ref) && controller.isOpen(node);
		const name = node.scope ? t(`debug.scope.${node.scope}`) : node.name;
		const value = h('span', { class: 'debug-value' + (controller.differs(node) ? ' changed' : ''), text: node.value });
		const el = h('div', {
			class: 'debug-row' + (node.scope ? ' scope' : ''),
			role: 'treeitem',
			'aria-expanded': node.ref ? String(isOpen) : null,
			'data-path': node.path,
			style: `padding-left: ${6 + depth * 12}px`,
			title: node.scope || node.block ? null : `${node.name} = ${node.value}` + (node.editable ? `\n${t('debug.edit')}` : ''),
			onclick: node.ref ? () => controller.toggleNode(node) : null
		},
			h('span', { class: 'debug-twisty', text: node.ref ? (isOpen ? '▾' : '▸') : '' }),
			h('span', { class: 'debug-name', text: name }),
			node.value ? h('span', { class: 'debug-equals', text: '=' }) : null,
			node.value ? value : null
		);
		if (node.editable) {
			value.classList.add('editable');
			// Ein Klick auf den Wert klappt nicht auf, sonst träfe der Doppelklick eine neue Zeile
			value.addEventListener('click', (ev) => ev.stopPropagation());
			value.addEventListener('dblclick', () => edit(node, value));
		}
		return el;
	}

	function edit(node, value) {
		if (editing || ctx.context.get('debug.failed')) return;
		editing = node;
		const input = h('input', { class: 'debug-input', type: 'text', spellcheck: 'false' });
		// Ein Objekt lässt sich nur auf Null setzen
		input.value = node.ref ? 'Null' : node.value;
		value.replaceWith(input);
		input.focus();
		input.select();
		let done = false;
		const end = () => {
			if (done) return;
			done = true;
			editing = null;
			render();
		};
		input.addEventListener('click', (ev) => ev.stopPropagation());
		input.addEventListener('blur', end);
		input.addEventListener('keydown', async (ev) => {
			if (ev.key === 'Escape') return end();
			if (ev.key !== 'Enter') return;
			const why = await controller.setValue(node, input.value);
			if (!why) return end();
			input.classList.add('bad');
			input.title = why;
			note.textContent = why;
			note.hidden = false;
		});
	}

	function render() {
		if (editing) return;
		renderTitle();
		const shown = controller.shown;
		note.hidden = !shown || !controller.sourceChanged;
		note.textContent = note.hidden ? '' : t('debug.changed');
		if (!shown) return list.replaceChildren(h('div', { class: 'outline-empty', text: t('debug.running') }));
		const rows = [];
		const add = (node, depth) => {
			rows.push(row(node, depth));
			if (node.ref && controller.isOpen(node)) for (const c of node.children || []) add(c, depth + 1);
		};
		for (const node of shown.roots) add(node, 0);
		const top = list.scrollTop;
		list.replaceChildren(...rows);
		list.scrollTop = top;
	}

	const offs = [
		controller.onDidChange((what) => {
			// Das Programm läuft weiter: die Eingabe gilt nicht mehr
			if (what === 'halt' || what === 'session') editing = null;
			if (what !== 'log' && what !== 'breakpoints') render();
		}),
		ctx.i18n.onDidChange(render)
	];
	render();
	return () => offs.forEach((off) => off());
}

export function mountCalls(el, ctx, controller) {
	const t = ctx.i18n.t;
	const list = h('div', { class: 'debug-list', role: 'list' });
	const renderTitle = panel(el, () => t('debug.calls'), list);
	el.classList.add('debug-calls');

	function render() {
		renderTitle();
		const shown = controller.shown;
		list.replaceChildren(...(shown ? shown.frames : []).map((f, i) =>
			h('div', {
				class: 'outline-item debug-call' + (i === shown.frame ? ' active' : ''),
				role: 'listitem',
				title: f.path ? `${f.path}:${f.line}` : null,
				onclick: () => controller.selectFrame(i)
			},
				// Der äußerste Aufruf ist immer das Hauptprogramm
				h('span', { class: 'outline-name', text: !shown.more && i === shown.frames.length - 1 ? t('debug.calls.main') : f.name }),
				h('span', { class: 'outline-detail', text: f.path ? `${basename(f.path)}:${f.line}` : '' })
			)
		));
		if (shown && shown.more) list.append(h('div', { class: 'outline-empty', text: t('debug.calls.more', { count: shown.more }) }));
	}

	const offs = [
		controller.onDidChange((what) => (what === 'halt' || what === 'session') && render()),
		ctx.i18n.onDidChange(render)
	];
	render();
	return () => offs.forEach((off) => off());
}

export function mountLog(el, ctx, controller) {
	const list = h('div', { class: 'output-list debug-log', role: 'log' });
	el.append(list);
	let next = 0; // Nummer der nächsten Zeile, seit Beginn der Sitzung
	let follow = true;
	let timer = null;

	const toBottom = () => { list.scrollTop = list.scrollHeight; };
	list.addEventListener('scroll', () => {
		if (list.clientHeight > 0) follow = list.scrollHeight - list.scrollTop - list.clientHeight < 24;
	});
	const observer = new ResizeObserver(() => follow && toBottom());
	observer.observe(list);

	const row = (line) => h('div', {
		class: 'output-line' + (line.file ? ' link' : ''),
		title: line.file ? `${basename(line.file)}:${line.line}` : null,
		onclick: line.file ? () => controller.goTo(line.file, line.line) : null,
		text: line.text
	});

	// Ein Spiel schreibt leicht hunderte Zeilen je Sekunde: gesammelt anhängen
	function render() {
		timer = null;
		const { log, logDropped } = controller;
		list.append(...log.slice(Math.max(next - logDropped, 0)).map(row));
		next = logDropped + log.length;
		while (list.childElementCount > log.length) list.firstChild.remove();
		if (follow) toBottom();
	}

	const off = controller.onDidChange((what) => {
		if (what === 'session' && !controller.log.length) {
			list.replaceChildren(); // eine neue Sitzung beginnt leer
			next = 0;
			follow = true;
		} else if (what === 'log' && timer === null) timer = setTimeout(render, 50);
	});
	render();
	return () => {
		clearTimeout(timer);
		observer.disconnect();
		off();
	};
}
