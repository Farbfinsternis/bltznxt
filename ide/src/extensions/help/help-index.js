import { createEmitter } from '../../core/events.js';
import { catalog } from './catalog.js';

// One local index for the page, hover and F1. Never start a compiler on lookup.
export function createHelpIndex(i18n, read = async () => {
	const response = await fetch('help/index.json');
	if (!response.ok) throw new Error('Missing help index');
	return response.json();
}) {
	const events = createEmitter();
	let data, items, language, disposed = false;
	const signatures = new Map();
	function translate() {
		if (!data || disposed || language === i18n.language) return;
		items = catalog(data, i18n.language);
		language = i18n.language;
		events.emit('change');
	}
	const off = i18n.onDidChange(translate);
	const ready = read().then(index => {
		data = index;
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
		bySymbol(name, plugin) {
			const key = String(name).replace(/[$#%]$/, '').toLowerCase();
			const item = items?.get(data.symbols?.[key]);
			// Explicit null means built-in. Omit the argument for offline lookup.
			if (!item || (plugin !== undefined && (item.plugin || null) !== plugin)) return null;
			const result = { id: item.id, title: item.title, summary: item.summary };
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
