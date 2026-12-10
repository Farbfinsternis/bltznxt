// Dienst "gameFolder": der Spielordner (STEAM.md, ST5).
//
// Ein sauberer Ordner zum Weitergeben: das Programm mit seinen Bibliotheken,
// die Dateien aus der Medienliste des Projekts und die Lizenztexte. Gebaut
// wird in einen Ordner daneben; erst wenn alles da ist, tritt er an die Stelle
// des alten. Geht etwas schief, bleibt der alte, wie er war.
//
//   plan(request)            was hineinkommt und was am Ziel liegt; schreibt nichts
//   begin(request)           legt den Ordner zum Bauen an -> { token, dir }
//   finish(token, opts)      Medien und Lizenzen dazu, dann tauschen
//   abort(token)             den Ordner zum Bauen wieder wegräumen
//
// request: { target, root, files, exe } aus gameFolder() in src/core/project.js.
//
// Ersetzt wird nur ein Ordner, den dieser Dienst angelegt hat: neben ihm liegt
// `<Ordner>.bltzgame` mit der Liste seiner Dateien. Neben ihm und nicht darin,
// weil der Ordner so verschickt wird, wie er ist. Was seitdem dazukam
// (Spielstände eines Probelaufs), geht mit dem alten Ordner in den Papierkorb
// und nur, wenn der Nutzer zugestimmt hat.
//
// Muster: `gfx` (Datei oder Ordner mit allem darin), `sounds/*.ogg`, `**/*.png`
// in jeder Tiefe, `!gfx/raw` nimmt aus. Groß- und Kleinschreibung zählt nicht.

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const { resolveCompiler, listPlugins } = require('./toolchain');
const files = require('./files');

const MARKER = '.bltzgame';
const BUILD_RE = /\.bltzgame-(\d+)-[0-9a-f]+(-old)?$/; // Ordner zum Bauen: <Ziel>.bltzgame-<Prozess>-<Zufall>, beim Tauschen kurz der alte mit -old
const LICENSES = 'licenses';
const STEAMPIPE = 'steampipe'; // daneben: Skript und Ablage für den Upload zu Steam (STEAMPIPE_DIR in src/core/project.js)
const TIME_SLACK = 2000; // FAT zählt Zeiten in Schritten von 2 s

const isWindows = process.platform === 'win32';
const lower = (s) => s.toLowerCase();
const key = (p) => (isWindows ? lower(p) : p);

/** `code` nennt dem Renderer den Text; Electron reicht von einem Fehler nur die Meldung durch. */
const problem = (code, detail = '') => ({ ok: false, problem: code, detail });

// ---------------------------------------------------------------------------
// Muster
// ---------------------------------------------------------------------------

function segmentRe(segment) {
	const source = segment.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*+/g, '.*').replace(/\?/g, '.');
	return new RegExp(`^${source}$`, 'i');
}

/**
 * Ein Eintrag der Medienliste. `null`, wenn er aus dem Ordner hinausführt (das
 * meldet schon das Projekt; hier noch einmal, weil dieser Dienst kopiert).
 */
function parseEntry(text) {
	const raw = String(text).trim();
	const exclude = raw.startsWith('!');
	const body = raw.slice(exclude ? 1 : 0).trim().replace(/\\/g, '/');
	if (!body || body.startsWith('/') || /^[A-Za-z]:/.test(body)) return null;
	const segments = body.split('/').filter((s) => s && s !== '.');
	if (segments.includes('..')) return null;
	if (!segments.length) segments.push('**'); // "." ist alles
	return { text: raw, exclude, parts: segments.map((s) => (s === '**' ? '**' : segmentRe(s))) };
}

