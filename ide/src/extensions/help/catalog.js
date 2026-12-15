// The generated index is language independent. Pick text and fragment together.
export function catalog(index, language) {
	if (index.format !== 1) throw new Error('Unsupported help index');
	const items = new Map();
	for (const [id, article] of Object.entries(index.articles)) {
		if (!/^[a-z][a-z0-9._-]+$/.test(id)) continue;
		const lang = language === 'de' && article.text.de ? 'de' : 'en';
		const text = article.text[lang];
		items.set(id, {
			...article, ...text, id, lang,
			terms: [[text.title.toLowerCase(), 8], [(article.category || '').toLowerCase(), 2]]
		});
	}
	for (const lang of new Set(['en', language])) {
		for (const [term, id, weight] of index.search?.[lang] || []) {
			items.get(id)?.terms.push([term.toLowerCase(), weight]);
		}
	}
	return items;
}

export function search(items, query) {
	const words = query.toLowerCase().match(/[\p{L}\p{N}_]+/gu) || [];
	const hits = [];
	for (const item of items.values()) {
		if (!words.length && item.generated && item.symbol) continue;
		let score = 0;
		for (const word of words) {
			let best = 0;
			for (const [term, weight] of item.terms) {
				if (term.includes(word)) best = Math.max(best, weight * (term === word ? 3 : term.startsWith(word) ? 2 : 1));
			}
			if (!best) { score = -1; break; }
			score += best;
		}
		if (score >= 0) hits.push({ item, score });
	}
	return hits.sort((a, b) => b.score - a.score || a.item.title.localeCompare(b.item.title)).map(hit => hit.item);
}

export function visit(state, id, anchor = '', query) {
	const previous = state.entries[state.cursor];
	query ??= id ? previous.query : '';
	if (previous.id === id && previous.query === query && !anchor && !previous.anchor) {
		previous.top = 0;
		return;
	}
	state.entries.splice(++state.cursor, Infinity, { id, anchor, query, top: 0 });
}

export function pluginStatus(item, context) {
	if (context?.status !== 'ok') return 'unknown';
	if (context.conflicts.some(c => c.plugin === item.plugin && (!item.symbol || c.name.toLowerCase() === item.symbol.toLowerCase()))) return 'conflict';
	const plugin = context.plugins.find(p => p.name === item.plugin);
	if (!plugin) return 'absent';
	return plugin.trusted === true ? 'available' : plugin.trusted === false ? 'blocked' : 'detected';
}
