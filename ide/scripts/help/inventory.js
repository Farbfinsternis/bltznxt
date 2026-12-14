#!/usr/bin/env node
// Arbeitsliste für die Kernreferenz (HELP_PLAN.md, H4).
//
//   node ide/scripts/help/inventory.js --compiler <bltznxt blitzcc>
//        [--original <Blitz3D-Ordner>] [--out ide/help/WORKLIST.md]
//
// Stellt jedes eingebaute Symbol von BLTZNXT (`+k`) neben das Original:
// Signatur aus `blitzcc +k` von Blitz3D, Kategorie aus dessen Hilfe
// (help/commands/command_list_*_cat_N.htm). Daraus folgen ein Vorschlag für
// `category` und `compat` (neu / mehr Parameter / wie das Original), die
// Datei der Runtime mit der Umsetzung und der Stand des Artikels.
//
// Die Vorschläge sind Ausgangspunkt, kein Ergebnis: `changed` erkennt nur,
// wer die Umsetzung liest; jeder Artikel wird gegen die Runtime geprüft.
// Die Originalinstallation liegt nicht im Repo; ohne --original enthält die
// Liste nur die BLTZNXT-Seite.

'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { parseSymbols } = require('../../electron/services/toolchain.js');
const { readArticle } = require('./content');

const IDE = path.resolve(__dirname, '..', '..');
const REPO = path.resolve(IDE, '..');

// Kategorien der Originalhilfe -> Themenbaum von BLTZNXT (category)
const CATEGORY = {
	'2d:Basic': 'commands/basics/program',
	'2d:Maths': 'commands/basics/math',
	'2d:String': 'commands/basics/strings',
	'2d:Text': 'commands/2d/text',
	'2d:Input': 'commands/input',
	'2d:Bank': 'commands/basics/banks',
	'2d:File': 'commands/files/files',
	'2d:File/Stream': 'commands/files/streams',
	'2d:Network': 'commands/networking/general',
	'2d:TCP (Network)': 'commands/networking/tcp',
	'2d:UDP (Network)': 'commands/networking/udp',
	'2d:DirectPlay': 'commands/networking/multiplayer',
	'2d:DirectShow': 'commands/2d/movies',
	'2d:Sound/Music': 'commands/audio',
	'2d:Graphics': 'commands/2d/graphics',
	'2d:Image': 'commands/2d/images',
	'2d:Time': 'commands/basics/time',
	'2d:System': 'commands/basics/system',
	'2d:Debug': 'commands/basics/debug',
	'3d:Global': 'commands/3d/global',
	'3d:Texture': 'commands/3d/textures',
	'3d:Brush': 'commands/3d/brushes',
	'3d:Mesh': 'commands/3d/meshes',
	'3d:Surface': 'commands/3d/surfaces',
	'3d:Camera': 'commands/3d/cameras',
	'3d:Light': 'commands/3d/lights',
	'3d:Pivot': 'commands/3d/pivots',
	'3d:Sprite': 'commands/3d/sprites',
	'3d:MD2': 'commands/3d/md2',
	'3d:BSP': 'commands/3d/bsp',
	'3d:Plane': 'commands/3d/planes',
	'3d:Mirror': 'commands/3d/mirrors',
	'3d:Terrain': 'commands/3d/terrains',
	'3d:Listener/Audio': 'commands/audio/3d',
	'3d:Entity Movement': 'commands/3d/entity-movement',
	'3d:Entity Animation': 'commands/3d/entity-animation',
	'3d:Entity Control': 'commands/3d/entity-control',
	'3d:Entity State': 'commands/3d/entity-state',
	'3d:Entity Collision': 'commands/3d/entity-collision',
	'3d:3D Maths': 'commands/3d/math',
	'3d:Graphics Mode': 'commands/3d/graphics-mode'
};

