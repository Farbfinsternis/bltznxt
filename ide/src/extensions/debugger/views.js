// Die Ansichten des Debuggers: Variablen, Überwachen, Aufrufliste, Debug-Log.

import { h } from '../../shell/dom.js';

const basename = (p) => String(p).split(/[\\/]/).pop();

function panel(el, title, ...body) {
	el.classList.add('debug-view');
	const head = h('div', { class: 'outline-title debug-title' });
	el.append(head, ...body);
	return () => { head.textContent = title(); };
}

/**
 * Ein Baum von Werten (session.js): aufklappen, ändern. `draw` zeichnet die
 * Ansicht neu, `fail` zeigt, warum ein Wert nicht ging.
 */
function createTree(ctx, controller, { draw, fail }) {
	const t = ctx.i18n.t;
	/** Gerade wird getippt: so lange nicht neu zeichnen. */
	let editing = false;

	function row(node, depth) {
		const isOpen = Boolean(node.ref) && controller.isOpen(node);
		const name = node.scope ? t(`debug.scope.${node.scope}`) : node.name;
		const value = h('span', { class: 'debug-value' + (node.bad ? ' bad' : controller.differs(node) ? ' changed' : ''), text: node.value });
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
			value.addEventListener('dblclick', () => {
				// Ein Objekt lässt sich nur auf Null setzen
				if (!ctx.context.get('debug.failed')) edit(value, node.ref ? 'Null' : node.value, (text) => controller.setValue(node, text));
			});
		}
		return el;
	}

	/** Ein Feld an Stelle von `target`. @param {(text: string) => Promise<string | void>} apply  gibt zurück, warum es nicht ging */
	function edit(target, text, apply) {
		if (editing) return;
		editing = true;
		const input = h('input', { class: 'debug-input', type: 'text', spellcheck: 'false' });
		input.value = text;
		target.replaceWith(input);
		input.focus();
		input.select();
		let done = false;
		const end = () => {
			if (done) return;
			done = true;
			editing = false;
			draw();
		};
		input.addEventListener('click', (ev) => ev.stopPropagation());
		input.addEventListener('blur', end);
		input.addEventListener('keydown', async (ev) => {
			if (ev.key === 'Escape') return end();
			if (ev.key !== 'Enter') return;
			const why = await apply(input.value);
			if (!why) return end();
			input.classList.add('bad');
			input.title = why;
			fail(why);
		});
	}

	/** Die Zeilen eines Knotens und dessen, was darunter offen ist. */
	function rows(node, depth = 0) {
		const below = node.ref && controller.isOpen(node) ? node.children || [] : [];
		return [row(node, depth), ...below.flatMap((c) => rows(c, depth + 1))];
	}

	const offs = [
		controller.onDidChange((what) => {
			// Das Programm läuft weiter: die Eingabe gilt nicht mehr
			if (what === 'halt' || what === 'session') editing = false;
			if (what !== 'log' && what !== 'breakpoints') draw();
		}),
		ctx.i18n.onDidChange(draw)
	];
	return { rows, edit, get editing() { return editing; }, dispose: () => offs.forEach((off) => off()) };
}

export function mountVariables(el, ctx, controller) {
	const t = ctx.i18n.t;
	const note = h('div', { class: 'debug-note', hidden: true });
	const list = h('div', { class: 'debug-list', role: 'tree' });
	const renderTitle = panel(el, () => t('debug.variables'), note, list);
	const tree = createTree(ctx, controller, {
		draw: render,
		fail(why) {
			note.textContent = why;
			note.hidden = false;
		}
	});

	function render() {
		if (tree.editing) return;
		renderTitle();
		const shown = controller.shown;
		note.hidden = !shown || !controller.sourceChanged;
		note.textContent = note.hidden ? '' : t('debug.changed');
		if (!shown) return list.replaceChildren(h('div', { class: 'outline-empty', text: t('debug.running') }));
		const top = list.scrollTop;
		list.replaceChildren(...shown.roots.flatMap((node) => tree.rows(node)));
		list.scrollTop = top;
	}

	render();
	return tree.dispose;
}

export function mountWatches(el, ctx, controller) {
	const t = ctx.i18n.t;
	const list = h('div', { class: 'debug-list', role: 'tree' });
	const add = h('input', { class: 'outline-filter debug-add', type: 'text', spellcheck: 'false' });
	const renderTitle = panel(el, () => t('debug.watches'), list, add);
	el.classList.add('debug-watches');
	const tree = createTree(ctx, controller, { draw: render, fail() {} });
	add.addEventListener('keydown', async (ev) => {
		if (ev.key !== 'Enter' || !add.value.trim()) return;
		const text = add.value;
		add.value = '';
		await controller.setWatch(text);
		list.scrollTop = list.scrollHeight;
	});

	function render() {
		if (tree.editing) return;
		renderTitle();
		add.placeholder = t('debug.watches.add');
		const top = list.scrollTop;
		list.replaceChildren(...controller.watches.flatMap((node) => {
			const [head, ...below] = tree.rows(node);
			const name = head.querySelector('.debug-name');
			name.title = t('debug.watches.edit');
			name.addEventListener('click', (ev) => ev.stopPropagation());
			name.addEventListener('dblclick', () => tree.edit(name, node.name, (text) => controller.setWatch(text, node.watch)));
			head.append(h('button', {
				class: 'debug-remove', type: 'button', text: '×', title: t('debug.watches.remove'), 'aria-label': t('debug.watches.remove'),
				onclick: (ev) => {
					ev.stopPropagation();
					controller.setWatch('', node.watch);
				}
			}));
			return [head, ...below];
		}));
		list.scrollTop = top;
	}

	render();
	return tree.dispose;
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