/** Passt das Muster auf `segs` oder auf einen Ordner darüber? */
function matches(parts, segs, i = 0, j = 0) {
	if (i === parts.length) return true;
	if (parts[i] === '**') {
		if (i === parts.length - 1) return j < segs.length;
		for (let k = j; k < segs.length; k++) if (matches(parts, segs, i + 1, k)) return true;
		return false;
	}
	return j < segs.length && parts[i].test(segs[j]) && matches(parts, segs, i + 1, j + 1);
}

/** Kann in diesem Ordner etwas liegen, das passt? Sonst wird er nicht durchsucht. */
function mayContain(parts, segs) {
	for (let i = 0; i < segs.length; i++) {
		if (i >= parts.length || parts[i] === '**') return true;
		if (!parts[i].test(segs[i])) return false;
	}
	return true;
}

// ---------------------------------------------------------------------------
// Was nie hineinkommt, auch wenn ein Muster passt
// ---------------------------------------------------------------------------

const NEVER_FILE = [/\.bb$/i, /\.bb_bak\d+$/i, /\.bltzprj$/i, /\.bltzgame$/i, /\.cpp$/i, /^steam_appid\.txt$/i, /^thumbs\.db$/i, /^desktop\.ini$/i, /^\.ds_store$/i, /^\.git(ignore|attributes|modules)$/i];
const NEVER_DIR = [/^\.git$/i, /^\.svn$/i, /^\.hg$/i];

const neverFile = (name) => NEVER_FILE.some((re) => re.test(name));

/** Ein Plugin des Projekts (`plugins/<name>/<name>.bltzplug`): blitzcc legt die benutzten selbst neben das Programm. */
const isPluginDir = (full, segs) => segs.length === 2 && lower(segs[0]) === 'plugins' && fs.existsSync(path.join(full, `${segs[1]}.bltzplug`));

/**
 * Die Dateien der Medienliste.
 * @param {string} root
 * @param {string[]} entries
 * @param {(full: string) => boolean} skip   Ordner, die nicht dazugehören (der Spielordner selbst)
 * @returns {Promise<{ files: Array<{ path: string, size: number }>, dirs: string[], unmatched: string[] }>}
 *   Pfade relativ, mit `/`; dirs: genannte Ordner, auch leere (ein Programm legt dort vielleicht Spielstände ab)
 */
async function collect(root, entries, skip = () => false) {
	const parsed = entries.map((text) => parseEntry(text));
	const bad = parsed.findIndex((p) => !p);
	if (bad >= 0) throw new Error(`gameFolder: "${entries[bad]}" liegt nicht im Ordner des Programms`);
	const include = parsed.filter((p) => !p.exclude);
	const exclude = parsed.filter((p) => p.exclude);
	const used = new Set();
	const found = [];
	const dirs = [];

	/** @returns {Promise<boolean>} `true`: darin liegt ein Spielordner; dann ist es kein Ordner des Programms */
	async function walk(dir, segs, above) {
		let output = false;
		// Eine Verknüpfung auf einen Ordner darüber liefe sonst im Kreis
		const real = await fs.promises.realpath(dir);
		if (above.includes(real)) return true;
		const list = await fs.promises.readdir(dir, { withFileTypes: true });
		list.sort((a, b) => (lower(a.name) < lower(b.name) ? -1 : 1));
		for (const e of list) {
			const full = path.join(dir, e.name);
			const here = [...segs, e.name];
			let stat;
			try {
				stat = await fs.promises.stat(full);
			} catch (err) {
				if (err.code === 'ENOENT') continue; // Verknüpfung ins Leere
				throw err;
			}
			if (stat.isDirectory()) {
				if (skip(full)) {
					output = true;
					continue;
				}
				if (NEVER_DIR.some((re) => re.test(e.name)) || isPluginDir(full, here)) continue;
				if (exclude.some((p) => matches(p.parts, here))) continue;
				const hits = include.filter((p) => matches(p.parts, here));
				for (const p of hits) used.add(p);
				const isOutput = include.some((p) => mayContain(p.parts, here)) && (await walk(full, here, [...above, real]));
				if (hits.length && !isOutput) dirs.push(here.join('/'));
			} else if (stat.isFile() && !neverFile(e.name)) {
				const hits = include.filter((p) => matches(p.parts, here));
				for (const p of hits) used.add(p);
				if (hits.length && !exclude.some((p) => matches(p.parts, here))) found.push({ path: here.join('/'), size: stat.size });
			}
		}
		return output;
	}
	if (include.length) await walk(root, [], []);
	return { files: found, dirs, unmatched: include.filter((p) => !used.has(p)).map((p) => p.text) };
}

