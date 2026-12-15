#!/usr/bin/env node
// Generator der Hilfe (HELP_PLAN.md, H3; Format in ide/help/SCHEMA.md).
//
//   node ide/scripts/help/build.js [--compiler <blitzcc>] [--strict] [--out <dir>] [--help-dir <dir>]
//
// Liest ide/help/<lang>/**/*.md, prüft sie und schreibt nach ide/public/help/:
// index.json, report.json und <lang>/<id>.html. Vite liefert public/ aus und
// kopiert es beim Build nach dist/help/.
//
// Ohne Compiler entsteht der Index trotzdem, nur ohne Symbol-Schnappschuss und
// ohne Abdeckung; --strict (Release) macht daraus einen Fehler, ebenso aus
// jeder Warnung. Exit 1 bei Fehlern.

'use strict';

const fs = require('fs');
const path = require('path');
const { readArticle } = require('./content');
const { readCatalogs } = require('./catalog');

const IDE = path.resolve(__dirname, '..', '..');
const REPO = path.resolve(IDE, '..');
const FIRST_LANG = 'en';
// Kennzeichen eines Ausgabeordners, den der Generator angelegt hat (mit der Liste seiner Dateien)
const MARKER = '.bltznxt-help';
const WEIGHT = { symbol: 10, title: 8, alias: 6, heading: 3, summary: 2, body: 1 };
function walk(dir) {
	let out = [];
	let entries;
	try {
		entries = fs.readdirSync(dir, { withFileTypes: true });
	} catch {
		return out;
	}
	for (const e of entries) {
		const p = path.join(dir, e.name);
		if (e.isDirectory()) out = out.concat(walk(p));
		else if (e.isFile() && e.name.toLowerCase().endsWith('.md')) out.push(p);
	}
	return out.sort();
}

const rel = (p) => path.relative(REPO, p).split(path.sep).join('/');

/** Sprachordner: zwei Buchstaben direkt unter help/ */
function languages(helpDir) {
	let names = [];
	try {
		names = fs.readdirSync(helpDir, { withFileTypes: true }).filter((e) => e.isDirectory() && /^[a-z]{2}$/.test(e.name)).map((e) => e.name);
	} catch {
		/* keine Hilfe */
	}
	return [FIRST_LANG, ...names.filter((n) => n !== FIRST_LANG).sort()];
}

function words(text) {
	return text.toLowerCase().match(/[\p{L}\p{N}_]+/gu) || [];
}

// Only visible text from the generator's HTML, including tables and code.
function bodyWords(html) {
	return words(html.replace(/<[^>]*>|&(?:amp|lt|gt|quot);/g, ' '));
}

// A reference must resolve to a file that will actually ship under its root.
function validFile(base, file, folder) {
	const parts = file.split('/');
	if (parts[0] !== folder || parts.some(p => !p || p === '.' || p === '..' || /[\\:\0]/.test(p))) return false;
	let current = base;
	for (const [i, part] of parts.entries()) {
		current = path.join(current, part);
		const stat = fs.lstatSync(current, { throwIfNoEntry: false });
		if (!stat || (i === parts.length - 1 ? !stat.isFile() : !stat.isDirectory())) return false;
	}
	return true;
}

/**
 * Was der Compiler weiß (+k und -plugin-list ohne Quelle), dazu die Kataloge
 * der Plugins, die fehlen dürfen (Steam). null ohne Compiler.
 */
async function compilerSnapshot(compilerPath) {
	const { listContext } = require('../../electron/services/toolchain.js');
	const ctx = await listContext({ compilerPath });
	if (ctx.status === 'no-compiler') return null;
	return {
		compiler: ctx.origin.version,
		// Installed plugins belong to the developer's machine. Package only checked catalogs.
		commands: ctx.commands.filter(c => !c.plugin).map(c => ({ name: c.name, signature: c.signature, plugin: null })),
		keywords: ctx.keywords,
		constants: [],
		plugins: []
	};
}

/** Die Kataloge ergänzen, was der Compiler nicht kennt (Plugin nicht eingerichtet). */
function addCatalogs(snapshot, catalogs) {
	const snap = snapshot || { compiler: null, commands: [], keywords: [], constants: [], plugins: [] };
	for (const cat of catalogs) {
		if (snap.plugins.some((p) => p.name === cat.name)) continue;
		snap.plugins.push({ name: cat.name, version: cat.version, source: 'catalog' });
		const known = new Set(snap.commands.map((c) => c.name.toLowerCase()));
		for (const c of cat.commands) if (!known.has(c.name.toLowerCase())) snap.commands.push({ ...c, plugin: cat.name });
		for (const k of cat.constants) snap.constants.push({ ...k, plugin: cat.name });
	}
	return snap;
}

