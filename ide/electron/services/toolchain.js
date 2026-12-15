// Dienst "toolchain" im Main-Prozess: der Compiler als Prozess.
//
// Das ist die einzige Stelle der IDE, die blitzcc kennt — und sie kennt ihn
// ausschließlich als Prozess: Argumente rein, stdout/stderr und Exit-Code
// raus. Kein Include, kein Linken, kein Lesen von src/compiler/.
// Siehe README.md, Abschnitt "Repository Layout".
//
// Der Dienst hat keinen eigenen Zustand außer einem Cache: den Pfad des
// Compilers bekommt er bei jedem Aufruf mit (`compilerPath`), denn die
// Einstellung gehört der IDE (Einstellungen der Erweiterung "toolchain"),
// nicht diesem Dienst.

'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const { parseDiagnostics, isSourceDiagnostic, statusFromExitCode } = require('../diagnostics');

const EXE = process.platform === 'win32' ? 'blitzcc.exe' : 'blitzcc';

// ---------------------------------------------------------------------------
// Compiler finden
// ---------------------------------------------------------------------------
//
// Reihenfolge: eingestellter Pfad -> mitgelieferter Compiler (bin\ neben ide\) -> BLITZPATH -> PATH -> Entwickler-Fallback.
//
// Der Fallback auf ../bin/ ist reine Bequemlichkeit für das Monorepo und darf
// nie Voraussetzung sein: die IDE muss gegen eine beliebig installierte
// BlitzNext-Version laufen und auch ganz ohne Compiler starten.

function isExecutable(p) {
	try {
		return fs.statSync(p).isFile();
	} catch {
		return false;
	}
}

function fromPathEnv() {
	const dirs = String(process.env.PATH || '').split(path.delimiter);
	for (const dir of dirs) {
		if (!dir) continue;
		const candidate = path.join(dir, EXE);
		if (isExecutable(candidate)) return candidate;
	}
	return null;
}

function devFallback() {
	// __dirname ist ide/electron/services/ — drei Ebenen höher liegt im Monorepo das
	// bin/ des Compilers. Bewusst nicht app.getAppPath(): das zeigt je nach
	// Startart woanders hin. Im gepackten Build liegt __dirname in der asar,
	// der Kandidat existiert dann nicht und der Fallback greift korrekt nicht.
	const candidate = path.resolve(__dirname, '..', '..', '..', 'bin', EXE);
	return isExecutable(candidate) ? candidate : null;
}

// Im Paket (ZIP) liegt die IDE unter `ide\` und der Compiler daneben unter
// `bin\`: <Paket>\ide\BLTZNXT IDE.exe, <Paket>\bin\blitzcc.exe. Das gemeinsam
// ausgelieferte Werkzeug gewinnt vor BLITZPATH — wer Blitz3D installiert hat,
// hat BLITZPATH oft auf den *originalen* blitzcc gesetzt.
function bundledCompiler() {
	const candidate = path.resolve(path.dirname(process.execPath), '..', 'bin', EXE);
	return isExecutable(candidate) ? candidate : null;
}

function resolveCompiler(configured) {
	if (configured) {
		return {
			path: configured,
			source: 'setting',
			available: isExecutable(configured)
		};
	}

	const bundled = bundledCompiler();
	if (bundled) return { path: bundled, source: 'bundled', available: true };

	const bp = process.env.BLITZPATH;
	if (bp) {
		for (const candidate of [path.join(bp, 'bin', EXE), path.join(bp, EXE)]) {
			if (isExecutable(candidate)) {
				return { path: candidate, source: 'BLITZPATH', available: true };
			}
		}
	}

	const onPath = fromPathEnv();
	if (onPath) return { path: onPath, source: 'PATH', available: true };

	const dev = devFallback();
	if (dev) return { path: dev, source: 'dev-fallback', available: true };

	return { path: null, source: 'none', available: false };
}

