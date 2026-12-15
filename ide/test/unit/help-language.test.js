import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { catalog, search } from '../../src/extensions/help/catalog.js';

const { buildHelp } = createRequire(import.meta.url)('../../scripts/help/build.js');

test('Compiler keywords and IDE guides are searchable with an offline English fallback', async () => {
	const compiler = fs.readFileSync(new URL('../../../src/compiler/blitzcc.cpp', import.meta.url), 'utf8');
	const list = compiler.split('kBlitzKeywords[] = {')[1].split('};')[0];
	const keywords = [...list.matchAll(/"(\w+)"/g)].map(m => m[1]);
	assert.ok(keywords.length);
	const { index, report } = await buildHelp({ snapshot: null, write: false });
	assert.deepEqual(report.errors, []);
	const items = catalog(index, 'de');
	for (const word of keywords) {
		const item = items.get(index.symbols[word.toLowerCase()]);
		assert.equal(item?.kind, 'keyword', word);
		assert.equal(item.symbol, word);
		assert.equal(search(items, word)[0]?.id, item.id, word);
	}
	for (const [query, id] of [
		['Kontrollstrukturen', 'keyword.if'], ['Typen', 'keyword.type'],
		['Projekte', 'topic.ide.projects'], ['Haltepunkt', 'topic.ide.debugger'],
		['F12', 'topic.ide.editing'], ['Spielordner', 'topic.ide.game-folder'],
		['Kompatibilität', 'topic.ide.migration']
	]) {
		assert.ok(search(items, query).some(item => item.id === id), query);
		assert.ok(items.get(id).see.length, id);
	}
});
