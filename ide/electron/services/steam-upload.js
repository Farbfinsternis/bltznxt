// Dienst "steamUpload": Prüfung, SteamPipe-Skript und Start von steamcmd (STEAM.md, ST6).
//
//   locate(sdk)                  steamcmd im SDK des Nutzers -> { sdk, steamcmd } oder null
//   check(request, { sdk })      die Prüfung vor dem Upload; schreibt nichts
//   start(request, opts)         Skripte schreiben und steamcmd in einem eigenen, sichtbaren
//                                Fenster starten
//
// request: steamUpload() aus src/core/project.js.
//
// Hochladen kann nur Valves steamcmd (SDK Access Agreement 2.4). Es steckt im
// SDK, das der Nutzer zum Einrichten des Plugins ohnehin hat. Passwort und
// Steam-Guard-Code tippt er in das Fenster von steamcmd; BLTZNXT sieht sie
// nie. Was es sich merken darf, ist der Kontoname (Einstellung steam.account).
//
// Die Skripte liegen neben den Spielordnern in `steampipe/`: preview und upload,
// je als .vdf für steamcmd und als .bat bzw. .sh zum Starten. Sie laufen auch
// ohne IDE. Der Probelauf ("Preview" "1") lädt nichts hoch. Freischalten für
// alle (Zweig "default") geht nur auf Valves Webseite; ein Upload kann also
// kein Spiel versehentlich veröffentlichen.

'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const { findSdk } = require('./steam');
const { readMarker, listTree } = require('./game-folder');

const isWindows = process.platform === 'win32';
const TEST_APP = '480'; // Valves Spacewar: hochladen kann dorthin niemand
const ACCOUNT_RE = /^[A-Za-z0-9_]{1,64}$/; // so sehen Kontonamen bei Steam aus
const MAX_INCLUDES = 200;
const MAX_LIST = 8;

const STEAMCMD = isWindows ? path.join('tools', 'ContentBuilder', 'builder', 'steamcmd.exe') : path.join('tools', 'ContentBuilder', 'builder_linux', 'steamcmd.sh');
const LIB = {
	windows: { plugin: 'bltzsteam.dll', steamApi: 'steam_api64.dll' },
	linux: { plugin: 'bltzsteam.so', steamApi: 'libsteam_api.so' }
};

const isFile = (p) => {
	try {
		return fs.statSync(p).isFile();
	} catch {
		return false;
	}
};

/** steamcmd im SDK, `null`, wenn der Ordner kein SDK ist oder ihm steamcmd fehlt. */
function locate(sdk) {
	const folder = findSdk(sdk);
	if (!folder) return null;
	const steamcmd = path.join(folder, STEAMCMD);
	return isFile(steamcmd) ? { sdk: folder, steamcmd } : null;
}

// ---------------------------------------------------------------------------
// Prüfung
// ---------------------------------------------------------------------------

/**
 * Zahlen bei SteamInit und SteamRestart im Quelltext, samt Include-Dateien.
 * Kommentare (ab `;` außerhalb von Text) zählen nicht. 0 heißt bei SteamInit
 * "die App-ID von Steam bzw. aus dem Projekt" und fällt weg.
 * @returns {Promise<Array<{ file: string, line: number, command: string, appId: string }>>}
 */
async function sourceAppIds(main) {
	const found = [];
	const seen = new Set();
	async function scan(file) {
		const id = isWindows ? file.toLowerCase() : file;
		if (seen.has(id) || seen.size >= MAX_INCLUDES) return;
		seen.add(id);
		let text;
		try {
			text = await fs.promises.readFile(file, 'latin1'); // Windows-1252; gesucht wird nur ASCII
		} catch {
			return; // eine fehlende Include-Datei meldet der Compiler
		}
		const lines = text.split(/\r?\n/);
		for (let i = 0; i < lines.length; i++) {
			const inc = /^\s*Include\s*"([^"]+)"/i.exec(stripComment(lines[i], true));
			if (inc) {
				// Wie blitzcc: zuerst neben der Datei, die einbindet, dann neben der Hauptdatei
				const near = path.resolve(path.dirname(file), inc[1]);
				await scan(isFile(near) ? near : path.resolve(path.dirname(main), inc[1]));
				continue;
			}
			for (const m of stripComment(lines[i]).matchAll(/\b(SteamInit|SteamRestart)\b\s*\(?\s*(\d+)/gi)) {
				if (Number(m[2]) > 0) found.push({ file, line: i + 1, command: m[1], appId: String(Number(m[2])) });
			}
		}
	}
	await scan(path.resolve(main));
	return found;
}

