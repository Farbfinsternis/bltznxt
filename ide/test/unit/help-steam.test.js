import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { catalog, search } from '../../src/extensions/help/catalog.js';

const require = createRequire(import.meta.url);
const { buildHelp } = require('../../scripts/help/build.js');
const { signatureOf } = require('../../scripts/help/catalog.js');
const { plugin } = require('../../help/catalog/bltzsteam.json');

test('Steam reference matches the bundled plugin without an installed SDK', async () => {
	const { index, report } = await buildHelp({ snapshot: null, write: false });
	assert.deepEqual(report.errors, []);
	const items = catalog(index, 'en');
	for (const entry of [...plugin.commands, ...plugin.constants]) {
		const key = entry.name.toLowerCase();
		const item = items.get('plugin.bltzsteam.' + key);
		assert.equal(item?.symbol, entry.name, key);
		assert.equal(item.plugin, plugin.name);
		assert.equal(search(items, entry.name)[0]?.id, item.id);
		const source = fs.readFileSync(new URL('../../help/en/plugins/steam/' + key + '.md', import.meta.url), 'utf8');
		if ('value' in entry) {
			assert.equal(item.kind, 'constant');
			assert.ok(source.includes('Const ' + entry.name + ' = ' + entry.value + '`'), key);
		} else {
			assert.equal(item.kind, 'command');
			const params = signatureOf(entry.params);
			const call = entry.name + (entry.ret ? '(' + params + ')' : params ? ' ' + params : '');
			assert.ok(source.split('## Syntax')[1].split('## ')[0].includes(call), key);
		}
	}
});
