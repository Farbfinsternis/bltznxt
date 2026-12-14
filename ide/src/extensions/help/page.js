import { h } from '../../shell/dom.js';
import { search, visit, pluginStatus } from './catalog.js';

async function read(path) {
	const response = await fetch('help/' + path);
	if (!response.ok) throw new Error('Missing help file');
	return response;
}

export function mountHelp(root, ctx, state) {
	const t = key => ctx.i18n.t(key);
	const current = () => state.entries[state.cursor];
	const button = (text, onclick, props) => h('button', { type: 'button', text, onclick, ...props });
	const field = key => h('input', { type: 'search', placeholder: t(key), 'aria-label': t(key) });
	const searchBox = field('help.search');
	const find = field('help.find');
	find.hidden = true;
	const list = h('nav', { 'aria-label': t('help.title') });
	const body = h('article', { tabindex: '-1' });
	const crumb = h('span', { class: 'help-path' });
	const back = button('←', () => move(-1), { title: t('help.back'), 'aria-label': t('help.back') });
	const forward = button('→', () => move(1), { title: t('help.forward'), 'aria-label': t('help.forward') });
	const home = button(t('help.home'), () => go(''));
	const frame = h('section', { class: 'help-view' },
		h('header', {}, back, forward, home, crumb, find),
		h('aside', {}, searchBox, list), body);
	root.replaceChildren(frame);

	let items, activeRequest = 0, disposed = false;
	const category = (item, compact = false) => (item.category || '').split('/').filter(part => !(compact && part === 'commands')).map(part => {
		if (['commands', 'plugins', 'meshes', 'multiplayer', 'networking'].includes(part)) return t('help.' + part);
		return part === '3d' ? '3D' : part.charAt(0).toUpperCase() + part.slice(1).replaceAll('-', ' ');
	}).join(' › ');
	const link = item => button(item.title, () => go(item.id), {
		'data-article': item.id, 'aria-current': current().id === item.id ? 'page' : null,
		title: item.summary
	});

	function navigation() {
		const hits = search(items, current().query);
		list.replaceChildren();
		if (!hits.length) list.append(h('p', { text: t('help.empty') }));
		const groups = new Map();
		for (const item of hits) {
			const key = current().query ? '' : category(item, true);
			if (!groups.has(key)) {
				const group = h('div', {}, key && h('h3', { text: key }));
				groups.set(key, group);
				list.append(group);
			}
			groups.get(key).append(link(item));
		}
	}

	// Scroll events may arrive after navigation, or while a fragment is loading.
	let displayed;
	function rememberScroll() {
		if (displayed && !root.hidden) displayed.top = body.scrollTop;
	}

	function go(id, anchor, query) {
		rememberScroll();
		visit(state, id, anchor, query);
		body.focus({ preventScroll: true });
		render();
	}

	function move(step) {
		if (!state.entries[state.cursor + step]) return;
		rememberScroll();
		state.cursor += step;
		body.focus({ preventScroll: true });
		render();
	}

	function addExampleActions(fragment) {
		for (const pre of fragment.querySelectorAll('pre[data-lang="blitz"]')) {
			const code = pre.textContent;
			const editor = ctx.services.tryGet('editor')?.monaco?.api.editor;
			if (editor) editor.colorize(code, 'blitz3d', {}).then(html => {
				if (pre.isConnected && !find.value) pre.querySelector('code').innerHTML = html;
			}).catch(() => { /* Keep plain text if the language is unavailable. */ });
			const copy = button(t('help.copy'), async () => {
				if (ctx.platform.hasBackend) await ctx.platform.invoke('shell', 'copyText', code);
				else await navigator.clipboard.writeText(code);
				copy.textContent = t('help.copied');
			});
			const actions = h('div', { class: 'help-actions' }, copy);
			const example = fragment.querySelector('#example, #beispiel');
			if (example && (example.compareDocumentPosition(pre) & Node.DOCUMENT_POSITION_FOLLOWING)) {
				actions.append(button(t('help.example'), () => ctx.documents.open({ text: code + '\n' })));
			}
			pre.after(actions);
		}
	}

	const sources = ctx.services.tryGet('sourceContext');
	let statusRequest = 0;
	async function refreshPlugin() {
		const badge = body.querySelector('[data-plugin-status]');
		const item = items?.get(current().id);
		if (!badge || !item?.plugin) return;
		const request = ++statusRequest;
		badge.textContent = t('help.unknown');
		try {
			const context = await ctx.services.tryGet('toolchain')?.context?.(sources?.get().source || '');
			if (request === statusRequest && badge.isConnected) badge.textContent = t('help.' + pluginStatus(item, context));
		} catch { /* Offline articles stay readable. */ }
	}

	async function render() {
		if (!items) return;
		const ticket = ++activeRequest;
		const entry = current();
		const item = items.get(entry.id);
		displayed = null;
		back.disabled = state.cursor === 0;
		forward.disabled = state.cursor === state.entries.length - 1;
		searchBox.value = entry.query;
		find.hidden = true;
		find.value = '';
		navigation();
		body.lang = item?.lang || ctx.i18n.language;
		crumb.textContent = item ? category(item) : 'BLTZNXT';
		body.replaceChildren();
		if (!item) {
			body.append(h('h1', { text: t('help.open') }), h('p', { text: t('help.start') }));
			const results = search(items, entry.query);
			if (!results.length) body.append(h('p', { text: t('help.empty') }));
			for (const row of results) {
				body.append(h('div', { class: 'help-entry' }, link(row), h('p', { text: row.summary, lang: row.lang })));
			}
		} else {
			const tag = item.plugin ? 'plugin' : item.compat;
			const title = h('h1', { text: item.title });
			if (['changed', 'extended', 'plugin'].includes(tag)) title.append(h('small', { text: t('help.' + tag) }));
			if (item.lang !== ctx.i18n.language) title.append(h('small', { text: t('help.language') }));
			const content = h('div', { text: t('help.loading') });
			if (item.plugin) title.append(h('small', { 'data-plugin-status': true }));
			body.append(title, h('p', { class: 'help-summary', text: item.summary }), content);
			if (item.plugin) refreshPlugin();
			try {
				const html = await (await read(item.lang + '/' + item.id + '.html')).text();
				if (disposed || ticket !== activeRequest) return;
				// Only local fragments sanitized by the built-in documentation generator.
				const template = h('template');
				template.innerHTML = html;
				content.replaceChildren(template.content);
				for (const a of content.querySelectorAll('a[data-help]')) {
					const target = items.get(a.dataset.help);
					if (target) a.replaceWith(button(a.textContent, () => go(target.id, a.dataset.anchor), { class: 'help-inline' }));
				}
				// External destinations stay selectable as text inside Electron.
				for (const a of content.querySelectorAll('a[href]')) a.replaceWith(a.textContent + ' (' + a.href + ')');
				addExampleActions(content);
				const related = (item.see || []).map(id => items.get(id)).filter(Boolean);
				if (related.length) body.append(h('h2', { text: t('help.related') }), ...related.map(link));
			} catch {
				if (ticket === activeRequest) content.textContent = t('help.missing');
			}
		}
		body.scrollTop = entry.top;
		displayed = entry;
		if (entry.anchor) {
			body.querySelector('#' + CSS.escape(entry.anchor))?.scrollIntoView();
			entry.anchor = '';
		}
	}

	body.onscroll = rememberScroll;
	searchBox.oninput = () => {
		current().query = searchBox.value;
		if (items) {
			if (current().id) navigation();
			else {
				current().top = 0;
				render();
			}
		}
	};
	searchBox.onkeydown = ev => {
		if (ev.key === 'Enter') list.querySelector('button')?.click();
	};

	// Highlight text nodes only, preserving links and example buttons.
	function highlight() {
		for (const mark of body.querySelectorAll('mark')) mark.replaceWith(mark.textContent);
		body.normalize();
		const word = find.value.toLowerCase();
		if (!word) return;
		const walker = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
		const nodes = [];
		while (walker.nextNode()) nodes.push(walker.currentNode);
		for (const node of nodes) {
			const text = node.data;
			const lower = text.toLowerCase();
			let start = 0;
			for (let i = lower.indexOf(word); i >= 0; i = lower.indexOf(word, start)) {
				node.before(text.slice(start, i), h('mark', { text: text.slice(i, i + word.length) }));
				start = i + word.length;
			}
			if (start) node.data = text.slice(start);
		}
		body.querySelector('mark')?.scrollIntoView({ block: 'center' });
	}
	find.oninput = highlight;
	frame.onkeydown = ev => {
		if (ev.altKey && ev.key === 'ArrowLeft') move(-1);
		else if (ev.altKey && ev.key === 'ArrowRight') move(1);
		else if (ev.ctrlKey && ev.key.toLowerCase() === 'f') {
			find.hidden = false;
			find.focus();
			find.select();
		} else if (ev.key === 'Escape' && !ev.shiftKey) {
			if (!find.hidden) {
				find.value = '';
				highlight();
				find.hidden = true;
				body.focus();
			} else if (searchBox.value) {
				searchBox.value = '';
				searchBox.oninput();
			} else {
				const file = ctx.documents.get(state.lastFile) || ctx.documents.list().find(d => d.kind !== 'page');
				if (file) {
					ctx.documents.activate(file.id);
					queueMicrotask(() => ctx.services.tryGet('editor')?.focus());
				}
			}
		} else return;
		ev.preventDefault();
	};

	function activate(doc) {
		if (doc?.page !== 'help') rememberScroll();
		if (doc && doc.kind !== 'page') state.lastFile = doc.id;
		if (doc?.page === 'help') {
			// The shell reveals the tab in its next render microtask.
			queueMicrotask(() => {
				if (!disposed && ctx.documents.active === doc) searchBox.focus();
			});
			if (!items) load();
			else refreshPlugin();
		}
	}
	async function load() {
		const ticket = ++activeRequest;
		body.textContent = t('help.loading');
		try {
			const index = ctx.services.get('helpIndex');
			await index.ready;
			if (disposed || ticket !== activeRequest) return;
			items = index.items;
			if (!items) throw new Error('Missing help index');
			render();
		} catch {
			if (!disposed && ticket === activeRequest) body.textContent = t('help.missing');
		}
	}
	state.show = (id, query) => {
		if (typeof id === 'string') go(id, '', query || '');
		searchBox.focus();
	};
	const off = ctx.documents.on('activated', activate);
	const offSource = sources?.onDidChange(refreshPlugin);
	activate(ctx.documents.active);
	return () => {
		disposed = true;
		off();
		offSource?.();
		root.replaceChildren();
	};
}
