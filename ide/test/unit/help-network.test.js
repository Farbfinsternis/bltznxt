import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { catalog, search } from '../../src/extensions/help/catalog.js';

const require = createRequire(import.meta.url);
const { buildHelp } = require('../../scripts/help/build.js');
const api = fs.readFileSync(new URL('../../../src/compiler/bb_api.h', import.meta.url), 'utf8');

// Check the offline build against the same declarations that programs include.
// CopyStream belongs to the general stream reference.
test('H5: every socket and multiplayer command has a searchable reference and matching parameters', async () => {
	const { index, report } = await buildHelp({ snapshot: null, write: false });
	assert.deepEqual(report.errors, []);
	const items = catalog(index, 'en');
	for (const section of ['bb_socket.h', 'bb_net.h']) {
		const declarations = api.split('// ---- ' + section + ' ----')[1].split('// ----')[0];
		const functions = [...declarations.matchAll(/^(?:int|void|bbString) bb_(\w+)\(([^)]*)\);/gm)];
		assert.ok(functions.length, section);
		for (const [, name, params] of functions) {
			if (name === 'CopyStream') continue;
			const id = index.symbols[name.toLowerCase()];
			const item = items.get(id);
			assert.equal(item?.symbol, name, name);
			assert.equal(item.kind, 'command');
			assert.equal(search(items, name)[0]?.id, id, name);
			const network = section === 'bb_net.h';
			assert.equal(item.category.startsWith('commands/networking/multiplayer'), network, name);
			const file = new URL('../../help/en/network/' + name.toLowerCase() + '.md', import.meta.url);
			const source = fs.readFileSync(file, 'utf8');
			const expected = params ? params.split(',').map(p => p.split('=')[0].trim().split(' ').at(-1)) : [];
			const actual = [...(source.split('## Parameters')[1] || '').split('## ')[0].matchAll(/^\| (\w+)\$? \| /gm)].map(m => m[1]).filter(p => p !== 'Parameter');
			assert.deepEqual(actual, expected, name);
		}
	}
	for (const [query, topic] of [['NAT IPv6 STUN', 'internet'], ['NetChat 102', 'migration'], ['loopback TCP UDP', 'streams'], ['NetChat troubleshooting', 'diagnostics']]) {
		assert.ok(search(items, query).some(item => item.id === 'topic.network.' + topic), query);
	}
});