/** Eine Zeile ohne Kommentar; Text in Anführungszeichen wird zu Leerzeichen, außer mit `keepStrings`. */
function stripComment(line, keepStrings = false) {
	let out = '';
	let inString = false;
	for (const ch of line) {
		if (ch === '"') inString = !inString;
		else if (ch === ';' && !inString) break;
		out += inString && !keepStrings && ch !== '"' ? ' ' : ch;
	}
	return out;
}

const short = (list) => [...list.slice(0, MAX_LIST), ...(list.length > MAX_LIST ? [`... (${list.length - MAX_LIST})`] : [])].join('\n');

/**
 * Ein Spielordner, wie er hochginge.
 * @returns {Promise<{ lines: any[], files: number, bytes: number, time: number } | null>}  null: nicht da
 */
async function inspectFolder(d) {
	const line = (level, code, params = {}) => ({ level, code, params: { system: d.system, ...params } });
	let stat;
	try {
		stat = await fs.promises.lstat(d.target);
	} catch {
		return null;
	}
	if (!stat.isDirectory()) return { lines: [line('error', 'folder.foreign', { path: d.target })], files: 0, bytes: 0, time: 0 };
	const marker = await readMarker(d.target);
	if (!marker) return { lines: [line('error', 'folder.foreign', { path: d.target })], files: 0, bytes: 0, time: 0 };
	const lines = [];
	const now = await listTree(d.target);
	const known = new Map(marker.files.map((f) => [String(f.path).toLowerCase(), f]));
	const has = (name) => now.some((f) => f.path.toLowerCase() === name.toLowerCase());
	const time = Math.max(0, ...marker.files.map((f) => Number(f.time) || 0));
	const bytes = now.reduce((n, f) => n + f.size, 0);
	lines.push(line('ok', 'folder.ok', { path: d.target, count: now.length, bytes, time }));

	// Was seit dem Erstellen dazukam, etwa Spielstände eines Probelaufs, ginge an alle Spieler
	const added = now.filter((f) => !known.has(f.path.toLowerCase())).map((f) => f.path);
	const changed = now.filter((f) => known.has(f.path.toLowerCase()) && known.get(f.path.toLowerCase()).size !== f.size).map((f) => f.path);
	if (added.length) lines.push(line('error', 'folder.added', { list: short(added) }));
	if (changed.length) lines.push(line('warn', 'folder.changed', { list: short(changed) }));

	if (!has(d.exe)) lines.push(line('error', 'program.missing', { name: d.exe }));
	// Spielordner von BLTZNXT entstehen nie mit Debugger; die steam_appid.txt kann
	// nur von Hand hineingekommen sein. Mit ihr ignoriert das Spiel, was Steam sagt.
	if (now.some((f) => /(^|\/)steam_appid\.txt$/i.test(f.path))) lines.push(line('error', 'appIdFile'));
	const lib = LIB[d.system];
	if (has(lib.plugin)) {
		lines.push(has(lib.steamApi) ? line('ok', 'steamApi.ok', { name: lib.steamApi }) : line('error', 'steamApi.missing', { name: lib.steamApi }));
	} else {
		lines.push(line('info', 'steamApi.unused'));
	}
	if (!now.some((f) => /^licenses\//i.test(f.path))) lines.push(line('warn', 'licenses.missing'));
	return { lines, files: now.length, bytes, time };
}

function checkRequest(request) {
	const r = request && typeof request === 'object' ? request : {};
	for (const p of [r.dir, r.main]) if (typeof p !== 'string' || !path.isAbsolute(p)) throw new Error('steamUpload: Pfade müssen vollständig sein');
	if (!Array.isArray(r.depots)) throw new Error('steamUpload: Depots fehlen');
	return r;
}

/**
 * Die Prüfung, jede Zeile mit Grund. `level`: ok, info, warn (geht trotzdem), error (blockiert).
 * @param {any} request
 * @param {{ sdk?: string }} [opts]
 * @returns {Promise<{ ok: boolean, lines: Array<{ level: string, code: string, params: object }>, depots: Array<{ system: string, depot: string, target: string }>, steamcmd: string | null }>}
 *   depots: was hochginge
 */
async function check(request, { sdk } = {}) {
	const r = checkRequest(request);
	const lines = [];
	const line = (level, code, params = {}) => lines.push({ level, code, params });

	const appId = String(r.appId || '');
	if (!appId) line('error', 'appId.missing');
	else if (appId === TEST_APP) line('error', 'appId.test');
	else line('ok', 'appId.ok', { appId });

	// Nennt das Programm selbst eine Nummer, muss es die des Projekts sein
	const named = appId ? await sourceAppIds(r.main) : [];
	const other = named.filter((n) => n.appId !== appId);
	for (const n of other.slice(0, MAX_LIST)) {
		line('error', n.appId === TEST_APP ? 'source.test' : 'source.mismatch', { file: path.basename(n.file), line: n.line, command: n.command, number: n.appId, appId });
	}
	if (appId && !other.length) line('ok', named.length ? 'source.ok' : 'source.none', { appId });

	const depots = [];
	for (const d of r.depots) {
		const folder = await inspectFolder(d);
		if (!d.depot) {
			if (folder) line('info', 'depot.none', { system: d.system });
			continue;
		}
		if (!folder) {
			line(d.system === r.system ? 'error' : 'info', 'folder.missing', { system: d.system, depot: d.depot, path: d.target });
			continue;
		}
		lines.push(...folder.lines);
		if (/["\r\n]/.test(d.target)) line('error', 'path.quote', { path: d.target });
		depots.push({ system: d.system, depot: d.depot, target: d.target });
	}
	if (!r.depots.some((d) => d.depot)) line('error', 'depots.none');
	if (/["\r\n]/.test(r.dir)) line('error', 'path.quote', { path: r.dir });

	if (!r.icon) line('warn', 'icon.missing');
	if (!r.version) line('warn', 'version.missing');
	line('info', r.branch ? 'branch.live' : 'branch.none', { branch: r.branch || '' });

	const found = locate(sdk);
	if (found) line('ok', 'steamcmd.ok', { path: found.steamcmd });
	else line('error', 'steamcmd.missing');

	return { ok: !lines.some((l) => l.level === 'error'), lines, depots, steamcmd: found ? found.steamcmd : null };
}

// ---------------------------------------------------------------------------
// Skripte
// ---------------------------------------------------------------------------

/** Text für einen Wert in Anführungszeichen: steamcmd kennt kein Escape, `"` und Zeilenumbrüche fallen weg. */
const vdfText = (s) => String(s).replace(/[\r\n\t]+/g, ' ').replace(/"/g, "'").replace(/\\+$/, '').trim();
/** Ein Ordner mit Trenner am Ende, wie in Valves Beispielen. */
const asDir = (p) => (/[\\/]$/.test(p) ? p : p + path.sep);

/**
 * Das App-Build-Skript für SteamPipe, aufgebaut wie `simple_app_build.vdf` aus
 * dem SDK (tools/ContentBuilder/scripts). Alle Spielordner liegen in einem
 * Ordner; der ist ContentRoot, jedes Depot holt sich daraus seinen.
 * @param {{ appId: string, desc: string, preview: boolean, branch?: string, contentRoot: string, buildOutput: string,
 *   depots: Array<{ depot: string, folder: string }> }} o   folder: Name des Spielordners in contentRoot
 */
function appBuildVdf(o) {
	const q = (k, v, indent) => `${indent}"${k}" "${v}"`;
	const out = [
		'// Written by BLTZNXT for steamcmd (SteamPipe). It is written again before every upload from the IDE.',
		'"AppBuild"',
		'{',
		q('AppID', o.appId, '\t'),
		q('Desc', vdfText(o.desc), '\t'),
		q('Preview', o.preview ? '1' : '0', '\t')
	];
	// Nur ein Beta-Zweig; "default" setzt man auf Valves Webseite
	if (!o.preview && o.branch) out.push(q('SetLive', vdfText(o.branch), '\t'));
	out.push(q('ContentRoot', asDir(o.contentRoot), '\t'), q('BuildOutput', asDir(o.buildOutput), '\t'), q('verbose', '0', '\t'), '\t"Depots"', '\t{');
	for (const d of o.depots) {
		out.push(
			`\t\t"${d.depot}"`,
			'\t\t{',
			'\t\t\t"FileMapping"',
			'\t\t\t{',
			q('LocalPath', `${d.folder}${path.sep}*`, '\t\t\t\t'),
			q('DepotPath', '.', '\t\t\t\t'),
			q('Recursive', '1', '\t\t\t\t'),
			'\t\t\t}',
			'\t\t}'
		);
	}
	out.push('\t}', '}', '');
	return out.join(isWindows ? '\r\n' : '\n');
}

/** Startskript für Windows. `%` in Pfaden wäre sonst eine Variable. */
function batScript({ steamcmd, vdf, preview, appId }) {
	const pct = (s) => s.replace(/%/g, '%%');
	return [
		'@echo off',
		`rem Written by BLTZNXT. ${preview ? 'Trial run of the upload' : 'Upload'} to Steam for App ${appId}${preview ? ': nothing is uploaded' : ''}.`,
		'rem steamcmd asks for the password and the Steam Guard code in this window. BLTZNXT never sees them.',
		'chcp 65001 >nul',
		'setlocal',
		`set "STEAMCMD=${pct(steamcmd)}"`,
		'if not defined BLTZNXT_STEAM_ACCOUNT set /p "BLTZNXT_STEAM_ACCOUNT=Steam account name: "',
		`"%STEAMCMD%" +login %BLTZNXT_STEAM_ACCOUNT% +run_app_build "%~dp0${pct(vdf)}" +quit`,
		'set "CODE=%ERRORLEVEL%"',
		'echo.',
		'echo steamcmd finished with exit code %CODE%. Its log is in "%~dp0output".',
		'if not defined BLTZNXT_NO_PAUSE pause',
		'exit /b %CODE%',
		''
	].join('\r\n');
}

/** Startskript für Linux. */
function shScript({ steamcmd, vdf, preview, appId }) {
	const sq = (s) => `'${s.replace(/'/g, "'\\''")}'`;
	return [
		'#!/usr/bin/env bash',
		`# Written by BLTZNXT. ${preview ? 'Trial run of the upload' : 'Upload'} to Steam for App ${appId}${preview ? ': nothing is uploaded' : ''}.`,
		'# steamcmd asks for the password and the Steam Guard code in this window. BLTZNXT never sees them.',
		'cd "$(dirname "$0")" || exit 1',
		`STEAMCMD=${sq(steamcmd)}`,
		'if [ -z "$BLTZNXT_STEAM_ACCOUNT" ]; then read -r -p "Steam account name: " BLTZNXT_STEAM_ACCOUNT; fi',
		`"$STEAMCMD" +login "$BLTZNXT_STEAM_ACCOUNT" +run_app_build "$PWD/"${sq(vdf)} +quit`,
		'code=$?',
		'echo',
		'echo "steamcmd finished with exit code $code. Its log is in $PWD/output."',
		'[ -n "$BLTZNXT_NO_PAUSE" ] || read -r -p "Press Enter to close this window. " _',
		'exit $code',
		''
	].join('\n');
}

/**
 * Die Skripte schreiben: preview und upload, je .vdf und Startskript.
 * @returns {Promise<{ dir: string, scripts: { preview: string, upload: string } }>}  Pfade der Startskripte
 */
async function writeScripts(r, depots, steamcmd) {
	const contentRoot = path.dirname(depots[0].target);
	if (depots.some((d) => path.dirname(d.target) !== contentRoot)) throw new Error('steamUpload: die Spielordner liegen nicht nebeneinander');
	await fs.promises.mkdir(path.join(r.dir, 'output'), { recursive: true });
	const desc = r.description || [r.name, r.version].filter(Boolean).join(' ');
	const scripts = {};
	for (const preview of [true, false]) {
		const kind = preview ? 'preview' : 'upload';
		const vdf = `app_build_${r.appId}_${kind}.vdf`;
		await fs.promises.writeFile(path.join(r.dir, vdf), appBuildVdf({
			appId: r.appId,
			desc,
			preview,
			branch: r.branch,
			contentRoot,
			buildOutput: path.join(r.dir, 'output'),
			depots: depots.map((d) => ({ depot: d.depot, folder: path.basename(d.target) }))
		}));
		const file = path.join(r.dir, kind + (isWindows ? '.bat' : '.sh'));
		await fs.promises.writeFile(file, (isWindows ? batScript : shScript)({ steamcmd, vdf, preview, appId: r.appId }));
		if (!isWindows) await fs.promises.chmod(file, 0o755);
		scripts[kind] = file;
	}
	await fs.promises.writeFile(path.join(r.dir, 'README.txt'), [
		'Written by BLTZNXT for uploading to Steam (STEAM.md, "Hochladen").',
		'',
		`preview${isWindows ? '.bat' : '.sh'}   trial run: steamcmd checks the build, nothing is uploaded`,
		`upload${isWindows ? '.bat' : '.sh'}    uploads the game folders${r.branch ? ` and sets the build live on the beta branch "${r.branch}"` : ''}`,
		'',
		'steamcmd asks for the password and the Steam Guard code itself. Players get a build',
		'only after you set it live on Valve\'s website. The folder "output" holds the logs',
		'and the cache of steamcmd; it can be deleted.',
		''
	].join(isWindows ? '\r\n' : '\n'));
	return { dir: r.dir, scripts };
}

// ---------------------------------------------------------------------------
// Starten
// ---------------------------------------------------------------------------

const TERMINALS = [
	['x-terminal-emulator', ['-e']],
	['gnome-terminal', ['--']],
	['konsole', ['-e']],
	['xfce4-terminal', ['-x']],
	['xterm', ['-e']]
];

function onPath(name) {
	for (const dir of String(process.env.PATH || '').split(path.delimiter)) {
		if (dir && isFile(path.join(dir, name))) return path.join(dir, name);
	}
	return null;
}

/**
 * Ein Startskript in einem eigenen Konsolenfenster. Unter Windows über `start`:
 * das öffnet ein neues Fenster, auch aus der IDE ohne eigene Konsole. Das Skript
 * läuft in seinem Ordner und wird ohne Pfad genannt, so liest cmd keine
 * Sonderzeichen darin.
 * @returns {{ ok: true } | { ok: false, problem: 'no-terminal' | 'failed', detail: string }}
 */
function realLaunch(script, env) {
	const dir = path.dirname(script);
	let exe;
	let args;
	let verbatim = false;
	if (isWindows) {
		exe = process.env.ComSpec || 'cmd.exe';
		// Mit ".\": ist NoDefaultCurrentDirectoryInExePath gesetzt, sucht cmd nicht im eigenen Ordner
		args = [`/d /c start "BLTZNXT - steamcmd" cmd.exe /d /c .\\${path.basename(script)}`];
		verbatim = true;
	} else {
		const term = TERMINALS.find(([name]) => onPath(name));
		if (!term) return { ok: false, problem: 'no-terminal', detail: script };
		exe = term[0];
		args = [...term[1], script];
	}
	try {
		const child = spawn(exe, args, { cwd: dir, env, detached: !isWindows, windowsHide: true, windowsVerbatimArguments: verbatim, stdio: 'ignore' });
		child.on('error', (err) => console.error('[steamUpload] Fenster für steamcmd:', err.message));
		child.unref();
		return { ok: true };
	} catch (err) {
		return { ok: false, problem: 'failed', detail: String(err.message) };
	}
}

/** Austauschbar für die Tests: sonst gingen echte Fenster auf. */
let launcher = realLaunch;
function setLauncher(fn) {
	launcher = fn || realLaunch;
}

/**
 * Prüfen, Skripte schreiben, steamcmd starten. Blockiert die Prüfung, startet nichts.
 * @param {any} request
 * @param {{ sdk?: string, preview?: boolean, account?: string }} [opts]
 *   account: Kontoname für steamcmd; ohne fragt das Skript selbst
 * @returns {Promise<{ ok: true, dir: string, script: string } | { ok: false, problem: string, detail: string, script?: string }>}
 */
async function start(request, { sdk, preview = true, account = '' } = {}) {
	const res = await check(request, { sdk });
	if (!res.ok) {
		const first = res.lines.find((l) => l.level === 'error');
		return { ok: false, problem: 'check', detail: first ? first.code : '' };
	}
	const r = checkRequest(request);
	let written;
	try {
		written = await writeScripts(r, res.depots, res.steamcmd);
	} catch (err) {
		return { ok: false, problem: 'write', detail: String(err.message) };
	}
	const script = written.scripts[preview ? 'preview' : 'upload'];
	const env = { ...process.env };
	delete env.BLTZNXT_STEAM_APPID; // gilt nur für Läufe aus der IDE
	delete env.BLTZNXT_NO_PAUSE;
	if (ACCOUNT_RE.test(account)) env.BLTZNXT_STEAM_ACCOUNT = account;
	else delete env.BLTZNXT_STEAM_ACCOUNT;
	const launched = launcher(script, env);
	return launched.ok ? { ok: true, dir: written.dir, script } : { ...launched, script };
}

module.exports = {
	api: { locate, check, start },
	locate,
	check,
	start,
	appBuildVdf,
	batScript,
	shScript,
	sourceAppIds,
	setLauncher,
	ACCOUNT_RE
};
