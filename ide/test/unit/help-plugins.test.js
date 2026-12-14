import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createHelpIndex } from '../../src/extensions/help/help-index.js';
import { search } from '../../src/extensions/help/catalog.js';
import { createI18n } from '../../src/core/i18n.js';
import messages from '../../src/extensions/help/messages.js';

const { buildHelp } = createRequire(import.meta.url)('../../scripts/help/build.js');
const { index: data } = await buildHelp({ snapshot: null, write: false });
const empty = { status: 'ok', plugins: [], conflicts: [], commands: [], constants: [] };
async function setup() {
	const i18n = createI18n();
	i18n.add(messages);
	const index = createHelpIndex(i18n, async () => data);
	await index.ready;
	return index;
}

test('Plugin catalog keeps bundled articles and command and constant metadata without a compiler', async () => {
	const index = await setup();
	const group = index.items.get('@plugin:bltzsteam');
	assert.equal(group.status, 'unknown');
	assert.equal(group.members.length, data.snapshot.commands.length + data.snapshot.constants.length);
	assert.equal(index.bySymbol('SteamInit').id, 'plugin.bltzsteam.steaminit');
	assert.equal(index.bySymbol('SteamInit', null), null);
	assert.match(index.bySymbol('SteamEventOverlay%').displaySignature, /^Const SteamEventOverlay = /);
	for (const word of ['UserLibs', 'CallDLL', '.decls']) {
		assert.ok(search(index.items, word).some(i => i.id === 'topic.plugins.migration'));
	}
	index.setContext(empty);
	assert.equal(index.items.get('@plugin:bltzsteam').status, 'absent');
	index.setContext({ status: 'no-plugin-list' });
	assert.equal(index.items.get('@plugin:bltzsteam').status, 'unknown');
	index.dispose();
});

test('Live plugin metadata overrides only its own symbols and vanishes on a project change', async () => {
	const index = await setup();
	const plugin = { name: 'local', version: '1.2', local: true, trusted: false };
	const context = { ...empty, plugins: [plugin],
		commands: [{ name: 'MyAdd', plugin: 'local', call: true, signature: 'x,y', help: 'Add two values' }],
		constants: [{ name: 'MyAnswer', plugin: 'local', value: '42' }]
	};
	index.setContext(context);
	assert.equal(index.items.get('@plugin:local').status, 'blocked');
	assert.equal(index.bySymbol('MyAdd', 'local').summary, 'Add two values');
	assert.equal(index.bySymbol('MyAdd', null), null);
	assert.equal(search(index.items, 'MyAnswer')[0].signature, 'Const MyAnswer = 42');
	index.setContext({ ...context, plugins: [{ ...plugin, trusted: true }] });
	assert.equal(index.items.get('@plugin:local').status, 'available');
	index.setContext({ ...context, plugins: [{ ...plugin, trusted: null }] });
	assert.equal(index.items.get('@plugin:local').status, 'detected');
	index.setContext({ ...context, conflicts: [{ plugin: 'local', name: 'LoadMesh', text: 'Built-in command' }] });
	assert.equal(index.items.get('@plugin:local').status, 'conflict');
	assert.equal(index.bySymbol('LoadMesh', null).id, 'command.loadmesh');
	assert.equal(index.bySymbol('LoadMesh', 'local'), null);
	index.setContext(null);
	assert.equal(index.bySymbol('MyAdd', 'local'), null);
	assert.equal(search(index.items, 'MyAnswer').length, 0);
	assert.ok(!index.items.has('@plugin:local'));
	index.dispose();
});

test('An older installation does not make all bundled symbols available', async () => {
	const index = await setup();
	index.setContext({ ...empty, plugins: [{ name: 'bltzsteam', version: '0.1', trusted: true }],
		commands: [{ plugin: 'bltzsteam', name: 'SteamInit', signature: 'appid' }] });
	const members = index.items.get('@plugin:bltzsteam').members;
	assert.equal(members.filter(i => i.symbol === 'SteamInit').length, 1);
	assert.equal(index.items.get('plugin.bltzsteam.steaminit').status, 'available');
	assert.equal(members.find(i => i.symbol === 'SteamEventOverlay').status, 'unlisted');
	index.dispose();
});
