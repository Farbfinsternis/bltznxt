import test from 'node:test';
import assert from 'node:assert/strict';
import { areas, buildNavigation, locationFor } from '../../src/extensions/help/navigation.js';
import { addGames, addLessons, localSource } from '../../src/extensions/help/lessons.js';
import messages from '../../src/extensions/help/messages.js';

test('Welcome: nine destinations and three sequential lessons', () => {
	const items = new Map();
	addLessons(items, key => messages.en['help.nav.' + key], 'en');
	const tree = buildNavigation(items);
	assert.equal(tree.size, 9);
	for (const area of areas) {
		assert.ok(messages.en['help.nav.' + area]);
		assert.ok(messages.en['help.nav.' + area + 'Info']);
	}
	assert.deepEqual(tree.get('start').rows.map(row => row.id), ['@first', '@lesson2', '@lesson3']);
	for (const item of items.values()) assert.ok(item.title && item.code && item.summary);
});

test('Games resolve the real sample sources next to the compiler and handle missing files', async () => {
	const items = new Map();
	addGames(items);
	assert.deepEqual([...items.values()].map(item => item.title), ['BLTZCRFT', 'Friendly Fire']);
	const ctx = {
		services: { tryGet: () => ({ info: { available: true, path: 'D:/Tools/BLTZNXT/bin/blitzcc.exe' } }) },
		platform: { hasBackend: true, invoke: (service, method, path) =>
			service === 'files' && method === 'exists' && path === 'D:/Tools/BLTZNXT/samples/friendlyfire/friendlyfire.bb' }
	};
	assert.equal(await localSource(ctx, items.get('@game:bltzcrft').source), null);
	assert.equal(await localSource(ctx, items.get('@game:friendlyfire').source), 'D:/Tools/BLTZNXT/samples/friendlyfire/friendlyfire.bb');
});

test('Help: stable routes for maths, tutorials, migration and the live Steam catalog', () => {
	assert.deepEqual(locationFor('keyword.abs', { category: 'language/operators' }), ['commands', 'math']);
	assert.deepEqual(locationFor('topic.plugins.migration', { category: 'plugins' }), ['migration']);
	assert.deepEqual(locationFor('topic.steam.setup', { category: 'plugins/steam' }), ['tutorials', 'plugins']);
	const items = new Map([
		['topic.steam.events', { category: 'plugins/steam' }],
		['@plugin:bltzsteam', { plugin: 'bltzsteam', kind: 'plugin' }],
		['plugin.bltzsteam.steaminit', { plugin: 'bltzsteam', symbol: 'SteamInit' }]
	].map(([id, fields]) => [id, { ...fields, id, title: id }]));
	const tree = buildNavigation(items);
	assert.deepEqual([...tree.get('plugins').children.keys()], ['bltzsteam']);
	assert.equal(tree.get('plugins').children.get('bltzsteam').children.get('commands').rows.length, 1);
});
