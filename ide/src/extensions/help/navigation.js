export const groups = {
	learn: ['start', 'tutorials', 'migration'],
	try: ['examples', 'games'],
	lookup: ['commands', 'language', 'plugins', 'ide']
};
export const areas = Object.values(groups).flat();

const order = ['basics', 'math', 'strings', '2d', '3d', 'input', 'audio', 'files', 'networking',
	'values', 'types', 'declarations', 'operators', 'control', 'tcp', 'udp', 'ipv4', 'multiplayer'];
export function locationFor(id, item) {
	if (id.endsWith('.migration')) return ['migration'];
	if (id === 'topic.steam.setup') return ['tutorials', 'plugins'];
	if (id.startsWith('topic.network.')) return ['tutorials', 'networking'];
	if (item.plugin || item.category?.startsWith('plugins')) {
		if (id === '@plugins') return ['plugins'];
		const path = ['plugins', item.plugin || item.category.split('/')[1] || 'bltzsteam'];
		if (path[1] === 'steam') path[1] = 'bltzsteam';
		if (item.symbol) path.push(item.kind === 'constant' ? 'constants' : 'commands');
		return path;
	}
	if (['keyword.abs', 'keyword.sgn'].includes(id)) return ['commands', 'math'];
	const path = (item.category || '').split('/');
	if (path[1] === 'basics' && ['math', 'strings'].includes(path[2])) path.splice(1, 1);
	if (path[1] === 'files' && path[2] === 'files') path.pop();
	if (item.kind === 'tutorial') return ['tutorials'];
	return areas.includes(path[0]) ? path : ['ide'];
}

function branch() {
	return { children: new Map(), rows: [] };
}

export function buildNavigation(items) {
	const roots = new Map(areas.map(area => [area, branch()]));
	for (const item of items.values()) {
		const [area, ...path] = item.route || locationFor(item.id, item);
		item.route = [area, ...path];
		if (item.id === '@plugins') continue;
		let node = roots.get(area);
		for (const key of path) {
			if (!node.children.has(key)) node.children.set(key, branch());
			node = node.children.get(key);
		}
		node.rows.push(item);
	}
	const rank = key => order.includes(key) ? order.indexOf(key) : order.length;
	function sort(node) {
		node.children = new Map([...node.children].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b)));
		node.rows.sort((a, b) => (a.position ?? 99) - (b.position ?? 99) || a.title.localeCompare(b.title));
		for (const child of node.children.values()) sort(child);
	}
	for (const node of roots.values()) sort(node);
	return roots;
}
