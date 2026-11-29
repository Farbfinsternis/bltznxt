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
//     "steam": null                       vorgesehen für das Steam-Update (P10)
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

export const PROJECT_FORMAT = 1;
export const PROJECT_EXTENSION = '.bltzprj';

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
		steam: null
	};
}

/**
 * Prüft ein Projekt. Leere Liste = in Ordnung.
 * @returns {string[]}
 */
export function validateProject(p) {
	const problems = [];
	if (!p || typeof p !== 'object') return ['Projekt ist kein Objekt'];
	if (typeof p.name !== 'string' || !p.name.trim()) problems.push('"name" fehlt');
	if (typeof p.main !== 'string' || !/\.bb$/i.test(p.main)) problems.push('"main" muss eine .bb-Datei sein');
	if (p.icon && !/\.(ico|png)$/i.test(p.icon)) problems.push('"icon" muss eine .ico- oder .png-Datei sein');
	if (p.version && p.version.version && !/^\d+(\.\d+){0,3}$/.test(p.version.version)) {
		problems.push('"version.version" muss die Form 1, 1.2, 1.2.3 oder 1.2.3.4 haben');
	}
	return problems;
}

/**
 * Liest eine Projektdatei. Wirft nie.
 * @param {string} text
 * @param {string} [file]  Pfad der Datei (für den Namen, falls er fehlt)
 * @returns {{ project?: any, problems: string[] }}
 */
export function parseProject(text, file = '') {
	let raw;
	try {
		raw = JSON.parse(String(text));
	} catch (err) {
		return { problems: [`kein gültiges JSON (${err.message})`] };
	}
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { problems: ['Wurzel ist kein Objekt'] };
	const base = createProject({ name: raw.name || stem(file) || 'Project', main: raw.main });
	const project = {
		...base,
		...raw,
		format: Number.isInteger(raw.format) ? raw.format : PROJECT_FORMAT,
		output: { ...base.output, ...(raw.output && typeof raw.output === 'object' ? raw.output : {}) },
		version: { ...base.version, ...(raw.version && typeof raw.version === 'object' ? raw.version : {}) }
	};
	for (const k of ['name', 'main', 'icon', 'commandLine']) if (typeof project[k] !== 'string') project[k] = base[k];
	for (const k of ['name', 'dir']) if (typeof project.output[k] !== 'string') project.output[k] = '';
	for (const k of VERSION_KEYS) if (typeof project.version[k] !== 'string') project.version[k] = '';
	const problems = validateProject(project);
	return problems.length ? { problems } : { project, problems: [] };
}

/** Text der Projektdatei: feste Reihenfolge der bekannten Schlüssel, unbekannte dahinter. */
export function serializeProject(p) {
	const known = ['format', 'name', 'main', 'output', 'icon', 'version', 'commandLine', 'steam'];
	const out = {};
	for (const k of known) out[k] = p[k] === undefined ? null : p[k];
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
