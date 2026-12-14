#!/usr/bin/env node
// Prüft die Beispiele der Hilfe mit dem Compiler (HELP_PLAN.md, H4/H9).
//
//   node ide/scripts/help/check-examples.js --compiler <blitzcc> [--run] [--help-dir <dir>] [--only <text>]
//
// Jeder `blitz`-Block im Abschnitt `## Example` eines Artikels ist ein
// vollständiges Programm (SCHEMA.md); dazu kommen die Dateien unter
// help/examples/. Alle werden mit `blitzcc -c` übersetzt: Syntax, Befehle,
// Parameterzahl und Typen. Ausschnitte gehören in andere Abschnitte.
// Außerdem muss der Block `## Syntax` eines Befehls dessen Namen nennen.
//
// --run übersetzt Textprogramme ganz, startet sie und zeigt ihre Ausgabe,
// damit der Autor sie mit dem Artikel vergleicht. Programme mit Fenster,
// Eingabe oder Netz werden nur übersetzt.
//
// Exit 1, wenn ein Beispiel nicht übersetzt.

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');

const IDE = path.resolve(__dirname, '..', '..');
const REPO = path.resolve(IDE, '..');

function walk(dir, ext) {
	let out = [];
	let entries = [];
	try {
		entries = fs.readdirSync(dir, { withFileTypes: true });
	} catch {
		return out;
	}
	for (const e of entries) {
		const p = path.join(dir, e.name);
		if (e.isDirectory()) out = out.concat(walk(p, ext));
		else if (e.name.toLowerCase().endsWith(ext)) out.push(p);
	}
	return out.sort();
}

