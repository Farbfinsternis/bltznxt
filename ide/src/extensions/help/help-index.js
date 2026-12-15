import { createEmitter } from '../../core/events.js';
import { addPlugins } from './plugins.js';
import { catalog } from './catalog.js';

// The IDE can be translated even when no corresponding manual is installed.
export function helpLocale(i18n, language = 'en') {
	const table = i18n.table(language);
	const fallback = language === 'en' ? table : i18n.table('en');
	return { language, t: key => table[key] ?? fallback[key] ?? key };
}

// One local index for the page, hover and F1. Never start a compiler on lookup.
export function createHelpIndex(i18n, read = async () => {
	const response = await fetch('help/index.json');
	if (!response.ok) throw new Error('Missing help index');
	return response.json();
}) {
	const events = createEmitter();
	let data, items, language, context, lookupPlugin, disposed = false;
	const signatures = new Map();
	const offlineConstants = new Map();
	function translate() {
		if (!data || disposed || language === i18n.language) return;
		items = catalog(data, i18n.language);
		const locale = helpLocale(i18n, data.languages?.includes(i18n.language) ? i18n.language : 'en');
		lookupPlugin = addPlugins(items, data.snapshot, context, locale);
		language = i18n.language;
		events.emit('change');
	}
	const off = i18n.onDidChange(translate);
	const ready = read().then(index => {
		data = index;
		for (const c of index.snapshot?.constants || []) offlineConstants.set(c.name.toLowerCase(), c);
		// Read-only documentation. Never contribute these commands to a project.
		for (const c of index.snapshot?.commands || []) {
			signatures.set(c.name.toLowerCase(), c);
		}
		translate();
	}).catch(() => {
		// Editing and plugin help remain usable without a documentation package.
		data = null;
		items = null;
	});
	return {
		ready,
		get items() { return items; },
		get language() { return data?.languages?.includes(i18n.language) ? i18n.language : 'en'; },
		setContext(next) {
			context = next;
			language = null;
			translate();
		},
		bySymbol(name, plugin) {
			const key = String(name).replace(/[$#%]$/, '').toLowerCase();
			let item = items?.get(data.symbols?.[key]);
			if (!item && !plugin && ['calldll', 'userlibs', 'userlib'].includes(key)) {
				item = items?.get('topic.plugins.migration');
			}
			if (plugin && item?.plugin !== plugin) item = lookupPlugin?.(plugin, key);
			else if (!item && plugin === undefined) {
				const saved = signatures.get(key) || offlineConstants.get(key);
				if (saved?.plugin) item = lookupPlugin?.(saved.plugin, key);
			}
			// Explicit null means built-in. Omit the argument for offline lookup.
			if (!item || (plugin && item.conflict) || (plugin !== undefined && (item.plugin || null) !== plugin)) return null;
			const result = { id: item.id, title: item.title, summary: item.summary };
			if (plugin === undefined && item.signature) result.displaySignature = item.signature;
			const saved = signatures.get(key);
			if (plugin === undefined && saved && (saved.plugin || null) === (item.plugin || null)) {
				result.displaySignature = [saved.name, saved.signature].filter(Boolean).join(' ');
			}
			return result;
		},
		onDidChange: fn => events.on('change', fn),
		dispose() { disposed = true; off(); }
	};
}
