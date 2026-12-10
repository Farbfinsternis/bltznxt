// Projekte (PLAN.md, P9).
//
// BLTZNXT baut nicht auf Projekten auf: ohne Projekt gilt, was die
// Original-IDE tut. Ein Projekt kommt dazu, wenn man es anlegt — eine Datei
// `<name>.bltzprj` im Projektordner, JSON:
//
//   {
//     "format": 1,
//     "name": "Mein Spiel",
//     "main": "meinspiel.bb",            Hauptdatei, relativ zur Projektdatei
//     "output": { "name": "", "dir": "" },   EXE-Name (leer = Name des Projekts), Ordner (leer = Projektordner)
//     "icon": "",                         .ico oder .png, relativ
//     "version": { "version": "", "product": "", "company": "", "copyright": "" },
//     "commandLine": "",
//     "steam": null                       oder, sobald etwas eingetragen ist (STEAM.md, ST4):
//       { "appId": "", "depots": { "windows": "", "linux": "" }, "description": "", "branch": "" }
//     "game": { "dir": "", "files": ["gfx", "sounds/*.ogg", "!gfx/raw"] }
//                                         Spielordner (STEAM.md, ST5); fehlt, solange nichts eingetragen ist
//   }
//
// Unbekannte Schlüssel bleiben beim Speichern erhalten (eine neuere IDE oder
// eine Erweiterung hat sie geschrieben). Was nur die IDE angeht — offene
// Reiter, Cursor — steht im Zustand, nicht hier: die Datei bleibt ruhig und
// liegt gut in Git.
//
// Der Compiler kennt keine Projekte (Entscheidung 7): `projectSwitches`
// übersetzt das Projekt in Schalter für blitzcc.
//
// Rein: kein DOM, kein Node — Pfade werden als Text zusammengesetzt.

import { messageFormatter } from './i18n.js';

export const PROJECT_FORMAT = 1;
export const PROJECT_EXTENSION = '.bltzprj';

const STEAM_ID_MAX = 0x7fffffff; // eine Blitz-Zahl hat 32 Bit mit Vorzeichen

const VERSION_KEYS = ['version', 'product', 'company', 'copyright'];

/** Schalter von blitzcc je Feld der Versionsangaben. */
export const VERSION_SWITCHES = { version: '-version', product: '-product', company: '-company', copyright: '-copyright' };

const isAbsolute = (p) => /^([A-Za-z]:[\\/]|[\\/])/.test(String(p));
const sepOf = (p) => (String(p).includes('\\') ? '\\' : '/');

export const dirname = (p) => String(p).replace(/[\\/][^\\/]*$/, '');
export const basename = (p) => String(p).split(/[\\/]/).pop();
const stem = (p) => basename(p).replace(/\.[^.]*$/, '');

/** `rel` relativ zu `dir` (oder schon absolut). */
export function resolveIn(dir, rel) {
	if (!rel) return '';
	if (isAbsolute(rel)) return rel;
	const sep = sepOf(dir);
	const parts = String(dir).split(/[\\/]/);
	for (const piece of String(rel).split(/[\\/]/)) {
		if (piece === '' || piece === '.') continue;
		if (piece === '..') parts.pop();
		else parts.push(piece);
	}
	return parts.join(sep);
}

/** Pfad `file` relativ zu `dir`, wenn er darin liegt (sonst unverändert, absolut). */
export function relativeTo(dir, file) {
	const norm = (p) => String(p).replace(/\\/g, '/');
	const d = norm(dir).replace(/\/+$/, '');
	const f = norm(file);
	if (f.toLowerCase().startsWith(d.toLowerCase() + '/')) return f.slice(d.length + 1);
	return file;
}