// Symbole ohne Seite in der Originalhilfe und die Schlüsselwörter: von Hand eingeordnet
const MANUAL = {
	'commands/2d/graphics': ['BufferDirty', 'BufferHeight', 'BufferWidth', 'GraphicsLost', 'GraphicsMode', 'GraphicsRate', 'Poly', 'Rgb'],
	'commands/2d/images': ['DrawImageEllipse', 'FlipImage', 'MirrorImage', 'ImagesColl', 'ImageXColl', 'ImageYColl'],
	'commands/3d/global': ['ActiveTextures', 'Stats3D'],
	'commands/3d/meshes': ['MeshCullBox'],
	'commands/audio': ['MusicPlaying', 'StopMusic'],
	'commands/basics/debug': ['RuntimeStats'],
	'commands/basics/math': ['Max', 'Min'],
	'commands/basics/system': ['Confirm', 'Notify', 'Proceed', 'PollEvents'],
	'commands/input': ['DirectInputEnabled', 'EnableDirectInput', 'JoyWait', 'MouseWait'],
	'commands/networking/multiplayer': ['FindNetGames', 'NetGameApp', 'NetGameForwarded', 'NetGameHost', 'NetGameIP', 'NetGameLAN', 'NetGameLog', 'NetGameName', 'NetGamePlayers', 'NetGamePort', 'NetGameReport', 'NetGameServer', 'NetGameServerStatus', 'NetGameStun', 'NetGameUPnP'],
	'language/control': ['If', 'Then', 'Else', 'ElseIf', 'EndIf', 'Select', 'Case', 'Default', 'For', 'To', 'Step', 'Next', 'While', 'Wend', 'Repeat', 'Until', 'Forever', 'Exit', 'Goto', 'Gosub', 'Return'],
	'language/declarations': ['Const', 'Dim', 'Global', 'Local', 'Function', 'Include', 'Data', 'Read', 'Restore'],
	'language/types': ['Type', 'Field', 'New', 'Delete', 'Each', 'First', 'Last', 'Before', 'After', 'Insert', 'Null', 'Object', 'Handle'],
	'language/operators': ['And', 'Or', 'Not', 'Xor', 'Mod', 'Shl', 'Shr', 'Sar', 'Abs', 'Sgn'],
	'language/values': ['True', 'False', 'Pi', 'Int', 'Float', 'Str']
};
const MANUAL_BY_NAME = new Map(Object.entries(MANUAL).flatMap(([cat, names]) => names.map((n) => [n.toLowerCase(), cat])));

function parseArgs(argv) {
	const opts = { out: path.join(IDE, 'help', 'WORKLIST.md') };
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (a === '--compiler') opts.compiler = argv[++i];
		else if (a === '--original') opts.original = argv[++i];
		else if (a === '--out') opts.out = path.resolve(argv[++i]);
		else throw new Error(`unknown argument: ${a}`);
	}
	if (!opts.compiler) throw new Error('--compiler is required');
	return opts;
}

function plusK(compiler, blitzpath) {
	const env = { ...process.env };
	if (blitzpath) env.BLITZPATH = blitzpath;
	return execFileSync(compiler, ['+k'], { env, encoding: 'latin1', cwd: path.dirname(compiler) });
}

/** Original-blitzcc: Grenze zwischen Schlüsselwörtern und Befehlen wie compare_commands.py */
function parseOriginal(stdout) {
	const sym = parseSymbols(stdout);
	const map = new Map();
	for (const c of sym.commands) map.set(c.name.toLowerCase(), c);
	return { commands: map, keywords: new Set(sym.keywords.map((k) => k.toLowerCase())) };
}

/** Name -> Kategorie der Originalhilfe ("2d:Maths") */
function originalCategories(helpDir) {
	const out = new Map();
	for (const dim of ['2d', '3d']) {
		const main = fs.readFileSync(path.join(helpDir, `command_list_${dim}_cat.htm`), 'latin1');
		const names = new Map();
		for (const m of main.matchAll(new RegExp(`href=command_list_${dim}_cat_(\\d+)\\.htm>([^<]+)`, 'g'))) names.set(m[1], m[2].trim());
		for (const [n, name] of names) {
			const file = path.join(helpDir, `command_list_${dim}_cat_${n}.htm`);
			if (!fs.existsSync(file)) continue;
			const html = fs.readFileSync(file, 'latin1');
			for (const m of html.matchAll(/href=([23]d)_commands\/([^.]+)\.htm/g)) {
				const key = m[2].toLowerCase();
				if (!out.has(key)) out.set(key, `${dim}:${name}`);
			}
		}
	}
	return out;
}