/** Alle Dateien eines Ordners mit Größe und Zeit; Verknüpfungen zählen als Dateien. */
async function listTree(dir, prefix = '') {
	const out = [];
	for (const e of await fs.promises.readdir(dir, { withFileTypes: true })) {
		const rel = prefix + e.name;
		if (e.isDirectory()) out.push(...(await listTree(path.join(dir, e.name), `${rel}/`)));
		else {
			const st = await fs.promises.lstat(path.join(dir, e.name));
			out.push({ path: rel, size: st.size, time: Math.round(st.mtimeMs) });
		}
	}
	return out;
}

// ---------------------------------------------------------------------------
// Das Ziel
// ---------------------------------------------------------------------------

const inside = (dir, p) => {
	const rel = path.relative(dir, p);
	return !rel || (!rel.startsWith('..') && !path.isAbsolute(rel));
};

const lstatOrNull = (p) => fs.promises.lstat(p).catch((err) => {
	if (err.code === 'ENOENT') return null;
	throw err;
});

async function readMarker(target) {
	try {
		const data = JSON.parse(await fs.promises.readFile(target + MARKER, 'utf8'));
		return data && Array.isArray(data.files) ? data : null;
	} catch {
		return null;
	}
}

/**
 * Was liegt am Ziel?
 *   new       nichts (oder ein leerer Ordner)
 *   own       ein Ordner von hier; `extra` nennt, was seitdem dazukam oder sich änderte
 *   foreign   etwas anderes: wird nicht angerührt
 * @returns {Promise<{ state: 'new' | 'own' | 'foreign', extra: string[] }>}
 */
async function inspect(target) {
	const st = await lstatOrNull(target);
	if (!st) return { state: 'new', extra: [] };
	if (!st.isDirectory()) return { state: 'foreign', extra: [] }; // Datei oder Verknüpfung
	const now = await listTree(target);
	if (!now.length && !(await fs.promises.readdir(target)).length) return { state: 'new', extra: [] };
	const marker = await readMarker(target);
	if (!marker) return { state: 'foreign', extra: [] };
	const known = new Map(marker.files.map((f) => [key(String(f.path)), f]));
	const extra = now.filter((f) => {
		const old = known.get(key(f.path));
		return !old || old.size !== f.size || Math.abs(old.time - f.time) > TIME_SLACK;
	});
	return { state: 'own', extra: extra.map((f) => f.path) };
}

function check({ target, root, files: entries, exe } = {}) {
	for (const p of [target, root]) if (typeof p !== 'string' || !path.isAbsolute(p)) throw new Error('gameFolder: Ziel und Ordner des Programms müssen vollständige Pfade sein');
	if (typeof exe !== 'string' || !exe || path.basename(exe) !== exe) throw new Error('gameFolder: Name des Programms fehlt');
	const req = { target: path.resolve(target), root: path.resolve(root), entries: (Array.isArray(entries) ? entries : []).map(String), exe };
	// Der Ordner des Programms darf nie das sein, was ersetzt wird
	if (inside(req.target, req.root)) throw new Error('gameFolder: der Spielordner darf den Ordner des Programms nicht enthalten');
	return req;
}

/** Spielordner (auch die anderer Systeme) und Ordner zum Bauen sind keine Medien. */
const isGameFolder = (full) => BUILD_RE.test(full) || fs.existsSync(full + MARKER);

