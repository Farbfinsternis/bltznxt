// mergePlugins: Kurzhilfe und Konstanten aus `blitzcc -plugin-list` zu den
// Symbolen aus `+k` (PLUGINS.md, PL6).

import test from 'node:test';
import assert from 'node:assert';
import { createRequire } from 'node:module';

const { parseSymbols, mergePlugins } = createRequire(import.meta.url)('../../electron/services/toolchain.js');

const plusK = ['If', 'Text x,y,s$', 'TestPlugAdd ( a,b )', 'TestPlugLog msg$', ''].join('\n');
const list = JSON.stringify({
	plugins: [{
		name: 'bltztest', version: '0.1.0', prefix: 'TestPlug', abi: 1, dir: 'x',
		commands: [
			{ name: 'TestPlugAdd', ret: '%', params: 'a%,b%', help: 'Adds two numbers', conflict: '' },
			{ name: 'TestPlugLog', ret: '', params: 'msg$', help: '', conflict: '' },
			{ name: 'TestPlugGone', ret: '', params: '', help: 'not in +k', conflict: 'clash' }
		],
		constants: [{ name: 'TestPlugAnswer', type: '%', value: '42' }]
	}],
	warnings: []
});

test('Befehle eines Plugins bekommen Plugin und Kurzhilfe', () => {
	const s = mergePlugins(parseSymbols(plusK), list);
	const add = s.commands.find((c) => c.name === 'TestPlugAdd');
	assert.strictEqual(add.plugin, 'bltztest');
	assert.strictEqual(add.help, 'Adds two numbers');
	// ohne Hilfetext kein leeres Feld, eingebaute Befehle bleiben unberührt
	assert.strictEqual(s.commands.find((c) => c.name === 'TestPlugLog').help, undefined);
	assert.strictEqual(s.commands.find((c) => c.name === 'Text').plugin, undefined);
	// ein Befehl, den +k wegen eines Zusammenstoßes nicht nennt, kommt nicht dazu
	assert.strictEqual(s.commands.some((c) => c.name === 'TestPlugGone'), false);
});

test('Konstanten der Plugins', () => {
	const s = mergePlugins(parseSymbols(plusK), list);
	assert.deepStrictEqual(s.constants, [{ name: 'TestPlugAnswer', type: '%', value: '42', plugin: 'bltztest' }]);
});

test('Kaputtes JSON (älterer Compiler) lässt die Symbole, wie sie sind', () => {
	const s = mergePlugins(parseSymbols(plusK), 'unknown option');
	assert.strictEqual(s.constants, undefined);
	assert.strictEqual(s.commands.length, 3);
});