/** Anzahl der Parameter einer +k-Signatur: [min, max] */
function arity(sig) {
	const s = String(sig || '').trim();
	if (!s) return [0, 0];
	const required = s.replace(/\[.*$/, '').split(',').filter((p) => p.trim()).length;
	const optional = (s.match(/\[/g) || []).length;
	return [required, required + optional];
}

/** Datei der Runtime, die bb_<Name> umsetzt */
function implementations() {
	const dir = path.join(REPO, 'src', 'compiler');
	const out = new Map();
	for (const f of fs.readdirSync(dir).filter((n) => /^bb_.*\.(h|cpp)$/.test(n)).sort()) {
		const text = fs.readFileSync(path.join(dir, f), 'utf8');
		for (const m of text.matchAll(/\bbb_([A-Za-z0-9_]+)\s*\(/g)) {
			const key = m[1].toLowerCase();
			// bb_api.h deklariert nur (S3); die Umsetzung steht anderswo
			if (!out.has(key) || out.get(key) === 'bb_api.h') out.set(key, f);
		}
	}
	return out;
}

/** Symbol (klein) -> Datei des englischen Artikels */
function articles() {
	const out = new Map();
	const walk = (dir) => {
		let entries = [];
		try {
			entries = fs.readdirSync(dir, { withFileTypes: true });
		} catch {
			return;
		}
		for (const e of entries) {
			const p = path.join(dir, e.name);
			if (e.isDirectory()) walk(p);
			else if (e.name.endsWith('.md')) {
				const a = readArticle(fs.readFileSync(p, 'utf8'), { file: p, lang: 'en' });
				if (a.data.symbol) out.set(a.data.symbol.toLowerCase(), { file: path.relative(REPO, p).split(path.sep).join('/'), compat: a.data.compat, category: a.data.category });
			}
		}
	};
	walk(path.join(IDE, 'help', 'en'));
	return out;
}

function main() {
	let opts;
	try {
		opts = parseArgs(process.argv.slice(2));
	} catch (err) {
		console.error(err.message);
		console.error('usage: inventory.js --compiler <blitzcc> [--original <Blitz3D folder>] [--out <file>]');
		process.exit(2);
	}
	const ours = parseSymbols(plusK(opts.compiler));
	let orig = null;
	let cats = new Map();
	if (opts.original) {
		orig = parseOriginal(plusK(path.join(opts.original, 'bin', 'blitzcc.exe'), opts.original));
		cats = originalCategories(path.join(opts.original, 'help', 'commands'));
	}
	const impl = implementations();
	const docs = articles();

	const rows = [];
	for (const k of ours.keywords) {
		const key = k.toLowerCase();
		const doc = docs.get(key);
		rows.push({
			kind: 'keyword',
			name: k,
			sig: '',
			orig: orig ? (orig.keywords.has(key) ? 'keyword' : '-') : '?',
			category: doc?.category || MANUAL_BY_NAME.get(key) || '?',
			compat: doc?.compat || (orig ? (orig.keywords.has(key) ? 'original' : 'new') : '?'),
			impl: '',
			doc: doc?.file || ''
		});
	}
	for (const c of ours.commands) {
		if (c.plugin) continue;
		const key = c.name.toLowerCase();
		const o = orig?.commands.get(key);
		let compat = '?';
		if (orig) {
			if (!o) compat = 'new';
			else if (arity(c.signature)[1] > arity(o.signature)[1]) compat = 'extended';
			else compat = 'original';
		}
		const doc = docs.get(key);
		const oc = cats.get(key);
		rows.push({
			kind: 'command',
			name: c.name,
			sig: c.signature,
			orig: orig ? (o ? o.signature || '()' : '-') : '?',
			category: doc?.category || MANUAL_BY_NAME.get(key) || (oc ? CATEGORY[oc] || `?${oc}` : '?'),
			compat: doc?.compat || compat,
			impl: impl.get(key) || '',
			doc: doc?.file || ''
		});
	}
	rows.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

	const esc = (s) => String(s).replace(/\|/g, '\\|');
	const count = (pred) => rows.filter(pred).length;
	const lines = [
		'# H4 worklist: core reference',
		'',
		'Generated by `ide/scripts/help/inventory.js`; edit the articles, not this file.',
		'`compat` and `category` are suggestions from a comparison with Blitz3D (`+k`, help categories);',
		'`changed` needs reading the runtime. A row is done when its article exists and was checked.',
		'',
		`Symbols: ${rows.length} (${count((r) => r.kind === 'command')} commands, ${count((r) => r.kind === 'keyword')} keywords).`,
		`Articles: ${count((r) => r.doc)}. Suggested compat: ${['original', 'extended', 'new', '?'].map((c) => `${c} ${count((r) => r.compat === c)}`).join(', ')}.`,
		''
	];
	let cat = null;
	for (const r of rows) {
		if (r.category !== cat) {
			cat = r.category;
			lines.push('', `## ${cat}`, '', '| Symbol | BLTZNXT | Blitz3D | compat | Runtime | Article |', '|---|---|---|---|---|---|');
		}
		lines.push(`| ${r.name} | ${esc(r.sig ? '`' + r.sig + '`' : '')} | ${esc(r.orig === '-' || r.orig === '?' || r.orig === 'keyword' ? r.orig : '`' + r.orig + '`')} | ${r.compat} | ${r.impl} | ${r.doc ? 'yes' : ''} |`);
	}
	fs.writeFileSync(opts.out, lines.join('\n') + '\n');
	console.log(`inventory: ${rows.length} symbols -> ${path.relative(process.cwd(), opts.out)}`);
}

if (require.main === module) main();

module.exports = { arity, CATEGORY };