/**
 * @param {{ helpDir?: string, outDir?: string, compilerPath?: string, strict?: boolean,
 *           snapshot?: object|null, version?: string, write?: boolean }} opts
 *        snapshot: für Tests statt des Compilers (undefined = Compiler fragen)
 */
async function buildHelp(opts = {}) {
	const { areas, locationFor } = await import('../../src/extensions/help/navigation.js');
	const helpDir = opts.helpDir || path.join(IDE, 'help');
	const outDir = opts.outDir || path.join(IDE, 'public', 'help');
	const errors = [];
	const warnings = [];
	const langs = languages(helpDir);

	// ---- Artikel lesen -----------------------------------------------------------------------
	/** lang -> id -> article */
	const byLang = new Map(langs.map((l) => [l, new Map()]));
	for (const lang of langs) {
		const symbols = new Map();
		for (const file of walk(path.join(helpDir, lang))) {
			const a = readArticle(fs.readFileSync(file, 'utf8'), { file: rel(file), lang });
			errors.push(...a.errors);
			warnings.push(...a.warnings);
			const { id, symbol } = a.data;
			if (!id) continue;
			const ids = byLang.get(lang);
			if (ids.has(id)) {
				errors.push({ file: a.file, line: 1, message: `id "${id}" is also used by ${ids.get(id).file}` });
				continue;
			}
			ids.set(id, a);
			if (symbol) {
				const key = symbol.toLowerCase();
				if (symbols.has(key)) errors.push({ file: a.file, line: 1, message: `symbol "${symbol}" is also documented by ${symbols.get(key)}` });
				else symbols.set(key, a.file);
			}
		}
	}
	const first = byLang.get(FIRST_LANG);
	if (!first.size) errors.push({ file: rel(helpDir), line: 0, message: 'no English articles found' });

	// ---- Querbezüge ------------------------------------------------------------------------------
	for (const [lang, ids] of byLang) {
		for (const a of ids.values()) {
			if (lang !== FIRST_LANG && !first.has(a.data.id)) errors.push({ file: a.file, line: 1, message: `no English article with id "${a.data.id}"` });
			const original = first.get(a.data.id);
			if (lang !== FIRST_LANG && original) {
				for (const key of ['kind', 'symbol', 'plugin']) {
					if (a.data[key] !== original.data[key]) errors.push({ file: a.file, line: 1, message: key + ' differs from ' + original.file });
				}
			}
			for (const id of a.data.see) if (!first.has(id)) errors.push({ file: a.file, line: 1, message: `see: unknown id "${id}"` });
			for (const l of a.links) {
				const target = ids.get(l.id) || first.get(l.id);
				if (!target) errors.push({ file: a.file, line: l.line, message: `link to unknown id "${l.id}"` });
				else if (l.anchor && !target.headings.some((h) => h.anchor === l.anchor)) errors.push({ file: a.file, line: l.line, message: `link to unknown heading "${l.id}#${l.anchor}"` });
			}
			if (a.data.example && !validFile(helpDir, a.data.example, 'examples')) errors.push({ file: a.file, line: 1, message: `example not found: ${a.data.example}` });
			for (const s of a.data.samples) if (!validFile(REPO, s, 'samples')) errors.push({ file: a.file, line: 1, message: `sample not found: ${s}` });
		}
	}

	// ---- Schnappschuss und Abdeckung --------------------------------------------------------------
	const catalogs = readCatalogs(path.join(helpDir, 'catalog'), { errors, warnings, repo: REPO });
	let snapshot = opts.snapshot === undefined ? await compilerSnapshot(opts.compilerPath).catch(() => null) : opts.snapshot;
	if (!snapshot) warnings.push({ file: '', line: 0, message: 'no compiler: only catalog symbols are available for coverage (pass --compiler)' });
	const compilerAnswered = Boolean(snapshot);
	snapshot = addCatalogs(snapshot, catalogs);

	const bucket = () => ({ total: 0, documented: 0, missing: [] });
	const coverage = { commands: bucket(), keywords: bucket(), constants: bucket(), plugins: Object.create(null) };
	const known = new Map();
	function count(kind, name, plugin, group) {
		const key = name.toLowerCase();
		known.set(key, { kind, plugin: plugin || null });
		group.total++;
		const article = bySymbol.get(key);
		if (article?.kind === kind && (article.plugin || null) === (plugin || null)) group.documented++;
		else group.missing.push(name);
	}
	const bySymbol = new Map();
	for (const { data } of first.values()) if (data.symbol) bySymbol.set(data.symbol.toLowerCase(), data);
	for (const c of snapshot.commands) {
		count('command', c.name, c.plugin, c.plugin ? (coverage.plugins[c.plugin] ||= bucket()) : coverage.commands);
	}
	for (const k of snapshot.keywords) count('keyword', k, null, coverage.keywords);
	for (const c of snapshot.constants) count('constant', c.name, c.plugin, coverage.constants);
	for (const a of first.values()) {
		const { symbol, kind, plugin } = a.data;
		if (!symbol) continue;
		const expected = known.get(symbol.toLowerCase());
		if (!expected && compilerAnswered) {
			warnings.push({ file: a.file, line: 1, message: 'the compiler does not know symbol "' + symbol + '"' });
		} else if (expected && (expected.kind !== kind || expected.plugin !== (plugin || null))) {
			warnings.push({ file: a.file, line: 1, message: symbol + ' should be a ' + expected.kind + ' from ' + (expected.plugin || 'the core language') });
		}
	}
	for (const [name, b] of [['commands', coverage.commands], ['keywords', coverage.keywords], ['constants', coverage.constants], ...Object.entries(coverage.plugins)]) {
		if (b.missing.length) warnings.push({ file: '', line: 0, message: 'coverage ' + name + ': ' + b.documented + '/' + b.total + ' documented' });
	}

	// ---- Index ------------------------------------------------------------------------------------
	const articles = {};
	const symbols = {};
	const search = Object.fromEntries(langs.map((l) => [l, []]));
	for (const [id, a] of first) {
		const d = a.data;
		const text = {};
		for (const lang of langs) {
			const t = byLang.get(lang).get(id);
			text[lang] = t ? { title: t.data.title, summary: t.data.summary, headings: t.headings.filter((h) => h.level === 2).map((h) => h.text) } : null;
		}
		articles[id] = {
			route: locationFor(id, d),
			kind: d.kind,
			symbol: d.symbol || null,
			category: d.category || null,
			plugin: d.plugin || null,
			compat: d.compat || null,
			since: d.since || null,
			see: d.see,
			example: d.example || null,
			samples: d.samples,
			aliases: d.aliases,
			text
		};
		if (d.symbol) symbols[d.symbol.toLowerCase()] = id;
	}
	for (const lang of langs) {
		const terms = new Map();
		const add = (term, id, w) => {
			const key = term + '\u0000' + id;
			if ((terms.get(key)?.[2] || 0) < w) terms.set(key, [term, id, w]);
		};
		for (const id of Object.keys(articles)) {
			const a = byLang.get(lang).get(id) || first.get(id);
			const d = a.data;
			if (d.symbol) add(d.symbol.toLowerCase(), id, WEIGHT.symbol);
			add(d.title.toLowerCase(), id, WEIGHT.title);
			for (const w of words(d.title)) add(w, id, WEIGHT.title - 1);
			for (const al of first.get(id).data.aliases.concat(lang === FIRST_LANG ? [] : d.aliases)) {
				add(al.toLowerCase(), id, WEIGHT.alias);
				for (const w of words(al)) add(w, id, WEIGHT.alias - 1);
			}
			for (const h of a.headings) for (const w of words(h.text)) add(w, id, WEIGHT.heading);
			for (const w of words(d.summary)) add(w, id, WEIGHT.summary);
			for (const w of new Set(bodyWords(a.html))) add(w, id, WEIGHT.body);
		}
		search[lang] = [...terms.values()].sort((x, y) => (x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : y[2] - x[2]));
	}

	// Themenbaum aus den Kategorien
	const tree = [];
	const node = (list, name) => {
		let n = list.find((x) => x.name === name);
		if (!n) list.push((n = { name, children: [], articles: [] }));
		return n;
	};
	for (const [id, a] of Object.entries(articles)) {
		if (!a.category) continue;
		let list = tree;
		let n = null;
		for (const part of a.category.split('/')) {
			n = node(list, part);
			list = n.children;
		}
		n.articles.push(id);
	}
	const sortTree = (list) => {
		list.sort((x, y) => x.name.localeCompare(y.name));
		for (const n of list) {
			n.articles.sort((x, y) => (articles[x].text.en.title || x).localeCompare(articles[y].text.en.title || y));
			sortTree(n.children);
		}
	};
	sortTree(tree);

	const version = opts.version || JSON.parse(fs.readFileSync(path.join(IDE, 'package.json'), 'utf8')).version;
	const index = { format: 1, bltznxt: version, languages: langs, areas, articles, symbols, tree, search, snapshot: compilerAnswered || catalogs.length ? snapshot : null };

	if (opts.strict) {
		for (const w of warnings) if (w.level !== 'info') errors.push({ ...w, message: w.message + ' (strict)' });
	}
	const report = {
		compiler: snapshot.compiler || null,
		ok: errors.length === 0,
		articles: Object.fromEntries(langs.map((l) => [l, byLang.get(l).size])),
		errors,
		warnings,
		coverage
	};

	// ---- Schreiben --------------------------------------------------------------------------------
	if (opts.write !== false) {
		const written = [];
		const put = (relPath, data) => {
			const p = path.join(outDir, relPath);
			fs.mkdirSync(path.dirname(p), { recursive: true });
			fs.writeFileSync(p, data);
			written.push(relPath.split(path.sep).join('/'));
		};
		prepareOut(outDir);
		put('report.json', JSON.stringify(report, null, 1));
		if (report.ok) {
			put('index.json', JSON.stringify(index));
			for (const [lang, ids] of byLang) for (const [id, a] of ids) put(path.join(lang, id + '.html'), a.html + '\n');
			const examples = path.join(helpDir, 'examples');
			for (const file of walkAll(examples)) put(path.join('examples', path.relative(examples, file)), fs.readFileSync(file));
		}
		// zuletzt: was dem Generator gehört; nur das räumt der nächste Lauf weg
		fs.writeFileSync(path.join(outDir, MARKER), JSON.stringify({ generator: 'bltznxt-help', files: written }, null, 1));
	}
	return { index, report };
}

