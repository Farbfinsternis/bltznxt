// Dienst "steam": das Steam-Plugin einrichten (STEAM.md, ST3).
//
// BLTZNXT liefert das Plugin nur als Quelltext (sdk/steam); gebaut wird es auf
// diesem Rechner mit dem Steamworks-SDK des Nutzers, denn Valves Dateien
// dürfen nicht ins Paket. Die Arbeit macht das Skript, das es auch ohne IDE
// gibt (sdk/steam/build.bat, build.sh); dieser Dienst startet es und sagt,
// was da ist. Das Plugin landet in plugins/ von BLTZNXT und gilt für jedes
// Programm.

'use strict';

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const { resolveCompiler, listPlugins } = require('./toolchain');

const PLUGIN = 'bltzsteam';
const SCRIPT = process.platform === 'win32' ? 'build.bat' : 'build.sh';
// Daran erkennt auch das Skript den Ordner des SDK
const SDK_MARK = path.join('public', 'steam', 'steam_api_flat.h');

const isFile = (p) => {
	try {
		return fs.statSync(p).isFile();
	} catch {
		return false;
	}
};

/** Der Ordner von BLTZNXT zu einem Compiler (<BLTZNXT>/bin/blitzcc), wenn er den Quelltext des Plugins hat. */
function findRoot(compilerPath) {
	const found = resolveCompiler(compilerPath);
	if (!found.available) return null;
	const root = path.resolve(path.dirname(found.path), '..');
	const dir = path.join(root, 'sdk', 'steam');
	return isFile(path.join(dir, SCRIPT)) && isFile(path.join(dir, `${PLUGIN}.cpp`)) ? root : null;
}

/** Version und Befehle aus dem Quelltext des Plugins: CMD("SteamInit", ...) und BLTZ_PLUGIN_ABI, "name", "version". */
function parseSource(text) {
	const version = /BLTZ_PLUGIN_ABI,\s*"[^"]*",\s*"([^"]+)"/.exec(text);
	return {
		version: version ? version[1] : '',
		commands: [...String(text).matchAll(/^\s*CMD\("(\w+)"/gm)].map((m) => m[1])
	};
}

/**
 * Der gewählte Ordner oder der darin: das Archiv von Valve packt alles in "sdk".
 * @returns {string | null}
 */
function findSdk(dir) {
	if (typeof dir !== 'string' || !dir) return null;
	return [dir, path.join(dir, 'sdk')].find((d) => isFile(path.join(d, SDK_MARK))) || null;
}

/**
 * @param {{ compilerPath?: string, source?: string, sdk?: string }} [opts]
 *   source: Programm, um das es geht (ein Plugin daneben geht vor); sdk: zuletzt benutzter Ordner
 * @returns {Promise<{ available: boolean, version: string, commands: string[], installed: { version: string, local: boolean } | null, sdk: string | null }>}
 *   available: dieser BLTZNXT bringt den Quelltext mit; version: die des Quelltexts
 */
async function info({ compilerPath, source, sdk } = {}) {
	const root = findRoot(compilerPath);
	if (!root) return { available: false, version: '', commands: [], installed: null, sdk: null };
	const text = await fs.promises.readFile(path.join(root, 'sdk', 'steam', `${PLUGIN}.cpp`), 'utf8');
	const plugin = (await listPlugins({ compilerPath, source })).find((p) => p.name.toLowerCase() === PLUGIN);
	return {
		available: true,
		...parseSource(text),
		installed: plugin ? { version: plugin.version, local: plugin.local } : null,
		sdk: findSdk(sdk)
	};
}

let building = false;

/**
 * Das Plugin bauen. Lehnt nicht ab: was schiefging, steht in `output`.
 * @param {{ compilerPath?: string, sdk: string }} opts
 * @returns {Promise<{ ok: boolean, problem?: 'no-source' | 'no-sdk' | 'busy' | 'failed', sdk: string | null, output: string }>}
 */
async function setup({ compilerPath, sdk } = {}) {
	const fail = (problem, output = '') => ({ ok: false, problem, sdk: findSdk(sdk), output });
	const root = findRoot(compilerPath);
	if (!root) return fail('no-source');
	const folder = findSdk(sdk);
	if (!folder) return fail('no-sdk');
	if (building) return fail('busy');
	building = true;
	try {
		const res = await runScript(path.join(root, 'sdk', 'steam'), { BLTZNXT: root, STEAMWORKS_SDK: folder });
		return res.code === 0 ? { ok: true, sdk: folder, output: res.output } : fail('failed', res.output);
	} finally {
		building = false;
	}
}

/**
 * Das Skript in seinem eigenen Ordner, ohne Argumente: die Pfade gehen über
 * die Umgebung, so liest keine Shell Leerzeichen oder Sonderzeichen darin.
 */
function runScript(dir, vars) {
	const [exe, args] = process.platform === 'win32' ? [process.env.ComSpec || 'cmd.exe', ['/d', '/c', `.\\${SCRIPT}`]] : ['bash', [`./${SCRIPT}`]];
	return new Promise((resolve) => {
		const chunks = [];
		let child;
		try {
			child = spawn(exe, args, { cwd: dir, env: { ...process.env, ...vars }, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
		} catch (err) {
			resolve({ code: -1, output: String(err.message) });
			return;
		}
		const text = () => Buffer.concat(chunks).toString(process.platform === 'win32' ? 'latin1' : 'utf8').replace(/\r\n/g, '\n').trim();
		child.stdout.on('data', (d) => chunks.push(d));
		child.stderr.on('data', (d) => chunks.push(d));
		child.on('error', (err) => resolve({ code: -1, output: `${text()}\n${err.message}`.trim() }));
		child.on('close', (code) => resolve({ code: code === null ? -1 : code, output: text() }));
	});
}

module.exports = { api: { info, setup }, info, setup, findSdk, parseSource };