const collectFor = (req) => {
	const steampipe = key(path.join(path.dirname(req.target), STEAMPIPE));
	return collect(req.root, req.entries, (full) => key(full) === key(req.target) || key(full) === steampipe || isGameFolder(full));
};

/**
 * Die Vorschau.
 * @returns {Promise<{ target: string, state: string, extra: string[], files: Array<{ path: string, size: number }>, bytes: number, unmatched: string[] }>}
 */
async function plan(request) {
	const req = check(request);
	const media = await collectFor(req);
	// Ein früher erstelltes Programm neben dem Quelltext: das neue tritt an seine Stelle
	const list = media.files.filter((f) => key(f.path) !== key(req.exe));
	return { target: req.target, ...(await inspect(req.target)), files: list, bytes: list.reduce((n, f) => n + f.size, 0), unmatched: media.unmatched };
}

// ---------------------------------------------------------------------------
// Bauen und tauschen
// ---------------------------------------------------------------------------

/** @type {Map<string, { req: any, dir: string }>} */
const jobs = new Map();

const remove = (dir) => fs.promises.rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });

/** Ordner zum Bauen, die eine abgestürzte Sitzung hinterlassen hat. */
async function cleanStale(target) {
	const parent = path.dirname(target);
	for (const name of await fs.promises.readdir(parent)) {
		const m = BUILD_RE.exec(name);
		if (!m || !name.startsWith(path.basename(target)) || files.processAlive(Number(m[1]))) continue;
		await remove(path.join(parent, name)).catch(() => {});
	}
}

/** @returns {Promise<{ ok: true, token: string, dir: string } | { ok: false, problem: string, detail: string }>} */
async function begin(request) {
	const req = check(request);
	if ((await inspect(req.target)).state === 'foreign') return problem('foreign', req.target);
	const token = crypto.randomBytes(6).toString('hex');
	const dir = `${req.target}${MARKER}-${process.pid}-${token}`;
	try {
		await fs.promises.mkdir(path.dirname(req.target), { recursive: true });
		await cleanStale(req.target);
		await fs.promises.mkdir(dir);
	} catch (err) {
		return problem('write', err.message);
	}
	jobs.set(token, { req, dir });
	return { ok: true, token, dir };
}

async function abort(token) {
	const job = jobs.get(token);
	if (!job) return;
	jobs.delete(token);
	await remove(job.dir);
}

/** Die Lizenztexte für das, was in jedem Programm steckt: <BLTZNXT>/sdk/licenses. */
function licenseDirs(compilerPath) {
	const found = resolveCompiler(compilerPath);
	if (!found.available) return [];
	const base = path.resolve(path.dirname(found.path), '..', 'sdk', 'licenses');
	return [path.join(base, 'common'), path.join(base, isWindows ? 'windows' : 'linux')];
}

/** @returns {Promise<boolean>} `false`: diese Installation hat die Texte nicht */
async function addLicenses(dir, { compilerPath, source }) {
	const dirs = licenseDirs(compilerPath);
	if (!dirs.length || !dirs.every((d) => fs.existsSync(d))) return false;
	const to = path.join(dir, LICENSES);
	await fs.promises.mkdir(to, { recursive: true });
	for (const from of dirs) {
		for (const name of await fs.promises.readdir(from)) await fs.promises.copyFile(path.join(from, name), path.join(to, name));
	}
	// Dazu, was ein benutztes Plugin an Lizenztexten bei sich hat. Benutzt ist
	// es, wenn blitzcc seine Bibliothek neben das Programm gelegt hat.
	for (const p of await listPlugins({ compilerPath, source })) {
		if (!fs.existsSync(path.join(dir, p.name + (isWindows ? '.dll' : '.so')))) continue;
		for (const e of await fs.promises.readdir(p.dir, { withFileTypes: true })) {
			if (!e.isFile() || !/^(licen[sc]e|copying|notice|copyright|third[-_ ]?party)/i.test(e.name)) continue;
			const folder = path.join(to, 'plugins', p.name);
			await fs.promises.mkdir(folder, { recursive: true });
			await fs.promises.copyFile(path.join(p.dir, e.name), path.join(folder, e.name));
		}
	}
	return true;
}