/** Alle Dateien unter dir (für die Beispiele) */
function walkAll(dir) {
	let out = [];
	let entries;
	try {
		entries = fs.readdirSync(dir, { withFileTypes: true });
	} catch {
		return out;
	}
	for (const e of entries) {
		const p = path.join(dir, e.name);
		if (e.isDirectory()) out = out.concat(walkAll(p));
		else if (e.isFile()) out.push(p);
	}
	return out.sort();
}

/**
 * Den Ausgabeordner vorbereiten, ohne fremde Daten anzufassen: Er muss fehlen,
 * leer sein oder vom Generator stammen (MARKER). Dann werden nur die Dateien
 * gelöscht, die der letzte Lauf dort angelegt hat, und Ordner, die dadurch leer
 * werden. Alles andere bleibt; ein fremder Ordner wird abgelehnt.
 */
function prepareOut(outDir) {
	const root = path.resolve(outDir);
	let entries = null;
	try {
		entries = fs.readdirSync(root);
	} catch (err) {
		if (err.code !== 'ENOENT') throw err;
	}
	if (entries && entries.length) {
		if (!entries.includes(MARKER)) {
			throw new Error(`${outDir} is not empty and was not written by the help generator (no ${MARKER}); choose another --out`);
		}
		let files = [];
		try {
			files = JSON.parse(fs.readFileSync(path.join(root, MARKER), 'utf8')).files || [];
		} catch {
			files = [];
		}
		const dirs = new Set();
		for (const f of files) {
			const p = path.resolve(root, String(f));
			if (!p.startsWith(root + path.sep)) continue; // nie außerhalb des Ordners
			fs.rmSync(p, { force: true });
			for (let d = path.dirname(p); d.startsWith(root + path.sep); d = path.dirname(d)) dirs.add(d);
		}
		for (const d of [...dirs].sort((a, b) => b.length - a.length)) {
			try {
				fs.rmdirSync(d); // nur, wenn leer
			} catch {
				/* enthält Fremdes: bleibt */
			}
		}
		fs.rmSync(path.join(root, MARKER), { force: true });
	}
	fs.mkdirSync(root, { recursive: true });
}

