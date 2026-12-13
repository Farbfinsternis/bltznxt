#!/usr/bin/env node
// Erneuert den Steam-Katalog der Hilfe (HELP_PLAN.md, H7) — nur mit dem
// Steamworks SDK. Der normale Release-Build braucht das SDK nicht: er prüft
// den Katalog textuell gegen sdk/steam/bltzsteam.cpp (catalog.js).
//
//   node ide/scripts/help/refresh-catalog.js --sdk <sdk-ordner> [--bltznxt <ordner>] [--check]
//
//   --sdk       der Ordner mit public/steam (oder STEAMWORKS_SDK)
//   --bltznxt   ein BLTZNXT mit bin/blitzcc und tools/mingw64 (Vorgabe: dieses Repo)
//   --check     nur vergleichen, nichts schreiben; Exit 1 bei Abweichung
//
// Baut das Plugin mit sdk/steam/build.bat bzw. build.sh in einen temporären
// Ordner, liest die Beschreibung, die blitzcc dabei schreibt, und legt sie mit
// Herkunft (SDK-Version, SHA-256 des Quelltexts) nach ide/help/catalog/.
// Valve-Dateien landen nicht im Katalog, nur Namen, Texte und Zahlen.

'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const { sha256, readSourceTable, compareCatalog } = require('./catalog');

const IDE = path.resolve(__dirname, '..', '..');
const REPO = path.resolve(IDE, '..');
const SOURCE = 'sdk/steam/bltzsteam.cpp';
const TARGET = path.join(IDE, 'help', 'catalog', 'bltzsteam.json');
// Was im Katalog bleibt: plattformabhängige Teile (Bibliotheken, Dateien) nicht
const KEEP = ['bltzplug', 'name', 'version', 'prefix', 'abi', 'commands', 'constants'];

function args(argv) {
	const o = { sdk: process.env.STEAMWORKS_SDK || '', bltznxt: REPO, check: false };
	for (let i = 0; i < argv.length; i++) {
		if (argv[i] === '--sdk') o.sdk = argv[++i];
		else if (argv[i] === '--bltznxt') o.bltznxt = argv[++i];
		else if (argv[i] === '--check') o.check = true;
		else throw new Error(`unknown argument: ${argv[i]}`);
	}
	if (!o.sdk) throw new Error('--sdk <folder> or STEAMWORKS_SDK is needed');
	if (fs.existsSync(path.join(o.sdk, 'sdk', 'public', 'steam'))) o.sdk = path.join(o.sdk, 'sdk');
	if (!fs.existsSync(path.join(o.sdk, 'public', 'steam', 'steam_api_flat.h'))) throw new Error(`no Steamworks SDK in ${o.sdk}`);
	return o;
}

function sdkVersion(sdk) {
	try {
		const m = /^v(\d+\.\d+)/m.exec(fs.readFileSync(path.join(sdk, 'Readme.txt'), 'latin1'));
		return m ? 'v' + m[1] : null;
	} catch {
		return null;
	}
}

function main() {
	let o;
	try {
		o = args(process.argv.slice(2));
	} catch (err) {
		console.error(err.message);
		console.error('usage: refresh-catalog.js --sdk <folder> [--bltznxt <folder>] [--check]');
		process.exit(2);
	}

	// blitzcc -plugin-check erwartet den Ordner unter dem Namen des Plugins
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'bltzsteam-'));
	const out = path.join(tmp, 'bltzsteam');
	try {
		const win = process.platform === 'win32';
		const script = path.join(REPO, 'sdk', 'steam', win ? 'build.bat' : 'build.sh');
		const res = win
			? spawnSync('cmd.exe', ['/d', '/s', '/c', `""${script}" "${o.sdk}" "${out}""`], { env: { ...process.env, BLTZNXT: o.bltznxt }, encoding: 'utf8', windowsVerbatimArguments: true })
			: spawnSync('sh', [script, o.sdk, out], { env: { ...process.env, BLTZNXT: o.bltznxt }, encoding: 'utf8' });
		if (res.status !== 0) {
			process.stderr.write(res.stdout || '');
			process.stderr.write(res.stderr || '');
			console.error(`building the plugin failed (${res.status})`);
			process.exit(1);
		}
		const desc = JSON.parse(fs.readFileSync(path.join(out, 'bltzsteam.bltzplug'), 'utf8'));
		const plugin = Object.fromEntries(KEEP.filter((k) => k in desc).map((k) => [k, desc[k]]));
		const cpp = fs.readFileSync(path.join(REPO, SOURCE));
		const diffs = compareCatalog(plugin, readSourceTable(cpp.toString('utf8')));
		if (diffs.length) {
			// Der textuelle Abgleich muss zum echten Build passen, sonst taugt er nicht als Prüfung
			console.error(`the source table reader disagrees with the built plugin: ${diffs.join('; ')}`);
			process.exit(1);
		}
		const catalog = {
			format: 1,
			source: SOURCE,
			sha256: sha256(cpp),
			sdk: sdkVersion(o.sdk),
			written: new Date().toISOString().slice(0, 10),
			plugin
		};

		if (o.check) {
			let old = null;
			try {
				old = JSON.parse(fs.readFileSync(TARGET, 'utf8'));
			} catch {
				/* kein Katalog */
			}
			const same = old && JSON.stringify(old.plugin) === JSON.stringify(plugin);
			console.log(same ? 'catalog matches the built plugin' : 'catalog differs from the built plugin');
			process.exit(same ? 0 : 1);
		}
		fs.mkdirSync(path.dirname(TARGET), { recursive: true });
		fs.writeFileSync(TARGET, JSON.stringify(catalog, null, '\t') + '\n');
		console.log(`${path.relative(REPO, TARGET)}: ${plugin.name} ${plugin.version}, ${plugin.commands.length} commands, ${(plugin.constants || []).length} constants, SDK ${catalog.sdk}`);
	} finally {
		fs.rmSync(tmp, { recursive: true, force: true });
	}
}

main();