// ---------------------------------------------------------------------------
// Prozessaufruf
// ---------------------------------------------------------------------------

/**
 * Startet blitzcc und sammelt die komplette Ausgabe ein.
 * Lehnt nie ab — ein fehlgeschlagener Start kommt als Ergebnis zurück,
 * damit der Renderer nur einen Fehlerpfad behandeln muss.
 */
function runCompiler(exe, args, cwd) {
	return new Promise((resolve) => {
		let child;
		try {
			child = spawn(exe, args, { cwd, windowsHide: true });
		} catch (err) {
			resolve({ exitCode: -1, stdout: '', stderr: String(err.message), spawnError: true });
			return;
		}

		let stdout = '';
		let stderr = '';
		child.stdout.on('data', (d) => { stdout += d.toString(); });
		child.stderr.on('data', (d) => { stderr += d.toString(); });

		child.on('error', (err) => {
			resolve({ exitCode: -1, stdout, stderr: stderr + String(err.message), spawnError: true });
		});
		child.on('close', (code) => {
			resolve({ exitCode: code === null ? -1 : code, stdout, stderr, spawnError: false });
		});
	});
}

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------

async function getInfo({ compilerPath } = {}) {
	const found = resolveCompiler(compilerPath);
	if (!found.available) {
		return { ...found, version: null };
	}

	// -v gibt "BlitzNext vX.Y.Z" aus.
	const res = await runCompiler(found.path, ['-v'], path.dirname(found.path));
	const m = /v?(\d+\.\d+\.\d+)/.exec(res.stdout);
	// Welche Schalter kennt dieser Compiler? Die Hilfe (-h) listet sie
	// eingerückt auf. Die IDE fragt so Fähigkeiten ab, statt eine Version
	// anzunehmen (PLAN.md, Toolchain-Adapter); ein Original-blitzcc nennt keine.
	const help = await runCompiler(found.path, ['-h'], path.dirname(found.path));
	const switches = [...new Set([...String(help.stdout).matchAll(/^\s{2,}([-+][A-Za-z][\w-]*)/gm)].map((x) => x[1]))];
	return { ...found, version: m ? m[1] : null, switches };
}

// Die Kommandoliste wird bewusst zur Laufzeit beim Compiler erfragt und nicht
// in der IDE eingefroren — sonst veraltet die Autovervollständigung still,
// sobald der Compiler neue Befehle bekommt.
let commandCache = null; // { key, symbols, version }

/**
 * Parameter aus einer Signatur im Blitz3D-Format: "x#,y#[,z#]" oder
 * "[segs][,parent]". Optionale kommen in eckigen Klammern zurück, wie sie
 * die Vervollständigung einsetzt: ["x#", "y#", "[z#]"].
 */
function blitzParams(sig) {
	const out = [];
	let cur = '';
	let opt = false;
	let depth = 0;
	const push = () => {
		const t = cur.trim();
		if (t) out.push(opt ? `[${t}]` : t);
		cur = '';
	};
	for (const ch of sig) {
		if (ch === '[') {
			push();
			depth++;
			opt = true;
		} else if (ch === ']') {
			depth--;
		} else if (ch === ',') {
			push();
			opt = depth > 0;
		} else {
			cur += ch;
		}
	}
	push();
	return out;
}

/**
 * Zerlegt die Ausgabe von `blitzcc +k`.
 *
 * +k liefert das Format des Original-blitzcc: Schlüsselwörter der Sprache
 * nackt ("If"), Funktionen "EntityX# ( h[,glob] )", Befehle
 * "PositionEntity h,x#,y#,z#[,glob]" oder "Cls " ohne Parameter. Die
 * Schreibweise der Schlüsselwörter ist die, in die die IDE getippte Wörter
 * korrigiert (Original: Editor::addKeyword).
 *
 * @param {string} stdout
 * @returns {{ commands: Array<{name: string, signature: string, params: string[], call: boolean, ret: string}>, keywords: string[] }}
 */