function parseArgs(argv) {
	const opts = {};
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (a === '--strict') opts.strict = true;
		else if (a === '--compiler') opts.compilerPath = argv[++i];
		else if (a === '--out') opts.outDir = path.resolve(argv[++i]);
		else if (a === '--help-dir') opts.helpDir = path.resolve(argv[++i]);
		else if (a === '--no-compiler') opts.snapshot = null;
		else throw new Error(`unknown argument: ${a}`);
	}
	return opts;
}

async function main() {
	let opts;
	try {
		opts = parseArgs(process.argv.slice(2));
	} catch (err) {
		console.error(err.message);
		console.error('usage: build.js [--compiler <blitzcc>] [--no-compiler] [--strict] [--out <dir>] [--help-dir <dir>]');
		process.exit(2);
	}
	let report;
	try {
		({ report } = await buildHelp(opts));
	} catch (err) {
		console.error(`help: ${err.message}`);
		process.exit(1);
	}
	const where = (e) => (e.file ? `${e.file}${e.line ? ':' + e.line : ''}: ` : '');
	for (const e of report.errors) console.error(`${where(e)}error: ${e.message}`);
	for (const w of opts.strict ? [] : report.warnings) console.warn(`${where(w)}warning: ${w.message}`);
	const counts = Object.entries(report.articles).map(([l, n]) => `${l} ${n}`).join(', ');
	console.log(`help: ${counts} articles, ${report.errors.length} errors, ${report.warnings.length} warnings`);
	process.exit(report.ok ? 0 : 1);
}

if (require.main === module) main();

module.exports = { buildHelp, addCatalogs };