/** Die Medien dazu. Was blitzcc oder die Lizenzen schon hingelegt haben, bleibt: es ist das Neuere. */
async function addMedia(dir, req) {
	const placed = new Set((await listTree(dir)).map((f) => lower(f.path)));
	const media = await collectFor(req);
	for (const d of media.dirs) await fs.promises.mkdir(path.join(dir, ...d.split('/')), { recursive: true });
	for (const f of media.files) {
		if (placed.has(lower(f.path))) continue;
		const to = path.join(dir, ...f.path.split('/'));
		await fs.promises.mkdir(path.dirname(to), { recursive: true });
		await fs.promises.copyFile(path.join(req.root, ...f.path.split('/')), to);
	}
}

/** Den alten Ordner durch den neuen ersetzen. */
async function swap(target, dir, trashOld) {
	const now = await inspect(target);
	if (now.state === 'foreign') return problem('foreign', target);
	// Seit der Rückfrage kann etwas dazugekommen sein
	if (now.extra.length && !trashOld) return problem('extra', now.extra.join('\n'));
	const old = `${dir}-old`;
	let moved = false;
	try {
		if (now.extra.length) {
			await files.trashItem(target);
		} else if (await lstatOrNull(target)) {
			await fs.promises.rename(target, old);
			moved = true;
		}
	} catch (err) {
		return problem('busy', err.message); // ein Programm daraus läuft noch
	}
	try {
		await fs.promises.rename(dir, target);
	} catch (err) {
		if (moved) await fs.promises.rename(old, target);
		return problem('write', err.message);
	}
	if (moved) await remove(old).catch((err) => console.error('[gameFolder] alter Ordner bleibt liegen:', err.message));
	return { ok: true };
}

/**
 * Nach dem Bauen: Lizenzen und Medien dazu, tauschen, Markierung schreiben.
 * Der Ordner zum Bauen ist danach in jedem Fall weg.
 * @param {string} token
 * @param {{ compilerPath?: string, source?: string, trashOld?: boolean }} [opts]
 *   source: Hauptdatei, für die Plugins daneben; trashOld: der Nutzer hat zugestimmt, dass
 *   Dateien, die nicht von hier sind, mit dem alten Ordner in den Papierkorb gehen
 * @returns {Promise<{ ok: true, target: string, count: number, bytes: number, licenses: boolean } | { ok: false, problem: string, detail: string }>}
 */
async function finish(token, { compilerPath, source, trashOld = false } = {}) {
	const job = jobs.get(token);
	if (!job) throw new Error('gameFolder: unbekannter Vorgang');
	const { req, dir } = job;
	try {
		if (!fs.existsSync(path.join(dir, req.exe))) return problem('no-program', req.exe);
		const licenses = await addLicenses(dir, { compilerPath, source });
		await addMedia(dir, req);
		const list = await listTree(dir);
		const res = await swap(req.target, dir, trashOld);
		if (!res.ok) return res;
		const marker = { format: 1, note: 'Written by BLTZNXT. It replaces the folder next to this file only as long as this file exists.', files: list };
		await fs.promises.writeFile(req.target + MARKER, JSON.stringify(marker, null, '\t') + '\n');
		return { ok: true, target: req.target, count: list.length, bytes: list.reduce((n, f) => n + f.size, 0), licenses };
	} catch (err) {
		return problem('write', err.message);
	} finally {
		await abort(token).catch((err) => console.error('[gameFolder] Ordner zum Bauen bleibt liegen:', err.message));
	}
}

module.exports = { api: { plan, begin, finish, abort }, collect, inspect, readMarker, listTree, MARKER };
