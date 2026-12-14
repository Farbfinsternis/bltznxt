// Generator der Hilfe (HELP_PLAN.md, H3; ide/help/SCHEMA.md): Markdown-Teilmenge,
// Front Matter, Querbezüge, Abdeckung und der Steam-Katalog ohne SDK.

import test from 'node:test';
import { catalog, search } from '../../src/extensions/help/catalog.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { renderMarkdown } = require('../../scripts/help/markdown.js');
const { parseFrontMatter, readArticle } = require('../../scripts/help/content.js');
const { buildHelp } = require('../../scripts/help/build.js');
const { readSourceTable, compareCatalog, signatureOf } = require('../../scripts/help/catalog.js');

// fileURLToPath: ein Pfad mit Leerzeichen kommt sonst als %20 an
const IDE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const REPO = path.resolve(IDE, '..');

// ---- Markdown ---------------------------------------------------------------------------------

test('Markdown: erlaubte Elemente werden zu bereinigtem HTML', () => {
	const md = [
		'## Syntax',
		'',
		'```blitz',
		'If a < b Then Print "<x>"',
		'```',
		'',
		'Text with *em*, **strong**, `a<b` and [a link](help:command.loadmesh#syntax).',
		'',
		'- one',
		'  - nested',
		'- two',
		'',
		'| A | B |',
		'|---|--:|',
		'| 1 | 2 |',
		'',
		'> **Note:** careful'
	].join('\n');
	const r = renderMarkdown(md);
	assert.deepEqual(r.errors, []);
	assert.match(r.html, /<h2 id="syntax">Syntax<\/h2>/);
	assert.match(r.html, /<pre data-lang="blitz"><code>If a &lt; b Then Print &quot;&lt;x&gt;&quot;<\/code><\/pre>/);
	assert.match(r.html, /<em>em<\/em>, <strong>strong<\/strong>, <code>a&lt;b<\/code>/);
	assert.match(r.html, /<a data-help="command.loadmesh" data-anchor="syntax">a link<\/a>/);
	assert.match(r.html, /<ul><li>one<ul><li>nested<\/li><\/ul><\/li><li>two<\/li><\/ul>/);
	assert.match(r.html, /<td style="text-align:right">2<\/td>/);
	assert.match(r.html, /<blockquote><p><strong>Note:<\/strong> careful<\/p><\/blockquote>/);
	assert.deepEqual(r.links, [{ id: 'command.loadmesh', anchor: 'syntax', line: 7 }]);
});

test('Markdown: alles außerhalb der Teilmenge ist ein Fehler mit Zeile', () => {
	const cases = {
		'<b>x</b>': 'raw HTML',
		'<!-- c -->': 'raw HTML',
		'![pic](a.png)': 'images',
		'[x](other.md)': 'link target',
		'[x](http://example.com)': 'link target',
		'[x](javascript:alert(1))': 'link target',
		'# Title': 'no # heading',
		'#### Deep': 'only ## and ###',
		'```\ncode\n```': 'needs a language',
		'```python\nx\n```': 'not allowed',
		'```blitz\nopen': 'unclosed',
		'- [ ] task': 'task lists',
		'- a\n      - b\n          - c': 'one level',
		'> > nested': 'nested block quotes',
		'| a |\n| b |': 'separator row',
		'text[^1]': 'footnotes'
	};
	for (const [md, expected] of Object.entries(cases)) {
		const r = renderMarkdown('\n' + md, { line: 10 });
		assert.ok(r.errors.some((e) => e.message.includes(expected)), `${JSON.stringify(md)} -> ${JSON.stringify(r.errors)}`);
		assert.ok(r.errors.every((e) => e.line >= 11), `line numbers count from the body: ${JSON.stringify(r.errors)}`);
		assert.doesNotMatch(r.html, /<(?!\/?(h2|h3|p|em|strong|code|pre|ul|ol|li|table|thead|tbody|tr|th|td|blockquote|a)[\s>])/);
	}
});

// ---- Front Matter -------------------------------------------------------------------------------

test('Front Matter: Werte, Listen, Fehler', () => {
	const fm = parseFrontMatter('---\nid: command.text\nsummary: Draws text: at x, y.\nsee: [a.b, c.d]\nbogus: 1\n---\nBody');
	assert.equal(fm.data.summary, 'Draws text: at x, y.');
	assert.deepEqual(fm.data.see, ['a.b', 'c.d']);
	assert.equal(fm.body, 'Body');
	assert.equal(fm.bodyLine, 7);
	assert.ok(fm.errors.some((e) => e.message.includes('unknown key "bogus"') && e.line === 5));
	assert.ok(parseFrontMatter('id: x').errors[0].message.includes('front matter missing'));
});

