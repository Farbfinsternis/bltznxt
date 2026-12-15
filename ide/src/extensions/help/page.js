import { editor as monacoEditor } from 'monaco-editor';
import { welcome } from './welcome.js';
import { areas, buildNavigation } from './navigation.js';
import { helpLocale } from './help-index.js';
import { addGames, addLessons, localSource } from './lessons.js';
import { h } from '../../shell/dom.js';
import { search, visit } from './catalog.js';

async function read(path) {
	const response = await fetch('help/' + path);
	if (!response.ok) throw new Error('Missing help file');
	return response;
}

export function mountHelp(root, ctx, state) {
	const index = ctx.services.get('helpIndex');
	const { t, language } = helpLocale(ctx.i18n, index.language);
	const current = () => state.entries[state.cursor];
	const button = (text, onclick, props) => h('button', { type: 'button', text, onclick, ...props });
	const field = key => h('input', { type: 'search', placeholder: t(key), 'aria-label': t(key) });
	const searchBox = field('help.search');
	searchBox.className = 'help-search';
	const find = field('help.find');
	find.hidden = true;
	const list = h('nav', { 'aria-label': t('help.title') });
	const body = h('article', { tabindex: '-1' });
	const crumb = h('span', { class: 'help-path' });
	const back = button('←', () => move(-1), { title: t('help.back'), 'aria-label': t('help.back') });
	const forward = button('→', () => move(1), { title: t('help.forward'), 'aria-label': t('help.forward') });
	const home = button('⌂', () => go(''), { title: t('help.home'), 'aria-label': t('help.home') });
	const n = key => t('help.nav.' + key);
	const picker = h('select', { 'aria-label': n('areas'), onchange: () => switchArea(picker.value) },
		h('option', { value: '', text: n('areas') }), ...areas.map(id => h('option', { value: id, text: n(id) })));
	const sidebar = h('aside', {}, searchBox, list);
	const frame = h('section', { class: 'help-view', lang: language },
		h('header', {}, back, forward, home, picker, crumb, find), sidebar, body);
	root.replaceChildren(frame);

	let items, roots, activeRequest = 0, disposed = false;
	const memory = state.memory ??= new Map();
	const expanded = state.expanded ??= new Set();
	const labels = new Map(Object.entries({
		'2d': '2D', '3d': '3D', tcp: 'TCP', udp: 'UDP', ipv4: 'IPv4', bltzsteam: 'Steam',
		networking: t('help.networking'), multiplayer: t('help.multiplayer'), meshes: t('help.meshes'),
		commands: t('help.commands'), constants: t('help.constants')
	}));
	function label(key) {
		const value = n(key);
		return labels.get(key) || (value && value !== 'help.nav.' + key ? value : key.charAt(0).toUpperCase() + key.slice(1).replaceAll('-', ' '));
	}
	function section(entry) {
		if (!items || !entry) return '';
		return items.get(entry.id)?.route[0] || (entry.id.startsWith(':') ? entry.id.slice(1) : '');
	}
	function switchArea(area) {
		rememberScroll();
		if (!area) return go('');
		if (area === section(current())) return;
		const last = memory.get(area);
		go(last?.id || ':' + area, '', '', last);
	}
	const pathText = row => [n(row.route[0]), ...row.route.slice(1).map(label)].join(' › ');
	function link(item, result = false) {
		const el = button(item.title, () => go(item.id, '', ''), {
			'data-article': item.id, 'aria-current': current().id === item.id ? 'page' : null,
			title: item.summary
		});
		if (result === true) el.append(h('small', { text: pathText(item) }));
		return el;
	}
	function prepare() {
		items = new Map(index.items);
		addLessons(items, n, language);
		addGames(items);
		for (const key of ['ascii', 'keys', 'az']) {
			const id = '@' + key;
			items.set(id, { id, title: n(key), summary: '', lang: language, route: ['commands'],
				table: key, terms: [[n(key).toLowerCase(), 8]] });
		}
		roots = buildNavigation(items);
	}

	function navigation(reveal = false) {
		const entry = current(), area = section(entry);
		const query = entry.query.trim();
		const top = entry.navTop || 0;
		list.replaceChildren();
		picker.value = area;
		if (query) {
			const hits = search(items, query);
			if (!hits.length) list.append(h('p', { text: t('help.empty') }));
			for (const row of hits) list.append(link(row, true));
			list.scrollTop = entry.hitTop || 0;
			return;
		}
		const root = roots.get(area);
		if (!root) return;
		const route = items.get(entry.id)?.route || [];
		if (reveal) for (let i = 2; i <= route.length; i++) expanded.add(route.slice(0, i).join('/'));
		list.append(button(n('overview'), () => go(':' + area)));
		if (area === 'commands') for (const id of ['@az', '@ascii', '@keys']) list.append(link(items.get(id)));
		if (root.children.size) list.append(button(n('collapse'), () => {
			for (const key of expanded) if (key.startsWith(area + '/')) expanded.delete(key);
			navigation();
			list.querySelector('.help-collapse').focus();
		}, { class: 'help-collapse' }));

		function branch(parent, node, path) {
			for (const row of node.rows) if (!row.table) parent.append(link(row));
			for (const [key, child] of node.children) {
				const id = path + '/' + key;
				const summary = h('summary', { text: label(key) });
				const details = h('details', { open: expanded.has(id), 'data-branch': id }, summary);
				details.ontoggle = () => {
					if (!details.isConnected) return;
					if (details.open) expanded.add(id);
					else expanded.delete(id);
				};
				branch(details, child, id);
				parent.append(details);
			}
		}
		branch(list, root, area);
		list.scrollTop = top;
		if (reveal) list.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
	}

	function overview(area) {
		const node = roots.get(area);
		body.append(h('h1', { text: n(area) }), h('p', { class: 'help-summary', text: n(area + 'Info') }));
		function entry(row) {
			body.append(h('div', { class: 'help-entry' }, link(row), h('p', { text: row.summary })));
		}
		for (const row of node.rows) if (!row.table || row.table === 'az') entry(row);
		for (const [key, child] of node.children) {
			if (area === 'plugins' || area === 'tutorials') {
				if (area === 'tutorials') body.append(h('h2', { text: label(key) }));
				for (const row of child.rows) if (area !== 'plugins' || row.kind === 'plugin') entry(row);
			} else {
				body.append(button(label(key), () => {
					if (searchBox.value) {
						searchBox.value = '';
						searchBox.oninput();
					}
					const group = [...list.children].find(el => el.dataset.branch === area + '/' + key);
					group.open = true;
					group.firstChild.focus();
					group.scrollIntoView({ block: 'nearest' });
				}, { class: 'help-topic' }));
			}
		}
	}

	function table(item, content) {
		if (item.table === 'az') {
			const rows = [...items.values()].filter(row => row.route[0] === 'commands' && row.symbol);
			content.className = 'help-az';
			content.append(...rows.sort((a,b) => a.title.localeCompare(b.title)).map(row => link(row)));
			return;
		}
		const rows = item.table === 'ascii'
			? Array.from({ length: 95 }, (_, i) => [i+32, i ? String.fromCharCode(i+32) : n('space')])
			: [[1,'Esc'], ['2–11','1–9, 0'], [14,'Backspace'], [15,'Tab'], [28,'Enter'], [57,n('space')],
				...['QWERTYUIOP','ASDFGHJKL','ZXCVBNM'].flatMap((keys,i) => [...keys].map((key,j) => [[16,30,44][i]+j,key])),
				['59–68','F1–F10'], [87,'F11'], [88,'F12'], ['200, 203, 205, 208',n('arrows')]];
		content.append(h('table', {}, ...[['Code',n('key')], ...rows].map(([value, name], i) => {
			const tag = i ? 'td' : 'th';
			return h('tr', {}, h(tag, { text: value }), h(tag, { text: name }));
		})));
	}

	// Scroll events may arrive after navigation, or while a fragment is loading.
	let displayed;
	function rememberScroll() {
		if (!displayed || root.hidden) return;
		displayed.top = body.scrollTop;
		if (displayed.query) displayed.hitTop = list.scrollTop;
		else displayed.navTop = list.scrollTop;
		const area = section(displayed);
		if (area) memory.set(area, { id: displayed.id, top: displayed.top, navTop: displayed.navTop });
	}

	function go(id, anchor, query = '', restore) {
		rememberScroll();
		visit(state, id, anchor, query);
		if (restore) Object.assign(current(), restore);
		else if (section(current()) === section(state.entries[state.cursor - 1])) {
			current().navTop = state.entries[state.cursor - 1]?.navTop || 0;
		}
		current().reveal = !restore;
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

	// Keep the plain source independent of Monaco's coloured spans and search marks.
	const sources = new WeakMap();
	let palette = 0;
	function colorize(pre, code) {
		const generation = palette;
		const theme = ctx.services.tryGet('themes')?.current()?.editor;
		if (theme) {
			pre.style.backgroundColor = theme.background;
			pre.style.color = theme.default;
		}
		if (find.value) return;
		monacoEditor.colorize(code, 'blitz3d', {}).then(html => {
			if (generation === palette && pre.isConnected && !find.value) pre.querySelector('code').innerHTML = html;
		}).catch(() => { /* Keep the readable plain source. */ });
	}
	function recolor() {
		palette++;
		for (const pre of body.querySelectorAll('pre[data-lang="blitz"]')) {
			if (sources.has(pre)) colorize(pre, sources.get(pre));
		}
	}
	const offTheme = ctx.settings.onDidChange(e => {
		if (e.key === 'workbench.theme') queueMicrotask(recolor);
	});
	const offPalette = ctx.contributions.onDidChange('themes', () => queueMicrotask(recolor));

	function addExampleActions(fragment) {
		for (const pre of fragment.querySelectorAll('pre[data-lang="blitz"]')) {
			const code = pre.textContent;
			sources.set(pre, code);
			colorize(pre, code);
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

	// Plugin descriptions are plain text. Never interpret a manifest as HTML or a URL.
	function renderPlugin(item, content) {
		content.replaceChildren();
		if (item.id === '@plugins') {
			for (const group of items.values()) {
				if (group.kind !== 'plugin') continue;
				content.append(h('div', { class: 'help-entry' }, link(group), h('p', { text: group.summary })));
			}
			return;
		}
		const group = item.overview ? items.get(item.overview) : item;
		const versions = [];
		if (group.bundled) versions.push(t('help.catalog') + ' ' + group.bundled.version);
		if (group.installed) versions.push(t(group.installed.local ? 'help.projectPlugin' : 'help.globalPlugin') + ' ' + group.installed.version);
		content.append(h('p', { class: 'help-path', text: versions.join(' · ') }));
		if (item.symbol) {
			content.append(h('pre', {}, h('code', { text: item.signature })));
			return;
		}
		for (const [kind, label] of [['conflict', 'help.conflicts'], ['command', 'help.commands'], ['constant', 'help.constants']]) {
			const rows = item.members.filter(m => (m.conflict ? 'conflict' : m.kind) === kind);
			if (!rows.length) continue;
			content.append(h('h2', { text: t(label) + ' (' + rows.length + ')' }));
			for (const row of rows) {
				const detail = row.conflict || (row.status === 'unlisted' ? t('help.unlisted') : row.summary);
				content.append(h('div', { class: 'help-entry' }, link(row), h('p', { text: detail })));
			}
		}
	}

	async function renderGame(item, content, ticket) {
		content.replaceChildren(
			h('h2', { text: 'Project files' }), h('code', { text: item.source }),
			h('p', { text: item.game.files }),
			h('h2', { text: 'Controls' }), h('p', { text: item.game.controls }),
			h('h2', { text: 'Run the game' })
		);
		const path = await localSource(ctx, item.source).catch(() => null);
		if (disposed || ticket !== activeRequest) return;
		if (path) {
			content.append(h('p', { text: 'Open the main file and press F5 with no other project active. To experiment, copy the entire game folder first, including its data and include files.' }),
				button('Open ' + item.game.name + '.bb', () => ctx.services.get('files').openPath(path), { class: 'help-open-game' }));
		} else {
			content.append(h('p', { text: 'This game was not found next to the compiler. If you have the BLTZNXT source tree, use File → Open to select the main file shown above. Keep the whole game folder together.' }));
		}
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
		const area = section(entry);
		const isHome = !area;
		sidebar.hidden = isHome && !entry.query;
		frame.classList.toggle('is-home', sidebar.hidden);
		body.lang = item?.lang || language;
		crumb.textContent = item ? pathText(item) + ' › ' + item.title : area ? n(area) : 'BLTZNXT';
		crumb.title = crumb.textContent;
		const wasSearching = document.activeElement === searchBox;
		body.replaceChildren();
		if (isHome) {
			body.append(welcome(ctx, id => id.startsWith(':') ? switchArea(id.slice(1)) : go(id), searchBox));
		} else {
			if (searchBox.parentNode !== sidebar) sidebar.prepend(searchBox);
		}
		if (wasSearching) searchBox.focus({ preventScroll: true });
		navigation(entry.reveal);
		entry.reveal = false;
		if (!item) {
			if (area) overview(area);
		} else {
			const tag = item.plugin ? 'plugin' : item.compat;
			const title = h('h1', { text: item.title });
			if (['changed', 'extended', 'plugin'].includes(tag)) title.append(h('small', { text: t('help.' + tag) }));
			if (item.lang !== language) title.append(h('small', { text: t('help.language') }));
			const content = h('div', { text: t('help.loading') });
			if (item.plugin) title.append(h('small', { 'data-plugin-status': item.status || 'unknown', text: t('help.' + (item.status || 'unknown')) }));
			body.append(title);
			if (item.kind !== 'plugin' && item.summary !== item.signature) body.append(h('p', { class: 'help-summary', text: item.summary }));
			if (item.conflict && !item.generated) body.append(h('p', { text: item.conflict }));
			body.append(content);
			try {
				if (item.game) await renderGame(item, content, ticket);
				else if (item.table) table(item, content);
				else if (item.code) {
					content.replaceChildren(h('div', { id: 'example' }),
						h('pre', { 'data-lang': 'blitz' }, h('code', { text: item.code })));
					addExampleActions(content);
					if (item.output) content.append(h('h2', { text: n('output') }), h('pre', { class: 'lesson-output', text: item.output }));
					if (area === 'start') {
						const lessons = roots.get(area).rows;
						const i = lessons.indexOf(item);
						const steps = h('div', { class: 'help-actions lesson-steps' });
						if (i > 0) steps.append(button('← ' + n('previous'), () => go(lessons[i - 1].id)));
						if (i + 1 < lessons.length) steps.append(button(n('next') + ' →', () => go(lessons[i + 1].id)));
						content.append(steps);
					}
				} else if (item.generated) renderPlugin(item, content);
				else await renderArticle(item, content, ticket);
				if (disposed || ticket !== activeRequest) return;
			} catch {
				if (ticket !== activeRequest || disposed) return;
				content.textContent = t('help.missing');
			}
			const related = (item.see || []).map(id => items.get(id)).filter(Boolean);
			if (related.length) body.append(h('h2', { text: t('help.related') }), ...related.map(link));
		}
		body.scrollTop = entry.top;
		displayed = entry;
		if (entry.anchor) {
			body.querySelector('#' + CSS.escape(entry.anchor))?.scrollIntoView();
			entry.anchor = '';
		}
	}

	async function renderArticle(item, content, ticket) {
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
	}

	body.onscroll = rememberScroll;
	list.onscroll = rememberScroll;
	searchBox.oninput = () => {
		if (!items) return;
		rememberScroll();
		current().query = searchBox.value;
		current().hitTop = 0;
		sidebar.hidden = !section(current()) && !current().query;
		frame.classList.toggle('is-home', sidebar.hidden);
		navigation();
	};
	searchBox.onkeydown = ev => {
		if (ev.key === 'Enter') list.querySelector('button')?.click();
	};

	// Highlight text nodes only, preserving links and example buttons.
	function highlight() {
		for (const mark of body.querySelectorAll('mark')) mark.replaceWith(mark.textContent);
		body.normalize();
		const word = find.value.toLowerCase();
		if (!word) return recolor();
		// Monaco splits a single expression across spans. Search the original lines.
		for (const pre of body.querySelectorAll('pre[data-lang="blitz"]')) {
			if (sources.has(pre)) pre.querySelector('code').textContent = sources.get(pre);
		}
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
			else updateItems();
		}
	}
	async function load() {
		const ticket = ++activeRequest;
		body.textContent = t('help.loading');
		try {
			await index.ready;
			if (disposed || ticket !== activeRequest) return;
			if (!index.items) throw new Error('Missing help index');
			prepare();
			render();
			if (ctx.documents.active?.page === 'help') searchBox.focus({ preventScroll: true });
		} catch {
			if (!disposed && ticket === activeRequest) body.textContent = t('help.missing');
		}
	}
	state.show = (id, query) => {
		if (typeof id === 'string') go(id, '', query || '');
		searchBox.focus();
	};
	if (state.pending) {
		state.show(state.pending.id, state.pending.query);
		delete state.pending;
	}
	const off = ctx.documents.on('activated', activate);
	function updateItems() {
		if (!items || ctx.documents.active?.page !== 'help') return;
		rememberScroll();
		prepare();
		render();
	}
	const offIndex = index.onDidChange(updateItems);
	activate(ctx.documents.active);
	return () => {
		delete state.show;
		disposed = true;
		off();
		offIndex();
		offTheme();
		offPalette();
		root.replaceChildren();
	};
}