function parseSymbols(stdout) {
	const commands = [];
	const keywords = [];
	for (const raw of String(stdout).split(/\r?\n/)) {
		const line = raw.replace(/\s+$/, '');
		const fn = /^([A-Za-z_][A-Za-z0-9_]*)[#$%]?\s*\(\s*(.*?)\s*\)$/.exec(line);
		const cmd = fn ? null : /^([A-Za-z_][A-Za-z0-9_]*)(?: (.*))?$/.exec(raw);
		const m = fn || cmd;
		if (!m) continue;
		// ohne Leerzeichen dahinter ist es ein Schlüsselwort, kein Befehl
		if (!fn && !/ /.test(raw)) {
			keywords.push(m[1]);
			continue;
		}
		const sig = (m[2] || '').trim();
		// call: liefert einen Wert und wird mit Klammern aufgerufen ("LoadImage ( file$ )"),
		// sonst ein Befehl als Anweisung ("Text x,y,s$"); ret: Typkennzeichen des Werts
		const ret = fn ? (/^[A-Za-z_][A-Za-z0-9_]*([#$%])/.exec(line) || [])[1] || '' : '';
		commands.push({ name: m[1], signature: sig, params: blitzParams(sig), call: Boolean(fn), ret });
	}
	return { commands, keywords };
}

/**
 * Stand der Plugins von BLTZNXT (PLUGINS.md): `+k` nennt auch deren Befehle.
 * Der Compiler sucht sie in `plugins/` neben sich oder eine Ebene darüber;
 * ein neues, entferntes oder neu gebautes Plugin ändert diesen Stempel und
 * damit den Cache-Schlüssel.
 * @param {string} compilerDir
 */
function pluginStamp(compilerDir, dirs = [path.join(compilerDir, 'plugins'), path.join(compilerDir, '..', 'plugins')]) {
	const parts = [];
	for (const dir of dirs) {
		let entries;
		try {
			entries = fs.readdirSync(dir, { withFileTypes: true });
		} catch {
			continue;
		}
		for (const e of entries) {
			if (!e.isDirectory()) continue;
			// Der Compiler liest die Beschreibungsdatei (PL8); sie zählt mit
			for (const ext of ['.bltzplug', '.dll', '.so', '.dylib']) {
				try {
					parts.push(e.name + ext + '@' + fs.statSync(path.join(dir, e.name, e.name + ext)).mtimeMs);
				} catch {
					/* keine Bibliothek für diese Endung */
				}
			}
		}
		break; // wie der Compiler: der erste vorhandene Ordner gilt
	}
	return parts.sort().join(',');
}

/**
 * Plugin-Teil je Quellordner (PLUGINS.md, PL7): Schlüssel -> Kontext. Einige
 * Einträge, damit der Wechsel zwischen zwei Projekten den Compiler nicht jedes
 * Mal neu fragt; der älteste fällt heraus.
 */
const PLUGIN_CACHE_SIZE = 8;
const pluginCache = new Map();

/** Die Felder eines Plugins aus `-plugin-list`, die Oberfläche und Hilfe brauchen. */
function pluginSummary(data) {
	return (Array.isArray(data && data.plugins) ? data.plugins : []).map((p) => ({
		name: String(p.name || ''),
		version: String(p.version || ''),
		dir: String(p.dir || ''),
		local: p.local === true,
		trusted: typeof p.trusted === 'boolean' ? p.trusted : null,
		fingerprint: String(p.fingerprint || '')
	}));
}

function parseJson(text) {
	try {
		return JSON.parse(String(text));
	} catch {
		return null;
	}
}

/**
 * Alles, was der Compiler über die Befehle eines Programms weiß, in einem
 * Aufruf (HELP_PLAN.md, H0): Vervollständigung, Hilfe und Plugin-Zustand
 * lesen daraus.
 *
 * `+k` nennt die eingebauten Befehle und die Plugins von BLTZNXT. Ein
 * Programm sieht dazu die Plugins in `plugins/` neben seiner Quelldatei; die
 * liefert `-plugin-list <source>`. Mit `source` (die Datei, die gebaut wird)
 * kommen sie hinzu; ohne nur die von BLTZNXT.
 *
 * status: 'ok'             alles gelesen
 *         'no-plugin-list' älterer Compiler: nur `+k`, keine Kurzhilfe und Plugins
 *         'no-compiler'    kein blitzcc gefunden oder `+k` schlug fehl
 *
 * @param {{ compilerPath?: string, source?: string }} opts
 * @returns {Promise<{
 *   status: string,
 *   origin: { compiler: string|null, version: string|null, source: string },
 *   commands: Array<object>, keywords: string[], constants: Array<object>,
 *   plugins: Array<{ name: string, version: string, dir: string, local: boolean, trusted: boolean|null, fingerprint: string }>,
 *   conflicts: Array<{ name: string, plugin: string, text: string }>
 * }>}
 */
async function listContext({ compilerPath, source } = {}) {
	const found = resolveCompiler(compilerPath);
	const empty = (status, origin) => ({ status, origin, commands: [], keywords: [], constants: [], plugins: [], conflicts: [] });
	if (!found.available) return empty('no-compiler', { compiler: null, version: null, source: source || '' });

	let key = found.path;
	try {
		key += ':' + fs.statSync(found.path).mtimeMs;
	} catch {
		/* ohne mtime cachen wir nur über den Pfad */
	}
	key += ':' + pluginStamp(path.dirname(found.path));
	if (!commandCache || commandCache.key !== key) {
		const res = await runCompiler(found.path, ['+k'], path.dirname(found.path));
		if (res.exitCode !== 0) return empty('no-compiler', { compiler: found.path, version: null, source: source || '' });
		const v = await runCompiler(found.path, ['-v'], path.dirname(found.path));
		const m = /v?(\d+\.\d+\.\d+)/.exec(v.stdout);
		commandCache = { key, symbols: parseSymbols(res.stdout), version: m ? m[1] : null };
		pluginCache.clear();
	}
	const origin = { compiler: found.path, version: commandCache.version, source: source || '' };

	const srcDir = source ? path.dirname(source) : '';
	const pkey = key + '|' + srcDir + ':' + (srcDir ? pluginStamp(srcDir, [path.join(srcDir, 'plugins')]) : '');
	const hit = pluginCache.get(pkey);
	if (hit) {
		pluginCache.delete(pkey); // zuletzt benutzt: ans Ende
		pluginCache.set(pkey, hit);
		return { ...hit, origin };
	}

	// Kurzhilfe, Konstanten und Zustand der Plugins (PLUGINS.md, PL6, PL9). Ein
	// älterer Compiler kennt -plugin-list nicht; dann bleibt es bei +k.
	const symbols = structuredClone(commandCache.symbols);
	const res = await runCompiler(found.path, source ? ['-plugin-list', source] : ['-plugin-list'], path.dirname(found.path));
	const data = res.exitCode === 0 ? parseJson(res.stdout) : null;
	if (data) mergePlugins(symbols, data);
	const context = {
		status: data ? 'ok' : 'no-plugin-list',
		origin,
		commands: symbols.commands,
		keywords: symbols.keywords,
		constants: symbols.constants || [],
		plugins: pluginSummary(data),
		conflicts: symbols.conflicts || []
	};
	pluginCache.set(pkey, context);
	while (pluginCache.size > PLUGIN_CACHE_SIZE) pluginCache.delete(pluginCache.keys().next().value);
	return context;
}

/**
 * Befehle, Schlüsselwörter und Plugin-Konstanten für die Vervollständigung
 * (der Teil von listContext, den es vor der Hilfe schon gab).
 *
 * @param {{ compilerPath?: string, source?: string }} opts
 * @returns {Promise<{ commands: Array<object>, keywords: string[], constants?: Array<object> }>}
 */
async function listSymbols(opts = {}) {
	const { commands, keywords, constants } = await listContext(opts);
	return { commands, keywords, constants };
}

/** "a%,b#?,c$?" (Parameter einer Plugin-Liste) -> "a,[b#][,c$]" wie `+k` */
function pluginSignature(params) {
	let out = '';
	let first = true;
	for (let tok of String(params || '').split(',')) {
		if (!tok) continue;
		const optional = tok.endsWith('?');
		if (optional) tok = tok.slice(0, -1);
		if (tok.endsWith('%')) tok = tok.slice(0, -1);
		const sep = first ? '' : ',';
		out += optional ? `[${sep}${tok}]` : sep + tok;
		first = false;
	}
	return out;
}

/**
 * Ergänzt die Symbole aus `+k` um das, was `blitzcc -plugin-list` über die
 * Plugins sagt: je Befehl die Kurzhilfe und das Plugin, dazu die Konstanten.
 * Befehle, die `+k` nicht kennt (Plugins neben der Quelldatei), kommen dazu;
 * einer mit Zusammenstoß nicht, wie bei `+k` — er landet in `conflicts`, damit
 * die Hilfe ihn erklären kann. Ein gleichnamiger Befehl aus `+k` (eingebaut
 * oder aus einem anderen Plugin) bleibt dabei unverändert.
 * @param {{ commands: Array<object>, keywords: string[], constants?: Array<object>, conflicts?: Array<object> }} symbols
 * @param {string|object} stdout  JSON von -plugin-list, als Text oder schon gelesen
 */
function mergePlugins(symbols, stdout) {
	let data = stdout;
	if (typeof stdout !== 'object' || stdout === null) {
		try {
			data = JSON.parse(String(stdout));
		} catch {
			return symbols;
		}
	}
	const byName = new Map(symbols.commands.map((c) => [c.name.toLowerCase(), c]));
	const constants = [];
	const conflicts = [];
	for (const p of Array.isArray(data.plugins) ? data.plugins : []) {
		for (const c of p.commands || []) {
			if (c.conflict) {
				// Zusammenstoß: auch +k nennt ihn nicht
				conflicts.push({ name: String(c.name), plugin: String(p.name), text: String(c.conflict) });
				continue;
			}
			let cmd = byName.get(String(c.name).toLowerCase());
			if (!cmd) {
				const signature = pluginSignature(c.params);
				const ret = c.ret === '#' || c.ret === '$' ? c.ret : '';
				cmd = { name: c.name, signature, params: blitzParams(signature), call: Boolean(c.ret), ret };
				symbols.commands.push(cmd);
				byName.set(c.name.toLowerCase(), cmd);
			}
			cmd.plugin = p.name;
			if (c.help) cmd.help = c.help;
		}
		for (const k of p.constants || []) constants.push({ name: k.name, type: k.type, value: k.value, plugin: p.name });
	}
	symbols.constants = constants;
	symbols.conflicts = conflicts;
	return symbols;
}

async function listCommands(opts = {}) {
	return (await listSymbols(opts)).commands;
}

/**
 * Kompiliert eine .bb-Datei.
 *
 * @param {string} file  absoluter Pfad zur Quelldatei
 * @param {object} opts  { debug, transpileOnly, outputName, compilerPath }
 */
async function compile(file, opts = {}) {
	const found = resolveCompiler(opts.compilerPath);
	if (!found.available) {
		return {
			status: 'no-compiler',
			exitCode: -1,
			diagnostics: [],
			toolchain: [],
			unparsed: [],
			stdout: '',
			stderr: 'blitzcc nicht gefunden. Pfad in den Einstellungen setzen oder BLITZPATH belegen.',
			outputPath: null
		};
	}

	const args = ['-q'];
	if (opts.debug) args.push('-d');
	if (opts.transpileOnly) args.push('-c');
	if (opts.outputName) args.push('-o', opts.outputName);
	args.push(file);

	// Im Verzeichnis der Quelldatei starten: blitzcc legt die .exe daneben ab
	// und löst relative Pfade (#Include, Assets) von dort auf.
	const cwd = path.dirname(file);
	const res = await runCompiler(found.path, args, cwd);
	const parsed = parseDiagnostics(res.stderr);

	// Quelldiagnosen (.bb) dürfen als Editor-Marker gesetzt werden, Toolchain-
	// Diagnosen (.cpp aus g++) nicht — deren Zeilennummern gehören zur
	// generierten Datei. Beide getrennt zurückgeben, damit die Oberfläche sie
	// nicht verwechseln kann.
	const diagnostics = parsed.diagnostics.filter(isSourceDiagnostic);
	const toolchain = parsed.diagnostics.filter((d) => !isSourceDiagnostic(d));
	const unparsed = parsed.unparsed;

	let outputPath = null;
	if (res.exitCode === 0 && !opts.transpileOnly) {
		const base = opts.outputName || path.basename(file, path.extname(file));
		outputPath = path.join(cwd, base + (process.platform === 'win32' ? '.exe' : ''));
	}

	return {
		status: res.spawnError ? 'failed' : statusFromExitCode(res.exitCode),
		exitCode: res.exitCode,
		diagnostics,
		toolchain,
		unparsed,
		stdout: res.stdout,
		stderr: res.stderr,
		outputPath
	};
}

/**
 * Die Plugins, die blitzcc für eine Quelldatei findet (`-plugin-list <source>`,
 * ohne `source` nur die von BLTZNXT),
 * mit `local` (kam mit dem Projekt) und `trusted` (PLUGINS.md, PL9).
 * Liest nur die Beschreibungsdateien, führt keinen Plugin-Code aus.
 *
 * @param {{ compilerPath?: string, source?: string }} opts
 * @returns {Promise<Array<{ name: string, version: string, dir: string, local: boolean, trusted: boolean|null, fingerprint: string }>>}
 */
async function listPlugins({ compilerPath, source } = {}) {
	const found = resolveCompiler(compilerPath);
	if (!found.available) return [];
	const res = await runCompiler(found.path, source ? ['-plugin-list', source] : ['-plugin-list'], path.dirname(found.path));
	// bewusst ohne Cache: die Freigabe (trusted) kann sich außerhalb der IDE ändern
	if (res.exitCode !== 0) return [];
	return pluginSummary(parseJson(res.stdout));
}

/**
 * Gibt ein Plugin des Projekts auf diesem Rechner frei (`blitzcc -trust-plugin`).
 * Die Oberfläche ruft das nur, nachdem der Nutzer im Dialog zugestimmt hat.
 *
 * @param {{ compilerPath?: string, dir: string }} opts
 * @returns {Promise<{ ok: boolean, output: string }>}
 */
async function trustPlugin({ compilerPath, dir } = {}) {
	const found = resolveCompiler(compilerPath);
	if (!found.available) return { ok: false, output: 'blitzcc not found' };
	if (typeof dir !== 'string' || !dir) return { ok: false, output: 'no plugin folder' };
	const res = await runCompiler(found.path, ['-trust-plugin', dir], path.dirname(found.path));
	pluginCache.clear(); // "trusted" hat sich geändert
	return { ok: res.exitCode === 0, output: (res.stdout + res.stderr).trim() };
}

// Die Methoden, die der Renderer über die Brücke aufrufen darf.
const api = { getInfo, listCommands, listSymbols, listContext, listPlugins, trustPlugin, compile };

module.exports = {
	api,
	// zusätzlich exportiert für Tests und für den Fall, dass die Anbindung
	// einmal ohne Electron laufen soll (z.B. Headless-Prüfung)
	getInfo,
	listCommands,
	listSymbols,
	listContext,
	parseSymbols,
	mergePlugins,
	listPlugins,
	trustPlugin,
	compile,
	resolveCompiler
};