test('Artikel: Pflichtfelder und Regeln je Art', () => {
	const bad = readArticle('---\nid: Command.Text\nkind: command\ntitle: Txt\nsymbol: Text$\nsummary: x\ncompat: maybe\n---\n', { file: 'x.md', lang: 'en' });
	const msgs = bad.errors.map((e) => e.message).join('\n');
	assert.match(msgs, /invalid id/);
	assert.match(msgs, /invalid symbol/);
	assert.match(msgs, /title "Txt" must equal symbol/);
	assert.match(msgs, /missing required key "category"/);
	assert.match(msgs, /invalid compat/);

	const ok = readArticle('---\nid: command.text\nkind: command\ntitle: Text\nsymbol: Text\ncategory: commands/2d\nsummary: Draws text.\ncompat: changed\n---\n## Syntax\n', { file: 'y.md', lang: 'en' });
	assert.deepEqual(ok.errors, []);
	assert.match(ok.warnings[0].message, /without "## Differences to Blitz3D"/);
});

// ---- Generator ----------------------------------------------------------------------------------

function helpDir(files) {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-help-'));
	for (const [rel, text] of Object.entries(files)) {
		fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
		fs.writeFileSync(path.join(dir, rel), text);
	}
	return dir;
}
const article = (id, symbol, extra = '') =>
	`---\nid: ${id}\nkind: command\ntitle: ${symbol}\nsymbol: ${symbol}\ncategory: commands/2d\nsummary: ${symbol} does things.\n${extra}---\n## Syntax\n\n\`\`\`blitz\n${symbol}\n\`\`\`\n`;
const snapshot = {
	compiler: '0.11.0',
	commands: [{ name: 'Text', signature: 'x,y,s$', plugin: null }, { name: 'Cls', signature: '', plugin: null }],
	keywords: ['If'],
	constants: [],
	plugins: []
};

test('Generator: Index mit Symbolen, Baum, Suche und Sprachrückfall', async () => {
	const dir = helpDir({
		'en/2d/text.md': article('command.text', 'Text', 'aliases: [print string]\nsee: [command.cls]\n'),
		'en/2d/cls.md': article('command.cls', 'Cls'),
		'de/2d/text.md': article('command.text', 'Text').replace('Text does things.', 'Schreibt Text.')
	});
	const { index, report } = await buildHelp({ helpDir: dir, write: false, snapshot, version: '0.11.0' });
	assert.deepEqual(report.errors, []);
	assert.deepEqual(index.languages, ['en', 'de']);
	assert.equal(index.symbols.text, 'command.text');
	assert.equal(index.articles['command.text'].text.de.summary, 'Schreibt Text.');
	assert.equal(index.articles['command.cls'].text.de, null);
	assert.deepEqual(index.tree[0].children[0].articles, ['command.cls', 'command.text']);
	assert.ok(index.search.en.some(([t, id, w]) => t === 'print string' && id === 'command.text' && w === 6));
	assert.ok(index.search.de.some(([t, id]) => t === 'schreibt' && id === 'command.text'));
	assert.deepEqual(report.coverage.commands, { total: 2, documented: 2, missing: [] });
	assert.deepEqual(report.coverage.keywords.missing, ['If']);
});

test('Volltext: Tabellen, Beispielcode, Typzeichen und übersetzte Texte ohne HTML oder Linkziele', async () => {
	const dir = helpDir({
		'en/a.md': article('command.text', 'Text') + '\n| Term | Note |\n| --- | --- |\n| Pixel | Sample |\n\n[Guide](https://hidden.example)\n\n```blitz\nPrint title$\n```\n',
		'en/b.md': article('command.cls', 'Cls') + '\nPixel and Text.\n',
		'de/a.md': article('command.text', 'Text') + '\nGröße wählen.\n'
	});
	const { index, report } = await buildHelp({ helpDir: dir, write: false, snapshot });
	assert.deepEqual(report.errors, []);
	const items = catalog(JSON.parse(JSON.stringify(index)), 'de');
	const hits = q => search(items, q).map(item => item.title);
	assert.deepEqual(hits('pixel TITLE$'), ['Text']);
	assert.deepEqual(hits('Größe'), ['Text']);
	assert.deepEqual(hits('Text'), ['Text', 'Cls']);
	assert.deepEqual(hits('hidden'), []);
	assert.deepEqual(hits('thead'), []);
	assert.deepEqual(hits('data-lang'), []);
});