/** Codeblöcke mit Abschnitt und Zeile: [{ section, lang, line, code }] */
function blocks(text) {
	const out = [];
	const lines = text.split(/\r?\n/);
	let section = '';
	let open = null;
	let inFront = lines[0] === '---';
	for (let i = inFront ? 1 : 0; i < lines.length; i++) {
		const l = lines[i];
		if (inFront) {
			if (l === '---') inFront = false;
			continue;
		}
		if (open) {
			if (/^```\s*$/.test(l)) {
				out.push(open);
				open = null;
			} else open.code.push(l);
			continue;
		}
		const fence = /^```(\w*)/.exec(l);
		if (fence) {
			open = { section, lang: fence[1], line: i + 1, code: [] };
			continue;
		}
		const h = /^##\s+(.*)$/.exec(l);
		if (h) section = h[1].trim();
	}
	return out.map((b) => ({ ...b, code: b.code.join('\n') + '\n' }));
}

function front(text) {
	const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text);
	const out = {};
	if (m) for (const l of m[1].split(/\r?\n/)) {
		const kv = /^(\w+):\s*(.*)$/.exec(l);
		if (kv) out[kv[1]] = kv[2].trim();
	}
	return out;
}

// Programme, die --run nicht startet: Fenster, Warten auf Eingabe, Netz
const INTERACTIVE = /\b(Graphics3?D?|WaitKey|WaitMouse|Input|KeyHit|KeyDown|MouseHit|Notify|Confirm|Proceed|ExecFile|StartNetGame|HostNetGame|JoinNetGame|CreateTCPServer|OpenTCPStream|CreateUDPStream)\b/i;

/**
 * Übersetzt ein Beispiel (`-c`); mit run übersetzt es ganz und startet
 * Textprogramme. Ergebnis: { error, output }.
 */
function check(compiler, code, tmp, name, run) {
	const dir = fs.mkdtempSync(path.join(tmp, 'ex-'));
	const base = name.replace(/[^a-z0-9_.-]/gi, '_');
	const file = path.join(dir, base + '.bb');
	fs.writeFileSync(file, code);
	const opts = { cwd: dir, encoding: 'latin1', stdio: ['ignore', 'pipe', 'pipe'] };
	try {
		if (!run || INTERACTIVE.test(code)) {
			execFileSync(compiler, ['-c', '-q', file], opts);
			return { error: null, output: run ? '(not run: window or input)' : null };
		}
		execFileSync(compiler, ['-q', '-o', path.join(dir, base), file], opts);
		const exe = path.join(dir, base + (process.platform === 'win32' ? '.exe' : ''));
		try {
			return { error: null, output: execFileSync(exe, [], { ...opts, timeout: 10000 }) };
		} catch (err) {
			return { error: `run: ${(err.stdout || '') + (err.stderr || '') || err.message}`.trim(), output: null };
		}
	} catch (err) {
		return { error: ((err.stdout || '') + (err.stderr || '')).trim() || err.message, output: null };
	} finally {
		fs.rmSync(dir, { recursive: true, force: true });
	}
}

function main() {
	const args = process.argv.slice(2);
	let compiler = null;
	let helpDir = path.join(IDE, 'help');
	let only = null;
	let run = false;
	for (let i = 0; i < args.length; i++) {
		if (args[i] === '--compiler') compiler = args[++i];
		else if (args[i] === '--help-dir') helpDir = path.resolve(args[++i]);
		else if (args[i] === '--only') only = args[++i].toLowerCase();
		else if (args[i] === '--run') run = true;
		else {
			console.error(`unknown argument: ${args[i]}`);
			process.exit(2);
		}
	}
	if (!compiler) {
		console.error('usage: check-examples.js --compiler <blitzcc> [--help-dir <dir>] [--only <text>]');
		process.exit(2);
	}
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-help-'));
	const failures = [];
	let checked = 0;
	const rel = (p) => path.relative(REPO, p).split(path.sep).join('/');
	const skipped = [];
	try {
		for (const file of walk(helpDir, '.md')) {
			if (path.dirname(file) === helpDir) continue; // SCHEMA.md, WORKLIST.md
			if (only && !rel(file).toLowerCase().includes(only)) continue;
			const text = fs.readFileSync(file, 'utf8');
			const fm = front(text);
			for (const b of blocks(text)) {
				if (b.section === 'Syntax' && fm.symbol && !b.code.toLowerCase().includes(fm.symbol.toLowerCase())) {
					failures.push(`${rel(file)}:${b.line}: Syntax does not name ${fm.symbol}`);
				}
				if (b.section !== 'Example' || b.lang !== 'blitz') continue;
				checked++;
				const r = check(compiler, b.code, tmp, `${fm.id || 'example'}-${b.line}`, run);
				// Ein Plugin-Beispiel braucht das eingerichtete Plugin (Steam: das SDK des Nutzers)
				if (r.error && fm.plugin && /unknown function or command/.test(r.error)) {
					skipped.push(`${rel(file)}:${b.line}: plugin ${fm.plugin} not set up`);
					continue;
				}
				if (r.error) failures.push(`${rel(file)}:${b.line}: ${r.error.split('\n').slice(0, 3).join(' / ')}`);
				else if (run) console.log(`--- ${rel(file)}:${b.line}\n${String(r.output).replace(/\r/g, '').trimEnd()}`);
			}
		}
		for (const file of walk(path.join(helpDir, 'examples'), '.bb')) {
			if (only && !rel(file).toLowerCase().includes(only)) continue;
			checked++;
			const r = check(compiler, fs.readFileSync(file, 'utf8'), tmp, path.basename(file, '.bb'), run);
			if (r.error) failures.push(`${rel(file)}: ${r.error.split('\n').slice(0, 3).join(' / ')}`);
			else if (run) console.log(`--- ${rel(file)}\n${String(r.output).replace(/\r/g, '').trimEnd()}`);
		}
	} finally {
		fs.rmSync(tmp, { recursive: true, force: true });
	}
	for (const s of skipped) console.warn(`skipped: ${s}`);
	for (const f of failures) console.error(f);
	console.log(`examples: ${checked} checked, ${failures.length} failed, ${skipped.length} skipped`);
	process.exit(failures.length ? 1 : 0);
}

if (require.main === module) main();

module.exports = { blocks };
