// Combine shipped documentation with the current compiler response in memory.
// Synthetic IDs are navigation keys only. They are never used as file paths.
import { pluginStatus } from './catalog.js';

const lower = name => name.toLowerCase();
const symbolKey = (plugin, name) => plugin + ':' + lower(name);

export function addPlugins(items, snapshot, context, i18n) {
	const live = context?.status === 'ok' ? context : null;
	const groups = new Map();
	const symbols = new Map();
	const t = i18n.t;
	const migration = 'topic.plugins.migration';
	items.set('@plugins', {
		id: '@plugins', title: t('help.plugins'), kind: 'directory', generated: true,
		lang: i18n.language, category: 'plugins', summary: t('help.pluginIntro'),
		terms: [['plugins', 10]], see: [migration]
	});
	const call = items.get('command.calldll');
	if (call && items.has(migration)) {
		call.see = [...new Set([...(call.see || []), migration])];
		items.get(migration).see = [...new Set([...(items.get(migration).see || []), call.id])];
	}
	for (const item of items.values()) {
		if (item.plugin && item.symbol) symbols.set(symbolKey(item.plugin, item.symbol), item);
	}
	for (const p of snapshot?.plugins || []) {
		if (p.source === 'catalog') groups.set(p.name, { bundled: p });
	}
	for (const p of live?.plugins || []) {
		groups.set(p.name, { ...groups.get(p.name), installed: p });
	}
	for (const [name, group] of groups) {
		const id = '@plugin:' + name;
		const title = name === 'bltzsteam' ? 'Steam (bltzsteam)' : name;
		const overview = {
			id, title, plugin: name, category: 'plugins', lang: i18n.language,
			kind: 'plugin', generated: true, members: [], see: [migration],
			terms: [[lower(name), 10], [lower(title), 8], ['plugins', 4]],
			bundled: group.bundled, installed: group.installed
		};
		overview.status = pluginStatus(overview, context);
		overview.summary = t('help.' + overview.status);
		items.set(id, overview);

		const records = new Map();
		function collect(data, fromProject) {
			for (const kind of ['command', 'constant', 'conflict']) {
				for (const row of data?.[kind + 's'] || []) {
					if (row.plugin !== name) continue;
					const key = symbolKey(name, row.name);
					records.set(key, { kind, row, fromProject });
				}
			}
		}
		if (group.bundled) collect(snapshot, false);
		collect(live, true);
		for (const [key, { kind, row, fromProject }] of records) {
			let item = symbols.get(key);
			const signature = kind === 'constant' ? 'Const ' + row.name + ' = ' + row.value
				: kind === 'conflict' ? row.name
				: row.call ? row.name + (row.ret || '') + '(' + row.signature + ')'
				: [row.name, row.signature].filter(Boolean).join(' ');
			if (!item) {
				const summary = row.help || row.text || signature;
				item = {
					id: '@symbol:' + key, title: row.name, symbol: row.name, plugin: name,
					kind, generated: true, lang: i18n.language, category: 'plugins/' + name,
					summary, terms: [[lower(row.name), 10], [lower(name), 4], [lower(summary), 2]]
				};
				items.set(item.id, item);
				if (kind !== 'conflict') symbols.set(key, item);
			}
			item.status = pluginStatus(item, context);
			if (!fromProject && group.installed) item.status = 'unlisted';
			item.conflict = kind === 'conflict' ? row.text : '';
			if (item.conflict) symbols.delete(key);
			item.signature = signature;
			item.overview = id;
			item.see = [...new Set([id, migration, ...(item.see || [])])];
			overview.members.push(item);
		}
		overview.members.sort((a, b) => a.title.localeCompare(b.title));
	}
	return (plugin, name) => symbols.get(symbolKey(plugin, name));
}