test('Abdeckung zählt nur die richtige Symbolart und Herkunft, auch bei Konstanten', async () => {
	const dir = helpDir({
		'en/a.md': article('command.text', 'Text', 'plugin: other\n'),
		'en/b.md': article('command.cls', 'Cls').replace('kind: command', 'kind: keyword'),
		'en/c.md': article('constant.demo', 'Demo', 'plugin: demo\n').replace('kind: command', 'kind: constant')
	});
	const { report } = await buildHelp({ helpDir: dir, write: false, snapshot: {
		...snapshot, constants: [{ name: 'Demo', plugin: 'demo' }, { name: 'Unknown', plugin: 'demo' }]
	} });
	assert.equal(report.ok, true);
	assert.equal(report.compiler, snapshot.compiler);
	assert.deepEqual(report.coverage.commands.missing, ['Text', 'Cls']);
	assert.deepEqual(report.coverage.constants, { total: 2, documented: 1, missing: ['Unknown'] });
	assert.equal(report.warnings.filter(w => w.message.includes('should be a command')).length, 2);
});

test('Generator: leere Quelle, vertauschte Übersetzung und nicht auslieferbare Beispiele', async () => {
	const dir = helpDir({
		'en/a.md': article('command.text', 'Text', 'example: examples/../note.bb\nsamples: [samples/../README.md]\n'),
		'de/a.md': article('command.text', 'Cls', 'example: examples/sub\n'),
		'examples/sub/demo.bb': 'End',
		'note.bb': 'End'
	});
	const { report } = await buildHelp({ helpDir: dir, write: false, snapshot: null });
	assert.equal(report.errors.filter(e => e.message.includes('example not found')).length, 2);
	assert.ok(report.errors.some(e => e.message.includes('sample not found')));
	assert.ok(report.errors.some(e => e.message.includes('symbol differs')));
	const empty = await buildHelp({ helpDir: helpDir({}), write: false, snapshot: null });
	assert.equal(empty.report.ok, false);
});

test('Generator: doppelte IDs und Symbole, unbekannte Verweise, fehlende Beispiele', async () => {
	const dir = helpDir({
		'en/a.md': article('command.text', 'Text', 'see: [command.nothing]\nexample: examples/missing.bb\nsamples: [samples/nope.bb]\n') + '\n[x](help:command.cls#nope)\n',
		'en/b.md': article('command.text', 'Cls'),
		'en/c.md': article('command.cls', 'Cls').replace('command.cls', 'command.cls'),
		'en/d.md': article('command.other', 'text'),
		'de/e.md': article('command.german', 'Cls')
	});
	const { report } = await buildHelp({ helpDir: dir, write: false, snapshot: null });
	const msgs = report.errors.map((e) => e.message).join('\n');
	assert.match(msgs, /id "command.text" is also used/);
	assert.match(msgs, /symbol "text" is also documented|symbol "Text" is also documented/i);
	assert.match(msgs, /see: unknown id "command.nothing"/);
	assert.match(msgs, /example not found: examples\/missing.bb/);
	assert.match(msgs, /sample not found: samples\/nope.bb/);
	assert.match(msgs, /link to unknown heading "command.cls#nope"/);
	assert.match(msgs, /no English article with id "command.german"/);
	assert.equal(report.ok, false);
});

test('Generator: --strict macht Warnungen zu Fehlern, schreibt bei Fehlern keinen Index', async () => {
	const dir = helpDir({ 'en/a.md': article('command.text', 'Text') });
	const out = path.join(dir, 'out');
	const { report } = await buildHelp({ helpDir: dir, outDir: out, snapshot, strict: true });
	assert.equal(report.ok, false);
	assert.match(report.errors.map((e) => e.message).join('\n'), /coverage commands: 1\/2 documented \(strict\)/);
	assert.ok(fs.existsSync(path.join(out, 'report.json')));
	assert.ok(!fs.existsSync(path.join(out, 'index.json')));

	const ok = await buildHelp({ helpDir: dir, outDir: out, snapshot });
	assert.equal(ok.report.ok, true);
	assert.match(fs.readFileSync(path.join(out, 'en', 'command.text.html'), 'utf8'), /<h2 id="syntax">/);
	assert.ok(fs.existsSync(path.join(out, 'index.json')));
});

// ---- Steam-Katalog ------------------------------------------------------------------------------

test('Steam-Katalog: der eingecheckte Katalog passt zu sdk/steam/bltzsteam.cpp', () => {
	const cat = JSON.parse(fs.readFileSync(path.join(IDE, 'help', 'catalog', 'bltzsteam.json'), 'utf8'));
	const table = readSourceTable(fs.readFileSync(path.join(REPO, cat.source), 'utf8'));
	assert.equal(table.name, 'bltzsteam');
	assert.equal(table.commands.length, cat.plugin.commands.length);
	assert.equal(table.constants.length, cat.plugin.constants.length);
	assert.deepEqual(compareCatalog(cat.plugin, table), []);
});

