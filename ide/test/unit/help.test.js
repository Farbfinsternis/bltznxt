import { createHelpIndex } from '../../src/extensions/help/help-index.js';
import { createQuickHelp } from '../../src/extensions/help/quick.js';
import { createI18n } from '../../src/core/i18n.js';
import { createEmitter, createDisposables } from '../../src/core/events.js';
import { createServices } from '../../src/core/services.js';
import messages from '../../src/extensions/help/messages.js';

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

test('Offline signatures stay in documentation and require matching plugin identity', async () => {
	const saved = { name: 'SteamInit', signature: '[appid]', plugin: 'bltzsteam' };
	const read = async () => ({ ...sample, snapshot: { commands: [saved] } });
	const index = createHelpIndex(createI18n(), read);
	await index.ready;
	assert.equal(index.bySymbol('steaminit%').displaySignature, 'SteamInit [appid]');
	assert.equal(index.bySymbol('SteamInit', 'bltzsteam').displaySignature, undefined);
	assert.equal(index.bySymbol('SteamInit', null), null);
	const other = createHelpIndex(createI18n(), async () => ({
		...sample, snapshot: { commands: [{ ...saved, plugin: 'other' }] }
	}));
	await other.ready;
	assert.equal(other.bySymbol('SteamInit').displaySignature, undefined);
	index.dispose();
	other.dispose();
});

test('A missing help package does not break synchronous lookups', async () => {
	const index = createHelpIndex(createI18n(), async () => { throw new Error('offline'); });
	await index.ready;
	assert.equal(index.bySymbol('Print'), null);
	index.dispose();
});

test('F1 respects project changes, plugin identity, user declarations and hidden toolbars', async () => {
	const i18n = createI18n();
	i18n.add(messages);
	const index = createHelpIndex(i18n, async () => sample);
	const services = createServices(), events = createEmitter(), subscriptions = createDisposables();
	const opened = [];
	const r = { name: 'SteamInit', source: 'plugin', kind: 'command', plugin: 'bltzsteam', displaySignature: 'SteamInit([appid])' };
	let text = '', visible = true;
	services.provide('blitzSymbols', { atCursor: () => ({ uri: 'demo.bb', resolution: r }) });
	services.provide('sourceContext', { onDidChange: fn => events.on('source', fn) });
	services.provide('statusbar', { setText: (_, s) => { text = s; }, clear: () => { text = ''; } });
	const run = createQuickHelp({ services, events, documents: events, i18n, subscriptions,
		settings: { get: () => visible }, context: { get: () => true } }, index, (...args) => opened.push(args));
	await run();
	assert.match(text, /SteamInit\(\[appid\]\).*Connect to Steam/);
	events.emit('source');
	assert.equal(text, '');
	await run();
	assert.equal(opened.length, 0);
	await run();
	assert.deepEqual(opened.pop(), ['plugin.steam.init']);
	r.plugin = 'another';
	await run();
	await run();
	assert.deepEqual(opened.pop(), ['', 'SteamInit']);
	Object.assign(r, { source: 'user', kind: 'constant', line: 42 });
	await run();
	await run();
	assert.match(text, /Constant, line 42/);
	assert.equal(opened.length, 0);
	visible = false;
	Object.assign(r, { source: null, kind: 'unknown', plugin: null });
	await run();
	assert.deepEqual(opened.pop(), ['plugin.steam.init']);
	subscriptions.dispose();
	index.dispose();
});
