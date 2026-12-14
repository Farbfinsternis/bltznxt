// Werkzeuge der Kernreferenz (HELP_PLAN.md, H4): Arbeitsliste und
// Beispielprüfung, ohne Compiler. Dazu die Artikel selbst: Jeder Befehlsartikel
// nennt seine Abschnitte in der Reihenfolge aus SCHEMA.md und hat ein Beispiel.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { arity, CATEGORY } = require('../../scripts/help/inventory.js');
const { blocks } = require('../../scripts/help/check-examples.js');
const { readArticle } = require('../../scripts/help/content.js');

const IDE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('arity reads the +k signature', () => {
	assert.deepEqual(arity(''), [0, 0]);
	assert.deepEqual(arity('x#'), [1, 1]);
	assert.deepEqual(arity('s$,sub$[,start]'), [2, 3]);
	assert.deepEqual(arity('entity[,mode][,speed#][,sequence][,transition#]'), [1, 5]);
	assert.deepEqual(arity('[timeout]'), [0, 1]);
});

test('every Blitz3D help category has a place in the topic tree', () => {
	for (const [key, cat] of Object.entries(CATEGORY)) {
		assert.match(key, /^[23]d:/);
		assert.match(cat, /^commands\/[a-z0-9/-]+$/);
	}
});

test('blocks finds code blocks with their section, outside the front matter', () => {
	const text = ['---', 'id: command.x', '---', '', '## Syntax', '', '```blitz', 'X a', '```', '', '## Example', '', '```blitz', 'Print 1', 'Print 2', '```', ''].join('\n');
	const b = blocks(text);
	assert.equal(b.length, 2);
	assert.deepEqual([b[0].section, b[0].code], ['Syntax', 'X a\n']);
	assert.deepEqual([b[1].section, b[1].lang, b[1].line, b[1].code], ['Example', 'blitz', 13, 'Print 1\nPrint 2\n']);
});

function articles(dir) {
	let out = [];
	for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
		const p = path.join(dir, e.name);
		if (e.isDirectory()) out = out.concat(articles(p));
		else if (e.name.endsWith('.md')) out.push(p);
	}
	return out;
}

test('command articles keep the section order and have an example', () => {
	const order = ['Syntax', 'Parameters', 'Returns', 'Errors', 'Differences to Blitz3D', 'Example'];
	const root = path.join(IDE, 'help', 'en', 'commands');
	if (!fs.existsSync(root)) return;
	for (const file of articles(root)) {
		const a = readArticle(fs.readFileSync(file, 'utf8'), { file, lang: 'en' });
		if (a.data.kind !== 'command') continue;
		const h2 = a.headings.filter((h) => h.level === 2).map((h) => h.text);
		const known = h2.filter((h) => order.includes(h));
		assert.deepEqual(known, [...known].sort((x, y) => order.indexOf(x) - order.indexOf(y)), `${file}: section order`);
		assert.ok(h2.includes('Syntax'), `${file}: no Syntax`);
		assert.ok(h2.includes('Example'), `${file}: no Example`);
		if (a.data.compat && a.data.compat !== 'original') assert.ok(h2.includes('Differences to Blitz3D'), `${file}: no Differences`);
	}
});