test('Steam-Katalog: Abweichungen im Quelltext werden erkannt', () => {
	const cpp = [
		'  CMD("SteamInit", "%", "appid%=0", "Starts Steam, \\"quoted\\"", cmdInit),',
		'  CMD("SteamNew",  "",  "",         "added later",              cmdNew),',
		'  KINT("SteamEventQuit", kQuit),',
		'const bltz_plugin plugin = { sizeof(bltz_plugin), BLTZ_PLUGIN_ABI, "bltzsteam", "0.7.0", "Steam" };'
	].join('\n');
	const table = readSourceTable(cpp);
	assert.equal(table.commands[0].help, 'Starts Steam, "quoted"');
	const plugin = {
		version: '0.6.0',
		commands: [{ name: 'SteamInit', ret: '%', params: 'appid%', help: 'Starts Steam, "quoted"' }],
		constants: [{ name: 'SteamEventQuit' }, { name: 'SteamEventGone' }]
	};
	assert.deepEqual(compareCatalog(plugin, table), [
		'version: catalog 0.6.0, source 0.7.0',
		'command SteamNew: only in the source',
		'command SteamInit: params differs',
		'constant SteamEventGone: only in the catalog'
	]);
});

test('Steam-Katalog: Signaturen wie +k', () => {
	assert.equal(signatureOf('appid%=0'), '[appid]');
	assert.equal(signatureOf('file$,name$="a,b"'), 'file$[,name$]');
	assert.equal(signatureOf('board$,mode%=0,count%=10'), 'board$[,mode][,count]');
	assert.equal(signatureOf(''), '');
});

test('Generator: ein fremder Ausgabeordner wird abgelehnt, nichts darin gelöscht', async () => {
	const dir = helpDir({ 'en/a.md': article('command.text', 'Text') });
	const out = path.join(dir, 'foreign');
	fs.mkdirSync(path.join(out, 'sub'), { recursive: true });
	fs.writeFileSync(path.join(out, 'keep.txt'), 'mine');
	fs.writeFileSync(path.join(out, 'sub', 'keep2.txt'), 'mine too');
	await assert.rejects(buildHelp({ helpDir: dir, outDir: out, snapshot }), /not written by the help generator/);
	assert.equal(fs.readFileSync(path.join(out, 'keep.txt'), 'utf8'), 'mine');
	assert.equal(fs.readFileSync(path.join(out, 'sub', 'keep2.txt'), 'utf8'), 'mine too');
});

test('Generator: ein neuer Lauf ersetzt nur eigene Dateien, Fremdes daneben bleibt', async () => {
	const dir = helpDir({
		'en/a.md': article('command.text', 'Text'),
		'en/b.md': article('command.cls', 'Cls'),
		'examples/deep/x.bb': 'Print 1'
	});
	const out = path.join(dir, 'out');
	assert.equal((await buildHelp({ helpDir: dir, outDir: out, snapshot })).report.ok, true);
	assert.ok(fs.existsSync(path.join(out, 'en', 'command.cls.html')));
	assert.ok(fs.existsSync(path.join(out, 'examples', 'deep', 'x.bb')));
	// jemand legt etwas in den Ausgabeordner, ein Artikel fällt weg
	fs.writeFileSync(path.join(out, 'en', 'notes.txt'), 'foreign');
	fs.rmSync(path.join(dir, 'en', 'b.md'));
	assert.equal((await buildHelp({ helpDir: dir, outDir: out, snapshot })).report.ok, true);
	assert.ok(!fs.existsSync(path.join(out, 'en', 'command.cls.html')), 'the stale article is gone');
	assert.ok(fs.existsSync(path.join(out, 'en', 'command.text.html')));
	assert.equal(fs.readFileSync(path.join(out, 'en', 'notes.txt'), 'utf8'), 'foreign');
	const marker = JSON.parse(fs.readFileSync(path.join(out, '.bltznxt-help'), 'utf8'));
	assert.ok(!marker.files.includes('en/notes.txt'));
	assert.ok(marker.files.includes('examples/deep/x.bb'));
});

test('Generator: Einträge der Dateiliste außerhalb des Ordners werden nie gelöscht', async () => {
	const dir = helpDir({ 'en/a.md': article('command.text', 'Text'), 'outside.txt': 'keep' });
	const out = path.join(dir, 'out');
	fs.mkdirSync(out);
	fs.writeFileSync(path.join(out, '.bltznxt-help'), JSON.stringify({ files: ['../outside.txt', '../en/a.md'] }));
	assert.equal((await buildHelp({ helpDir: dir, outDir: out, snapshot })).report.ok, true);
	assert.equal(fs.readFileSync(path.join(dir, 'outside.txt'), 'utf8'), 'keep');
	assert.ok(fs.existsSync(path.join(dir, 'en', 'a.md')));
});
