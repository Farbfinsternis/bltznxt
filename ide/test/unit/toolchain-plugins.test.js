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

test('Befehle eines Plugins neben der Quelldatei kommen dazu, wie +k sie zeigen würde (PL7)', () => {
	const local = JSON.stringify({
		plugins: [{
			name: 'myplugin', version: '1.0.0', prefix: 'MyPlug', abi: 1, dir: 'y',
			commands: [
				{ name: 'MyPlugAdd', ret: '%', params: 'a%,b%', help: 'Adds two numbers', conflict: '' },
				{ name: 'MyPlugGreet', ret: '$', params: 'name$?', help: 'Returns a greeting', conflict: '' },
				{ name: 'MyPlugFree', ret: '', params: 'counter%', help: '', conflict: '' },
				{ name: 'MyPlugMix', ret: '#', params: 'a#,b%?,c$?', help: '', conflict: '' }
			],
			constants: []
		}],
		warnings: []
	});
	const s = mergePlugins(parseSymbols(plusK), local);
	// dieselbe Form, die parseSymbols aus der +k-Zeile gemacht hätte
	const same = (name, line) => {
		const fromK = parseSymbols(line + '\n').commands[0];
		const got = s.commands.find((c) => c.name === name);
		for (const f of ['name', 'signature', 'params', 'call', 'ret']) assert.deepStrictEqual(got[f], fromK[f], `${name}.${f}`);
		assert.strictEqual(got.plugin, 'myplugin');
	};
	same('MyPlugAdd', 'MyPlugAdd ( a,b )');
	same('MyPlugGreet', 'MyPlugGreet$ ( [name$] )');
	same('MyPlugFree', 'MyPlugFree counter');
	same('MyPlugMix', 'MyPlugMix# ( a#[,b][,c$] )');
	assert.strictEqual(s.commands.find((c) => c.name === 'MyPlugAdd').help, 'Adds two numbers');
});

test('Zusammenstöße landen in conflicts, der gleichnamige Befehl aus +k bleibt unverändert (H0)', () => {
	const clash = JSON.stringify({
		plugins: [{
			name: 'clashy', version: '1.0.0', prefix: 'X', abi: 1, dir: 'z',
			commands: [
				{ name: 'Text', ret: '', params: 'a%', help: 'my own Text', conflict: 'Text is a built-in command' },
				{ name: 'XOk', ret: '', params: '', help: 'fine', conflict: '' }
			],
			constants: []
		}],
		warnings: []
	});
	const s = mergePlugins(parseSymbols(plusK), clash);
	const text = s.commands.find((c) => c.name === 'Text');
	assert.strictEqual(text.plugin, undefined);
	assert.strictEqual(text.help, undefined);
	assert.deepStrictEqual(s.conflicts, [{ name: 'Text', plugin: 'clashy', text: 'Text is a built-in command' }]);
	assert.strictEqual(s.commands.find((c) => c.name === 'XOk').plugin, 'clashy');
});

test('mergePlugins nimmt auch schon gelesenes JSON', () => {
	const s = mergePlugins(parseSymbols(plusK), JSON.parse(list));
	assert.strictEqual(s.commands.find((c) => c.name === 'TestPlugAdd').help, 'Adds two numbers');
	assert.deepStrictEqual(s.conflicts, [{ name: 'TestPlugGone', plugin: 'bltztest', text: 'clash' }]);
});