/** Aus einem Projektnamen einen Dateinamen machen ("Mein Spiel!" -> "Mein Spiel"). */
export function safeFileName(name) {
	const s = String(name || '')
		.replace(/[<>:"/\\|?*\x00-\x1f]/g, '')
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/[. ]+$/, '');
	return s || 'project';
}

/**
 * Ein neues Projekt.
 * @param {{ name: string, main?: string }} init
 */
export function createProject({ name, main }) {
	return {
		format: PROJECT_FORMAT,
		name: String(name || '').trim() || 'Project',
		main: main || `${safeFileName(name)}.bb`,
		output: { name: '', dir: '' },
		icon: '',
		version: { version: '', product: '', company: '', copyright: '' },
		commandLine: '',
		steam: null,
		game: null
	};
}

const isObject = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
const asText = (v) => (typeof v === 'string' ? v : Number.isInteger(v) ? String(v) : ''); // eine ID darf von Hand auch als Zahl dastehen

/**
 * Der Abschnitt `steam` mit allen Feldern; fremde Schlüssel bleiben. `null`,
 * wenn nichts eingetragen ist: ein Projekt ohne Steam behält `"steam": null`.
 * @param {any} raw
 */
function normalizeSteam(raw) {
	if (!isObject(raw)) return null;
	const { appId, depots, description, branch, ...rest } = raw;
	const { windows, linux, ...otherDepots } = isObject(depots) ? depots : {};
	const steam = {
		appId: asText(appId),
		depots: { windows: asText(windows), linux: asText(linux), ...otherDepots },
		description: asText(description),
		branch: asText(branch),
		...rest
	};
	const empty = (v) => v === '' || (isObject(v) && Object.values(v).every(empty));
	return empty(steam) ? null : steam;
}

/**
 * Der Abschnitt `game`: wohin der Spielordner kommt und welche Dateien neben das
 * Programm gehören. `null`, wenn nichts eingetragen ist.
 * @param {any} raw
 */
function normalizeGame(raw) {
	if (!isObject(raw)) return null;
	const { dir, files, ...rest } = raw;
	const list = (Array.isArray(files) ? files : []).filter((f) => typeof f === 'string').map((f) => f.trim()).filter(Boolean);
	const game = { dir: asText(dir), files: list, ...rest };
	return game.dir || list.length || Object.keys(rest).length ? game : null;
}

/**
 * Zeigt ein Eintrag der Medienliste aus dem Ordner des Programms hinaus? Der
 * Spielordner bildet diesen Ordner nach; was außerhalb liegt, fände das
 * Programm dort nicht wieder.
 */
const leavesFolder = (entry) => {
	const path = entry.replace(/^!/, '').trim();
	return !path || isAbsolute(path) || /^[A-Za-z]:/.test(path) || path.split(/[\\/]/).includes('..');
};

/** Ein Feld lesen, "version.company", "steam.depots.windows"; fehlt es, ''. */
export function projectField(p, key) {
	return key.split('.').reduce((o, k) => (isObject(o) ? o[k] : undefined), p) ?? '';
}

/** Ein Feld ändern; gibt ein neues Projekt zurück. `steam` und `game` kommen und gehen mit ihrem Inhalt. */
export function withProjectField(p, key, value) {
	const next = structuredClone(p);
	const parts = key.split('.');
	const last = parts.pop();
	let o = next;
	for (const k of parts) o = isObject(o[k]) ? o[k] : (o[k] = {});
	o[last] = value;
	next.steam = normalizeSteam(next.steam);
	next.game = normalizeGame(next.game);
	return next;
}

/**
 * Texte der Prüfmeldungen (Englisch). Die Erweiterung "projects" trägt sie in
 * die Texttabelle ein; ohne `t` gelten sie so.
 */
export const PROJECT_PROBLEM_MESSAGES = {
	'project.problem.notObject': 'The project is not an object',
	'project.problem.name': '"name" is missing',
	'project.problem.main': '"main" must be a .bb file',
	'project.problem.icon': '"icon" must be an .ico or .png file',
	'project.problem.version': '"version.version" must look like 1, 1.2, 1.2.3 or 1.2.3.4',
	'project.problem.steamId': '"{field}" must be a number, as Valve assigned it',
	'project.problem.steamBranch': '"steam.branch" must be a single word; "default" can only be set on Valve\'s website',
	'project.problem.gameFile': '"{entry}" is not inside the folder of the main file. The program looks for its files there, so copy them into that folder.',
	'project.problem.json': 'not valid JSON ({message})',
	'project.problem.root': 'the root is not an object'
};
const projectT = messageFormatter(PROJECT_PROBLEM_MESSAGES);

/**
 * Prüft ein Projekt. Leere Liste = in Ordnung.
 * @param {any} p
 * @param {(key: string, params?: object) => string} [t]  Übersetzung der Meldungen
 * @returns {string[]}
 */
export function validateProject(p, t = projectT) {
	const problems = [];
	if (!p || typeof p !== 'object') return [t('project.problem.notObject')];
	if (typeof p.name !== 'string' || !p.name.trim()) problems.push(t('project.problem.name'));
	if (typeof p.main !== 'string' || !/\.bb$/i.test(p.main)) problems.push(t('project.problem.main'));
	if (p.icon && !/\.(ico|png)$/i.test(p.icon)) problems.push(t('project.problem.icon'));
	if (p.version && p.version.version && !/^\d+(\.\d+){0,3}$/.test(p.version.version)) {
		problems.push(t('project.problem.version'));
	}
	for (const field of ['steam.appId', 'steam.depots.windows', 'steam.depots.linux']) {
		const id = projectField(p, field);
		if (id && !(/^[1-9]\d{0,9}$/.test(id) && Number(id) <= STEAM_ID_MAX)) problems.push(t('project.problem.steamId', { field }));
	}
	const branch = projectField(p, 'steam.branch');
	if (branch && (/[\s"]/.test(branch) || branch.toLowerCase() === 'default')) problems.push(t('project.problem.steamBranch'));
	for (const entry of (p.game && p.game.files) || []) if (leavesFolder(entry)) problems.push(t('project.problem.gameFile', { entry }));
	return problems;
}

/**
 * Liest eine Projektdatei. Wirft nie.
 * @param {string} text
 * @param {string} [file]  Pfad der Datei (für den Namen, falls er fehlt)
 * @param {(key: string, params?: object) => string} [t]  Übersetzung der Meldungen
 * @returns {{ project?: any, problems: string[] }}
 */
export function parseProject(text, file = '', t = projectT) {
	let raw;
	try {
		raw = JSON.parse(String(text));
	} catch (err) {
		return { problems: [t('project.problem.json', { message: err.message })] };
	}
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { problems: [t('project.problem.root')] };
	const base = createProject({ name: raw.name || stem(file) || 'Project', main: raw.main });
	const project = {
		...base,
		...raw,
		format: Number.isInteger(raw.format) ? raw.format : PROJECT_FORMAT,
		output: { ...base.output, ...(raw.output && typeof raw.output === 'object' ? raw.output : {}) },
		version: { ...base.version, ...(raw.version && typeof raw.version === 'object' ? raw.version : {}) },
		steam: normalizeSteam(raw.steam),
		game: normalizeGame(raw.game)
	};
	for (const k of ['name', 'main', 'icon', 'commandLine']) if (typeof project[k] !== 'string') project[k] = base[k];
	for (const k of ['name', 'dir']) if (typeof project.output[k] !== 'string') project.output[k] = '';
	for (const k of VERSION_KEYS) if (typeof project.version[k] !== 'string') project.version[k] = '';
	const problems = validateProject(project, t);
	return problems.length ? { problems } : { project, problems: [] };
}

/** Text der Projektdatei: feste Reihenfolge der bekannten Schlüssel, unbekannte dahinter. */
export function serializeProject(p) {
	const known = ['format', 'name', 'main', 'output', 'icon', 'version', 'commandLine', 'steam', 'game'];
	const out = {};
	for (const k of known) out[k] = p[k] === undefined ? null : p[k];
	if (!out.game) delete out.game; // jünger als das Format: ohne Inhalt bleibt die Datei, wie sie war
	out.format = Math.max(PROJECT_FORMAT, Number.isInteger(p.format) ? p.format : PROJECT_FORMAT);
	for (const [k, v] of Object.entries(p)) if (!known.includes(k)) out[k] = v;
	return JSON.stringify(out, null, '\t') + '\n';
}

/** Dateiname der Projektdatei zu einem Namen. */
export function projectFileName(name) {
	return `${safeFileName(name)}${PROJECT_EXTENSION}`;
}

/** Ist das eine Projektdatei? */
export function isProjectFile(path) {
	return String(path).toLowerCase().endsWith(PROJECT_EXTENSION);
}

/**
 * Wohin "Programm erstellen" das Programm legt.
 * @param {any} p          Projekt
 * @param {string} file    Pfad der Projektdatei
 * @param {{ windows: boolean }} host
 */
export function executablePath(p, file, { windows }) {
	const dir = dirname(file);
	const outDir = p.output.dir ? resolveIn(dir, p.output.dir) : dir;
	const name = safeFileName(p.output.name || p.name);
	const sep = sepOf(outDir);
	return `${outDir}${sep}${name}${windows ? '.exe' : ''}`;
}

/**
 * Wohin "Spielordner erstellen" schreibt: je System ein eigener Ordner, damit
 * sich Windows und Linux nicht überschreiben.
 * @param {any} p          Projekt
 * @param {string} file    Pfad der Projektdatei
 * @param {{ windows: boolean }} host
 * @returns {{ target: string, exe: string, root: string, files: string[] }}
 *   exe: Dateiname des Programms; root: Ordner, auf den sich `files` bezieht
 */
export function gameFolder(p, file, { windows }) {
	const name = safeFileName(p.output.name || p.name);
	return {
		target: resolveIn(resolveIn(dirname(file), projectField(p, 'game.dir') || 'release'), `${name}-${windows ? 'windows' : 'linux'}`),
		exe: `${name}${windows ? '.exe' : ''}`,
		root: dirname(mainPath(p, file)),
		files: projectField(p, 'game.files') || []
	};
}

/** Ordner neben den Spielordnern für das SteamPipe-Skript und das, was `steamcmd` dort ablegt (STEAM.md, ST6). */
export const STEAMPIPE_DIR = 'steampipe';

/**
 * Was der Upload zu Steam braucht: die Angaben des Abschnitts `steam` und je
 * System Depot und Spielordner. Beide Spielordner liegen nebeneinander; den des
 * anderen Systems baut man dort und legt ihn dazu.
 * @param {any} p          Projekt
 * @param {string} file    Pfad der Projektdatei
 * @param {{ windows: boolean }} host
 */
export function steamUpload(p, file, { windows }) {
	const depots = [true, false].map((win) => {
		const g = gameFolder(p, file, { windows: win });
		const system = win ? 'windows' : 'linux';
		return { system, depot: projectField(p, `steam.depots.${system}`), target: g.target, exe: g.exe };
	});
	return {
		name: p.name,
		appId: projectField(p, 'steam.appId'),
		description: projectField(p, 'steam.description'),
		branch: projectField(p, 'steam.branch'),
		icon: p.icon,
		version: projectField(p, 'version.version'),
		main: mainPath(p, file),
		system: windows ? 'windows' : 'linux',
		dir: resolveIn(dirname(depots[0].target), STEAMPIPE_DIR),
		depots
	};
}

/**
 * Die Schalter für blitzcc. Was der Compiler nicht kennt (`supported`),
 * fällt weg und steht in `skipped`, damit die IDE es melden kann statt einen
 * Fehler vom Compiler zu bekommen.
 * @param {any} p
 * @param {string} file        Pfad der Projektdatei
 * @param {Set<string> | string[]} supported   Schalter, die blitzcc nennt (z.B. aus `blitzcc -h`)
 * @returns {{ args: string[], skipped: string[] }}
 */
export function projectSwitches(p, file, supported) {
	const has = new Set(supported);
	const args = [];
	const skipped = [];
	const add = (sw, value) => {
		if (!value) return;
		if (has.has(sw)) args.push(sw, value);
		else skipped.push(sw);
	};
	add('-icon', p.icon ? resolveIn(dirname(file), p.icon) : '');
	for (const k of VERSION_KEYS) add(VERSION_SWITCHES[k], (p.version[k] || '').trim());
	return { args, skipped };
}

/** Die Hauptdatei als absoluter Pfad. */
export function mainPath(p, file) {
	return resolveIn(dirname(file), p.main);
}
