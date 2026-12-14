import { createHelpIndex } from '../../src/extensions/help/help-index.js';
import { createI18n } from '../../src/core/i18n.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { catalog, search, visit, pluginStatus } from '../../src/extensions/help/catalog.js';

const index = {
	format: 1,
	articles: {
		'command.loadmesh': { category: 'commands/3d', text: { en: { title: 'LoadMesh' }, de: null } },
		'command.load': { category: 'commands/files', text: { en: { title: 'Load' }, de: { title: 'Laden' } } }
	},
	search: { en: [['glb', 'command.loadmesh', 6], ['load', 'command.load', 10]] }
};

test('Help falls back per article and ranks exact terms before prefixes', () => {
	const items = catalog(index, 'de');
	assert.equal(items.get('command.load').title, 'Laden');
	assert.equal(items.get('command.loadmesh').lang, 'en');
	assert.equal(search(items, 'LOAD$')[0].id, 'command.load');
	assert.deepEqual(search(items, 'glb 3d').map(x => x.title), ['LoadMesh']);
	assert.deepEqual(search(items, 'missing'), []);
});

test('Help keeps search and scroll position, discards forward history on a new branch', () => {
	const state = { entries: [{ id: '', top: 10, query: 'glb' }], cursor: 0 };
	visit(state, 'command.loadmesh');
	assert.equal(state.entries[1].query, 'glb');
	state.cursor--;
	visit(state, 'command.load');
	assert.equal(state.entries.length, 2);
	assert.equal(state.entries[0].top, 10);
	assert.equal(state.entries[1].id, 'command.load');
});

test('Home preserves filtered results in history and avoids duplicate visits', () => {
	const state = { entries: [{ id: '', top: 10, query: 'glb' }], cursor: 0 };
	visit(state, '');
	visit(state, '');
	assert.deepEqual(state.entries.map(e => e.query), ['glb', '']);
	assert.equal(state.entries[0].top, 10);
	visit(state, '', '', 'Steam');
	assert.equal(state.entries[state.cursor].query, 'Steam');
});

test('The catalogue never implies that Steam is usable in the active program', () => {
	const item = { plugin: 'bltzsteam', symbol: 'SteamInit' };
	const context = { status: 'ok', plugins: [], conflicts: [] };
	assert.equal(pluginStatus(item, { status: 'no-compiler' }), 'unknown');
	assert.equal(pluginStatus(item, context), 'absent');
	context.plugins.push({ name: 'bltzsteam', trusted: false });
	assert.equal(pluginStatus(item, context), 'blocked');
	context.plugins[0].trusted = true;
	assert.equal(pluginStatus(item, context), 'available');
	context.conflicts.push({ plugin: 'bltzsteam', name: 'SteamInit' });
	assert.equal(pluginStatus(item, context), 'conflict');
});

const sample = {
	format: 1, symbols: { steaminit: 'plugin.steam.init' },
	articles: { 'plugin.steam.init': { plugin: 'bltzsteam', text: {
		en: { title: 'SteamInit', summary: 'Connect to Steam.' },
		de: { title: 'SteamInit', summary: 'Steam verbinden.' }
	} } }
};

test('Shared help index loads once, matches the plugin and changes language synchronously', async () => {
	const i18n = createI18n();
	let changes = 0, reads = 0;
	const index = createHelpIndex(i18n, async () => { reads++; return sample; });
	index.onDidChange(() => changes++);
	assert.equal(index.bySymbol('SteamInit'), null);
	await index.ready;
	assert.equal(index.bySymbol('steaminit%', 'bltzsteam').summary, 'Connect to Steam.');
	assert.equal(index.bySymbol('SteamInit', null), null);
	assert.equal(index.bySymbol('SteamInit', 'another'), null);
	i18n.setLanguage('de');
	assert.equal(index.bySymbol('STEAMINIT').summary, 'Steam verbinden.');
	assert.equal(changes, 2);
	assert.equal(reads, 1);
	index.dispose();
	i18n.setLanguage('en');
	assert.equal(changes, 2);
});

test('A missing help package does not break synchronous lookups', async () => {
	const index = createHelpIndex(createI18n(), async () => { throw new Error('offline'); });
	await index.ready;
	assert.equal(index.bySymbol('Print'), null);
	index.dispose();
});
