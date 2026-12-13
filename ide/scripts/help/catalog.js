// Kataloge für Plugins, die beim Nutzer fehlen dürfen (HELP_PLAN.md, H7):
// ide/help/catalog/<plugin>.json.
//
// Ein Katalog ist die Beschreibung, die `blitzcc -plugin-check --write` aus
// einem gebauten Plugin schreibt, plus Herkunft:
//
//   { "format": 1, "source": "sdk/steam/bltzsteam.cpp", "sha256": "…",
//     "sdk": "v1.65", "written": "2026-12-13", "plugin": { …bltzplug… } }
//
// Bauen kann man das Steam-Plugin nur mit dem Steamworks SDK. Erneuert wird
// der Katalog darum von refresh-catalog.js auf einem Rechner mit SDK; der
// normale Release-Build prüft ohne SDK, dass er noch zum Quelltext passt:
// Namen, Rückgabe, Parameter und Kurzhilfe jedes CMD(...) und die Namen der
// KINT(...)-Konstanten werden direkt aus der .cpp gelesen. Die Werte der
// Konstanten stammen teils aus Enums des SDK und lassen sich so nicht prüfen;
// ein geänderter Quelltext mit passender Tabelle ist darum nur ein Hinweis.

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const C_STRING = '"((?:[^"\\\\]|\\\\.)*)"';
const CMD_RE = new RegExp(`^\\s*CMD\\(\\s*${C_STRING}\\s*,\\s*${C_STRING}\\s*,\\s*${C_STRING}\\s*,\\s*${C_STRING}\\s*,`, 'gm');
const KINT_RE = new RegExp(`^\\s*KINT\\(\\s*${C_STRING}\\s*,`, 'gm');
const PLUGIN_RE = new RegExp(`BLTZ_PLUGIN_ABI\\s*,\\s*${C_STRING}\\s*,\\s*${C_STRING}`);

/** C-Literal -> Text (nur die Escapes, die in Kurzhilfen vorkommen) */
const unescapeC = (s) => s.replace(/\\(["\\nt])/g, (_, c) => ({ n: '\n', t: '\t' })[c] || c);

/**
 * Die Befehls- und Konstantentabelle eines Plugins, textuell aus dem Quelltext.
 * @param {string} cpp
 */
function readSourceTable(cpp) {
	const commands = [...cpp.matchAll(CMD_RE)].map((m) => ({ name: unescapeC(m[1]), ret: unescapeC(m[2]), params: unescapeC(m[3]), help: unescapeC(m[4]) }));
	const constants = [...cpp.matchAll(KINT_RE)].map((m) => unescapeC(m[1]));
	const p = PLUGIN_RE.exec(cpp);
	return { name: p ? unescapeC(p[1]) : null, version: p ? unescapeC(p[2]) : null, commands, constants };
}

/** Parameter wie in .bltzplug ("file$,name$=\"\"") -> Signatur wie +k ("file$[,name$]") */
function signatureOf(params) {
	const tokens = [];
	let cur = '';
	let quoted = false;
	for (const ch of String(params || '')) {
		if (ch === '"') quoted = !quoted;
		if (ch === ',' && !quoted) {
			tokens.push(cur);
			cur = '';
		} else cur += ch;
	}
	if (cur) tokens.push(cur);
	let out = '';
	tokens.forEach((tok, i) => {
		const optional = tok.includes('=');
		let name = tok.split('=')[0].trim();
		if (name.endsWith('%')) name = name.slice(0, -1);
		const sep = i ? ',' : '';
		out += optional ? `[${sep}${name}]` : sep + name;
	});
	return out;
}

/**
 * Vergleicht Katalog und Quelltext. Liefert die Abweichungen als Text.
 * @param {{ commands: any[], constants: any[], version?: string }} plugin  aus dem Katalog
 * @param {ReturnType<typeof readSourceTable>} table
 */
function compareCatalog(plugin, table) {
	const diffs = [];
	if (table.version && plugin.version !== table.version) diffs.push(`version: catalog ${plugin.version}, source ${table.version}`);
	const cat = new Map((plugin.commands || []).map((c) => [c.name, c]));
	const src = new Map(table.commands.map((c) => [c.name, c]));
	for (const name of src.keys()) if (!cat.has(name)) diffs.push(`command ${name}: only in the source`);
	for (const name of cat.keys()) if (!src.has(name)) diffs.push(`command ${name}: only in the catalog`);
	for (const [name, s] of src) {
		const c = cat.get(name);
		if (!c) continue;
		for (const key of ['ret', 'params', 'help']) if ((c[key] || '') !== s[key]) diffs.push(`command ${name}: ${key} differs`);
	}
	const catK = (plugin.constants || []).map((k) => k.name);
	for (const name of table.constants) if (!catK.includes(name)) diffs.push(`constant ${name}: only in the source`);
	for (const name of catK) if (!table.constants.includes(name)) diffs.push(`constant ${name}: only in the catalog`);
	return diffs;
}

// über den Text mit LF: ein Checkout mit CRLF (Windows) ergibt denselben Wert
const sha256 = (buf) => crypto.createHash('sha256').update(String(buf).replace(/\r\n/g, '\n')).digest('hex');

/**
 * Alle Kataloge lesen und gegen ihren Quelltext prüfen.
 * @param {string} dir  ide/help/catalog
 * @param {{ errors: any[], warnings: any[], repo: string, notes?: any[] }} sink
 * @returns {Array<{ name: string, version: string, commands: Array<object>, constants: Array<object> }>}
 */
function readCatalogs(dir, { errors, warnings, repo }) {
	let files = [];
	try {
		files = fs.readdirSync(dir).filter((n) => n.endsWith('.json')).sort();
	} catch {
		return [];
	}
	const out = [];
	for (const name of files) {
		const file = path.relative(repo, path.join(dir, name)).split(path.sep).join('/');
		let cat;
		try {
			cat = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8'));
		} catch (err) {
			errors.push({ file, line: 1, message: `catalog is not valid JSON: ${err.message}` });
			continue;
		}
		const plugin = cat && cat.plugin;
		if (!cat || cat.format !== 1 || !plugin || !plugin.name || !Array.isArray(plugin.commands)) {
			errors.push({ file, line: 1, message: 'catalog needs format 1 and a plugin description' });
			continue;
		}
		if (cat.source) {
			let cpp = null;
			try {
				cpp = fs.readFileSync(path.join(repo, cat.source));
			} catch {
				errors.push({ file, line: 1, message: `catalog source not found: ${cat.source}` });
			}
			if (cpp) {
				const diffs = compareCatalog(plugin, readSourceTable(cpp.toString('utf8')));
				if (diffs.length) {
					errors.push({ file, line: 1, message: `catalog does not match ${cat.source}, refresh it with the Steamworks SDK (ide/scripts/help/refresh-catalog.js): ${diffs.join('; ')}` });
				} else if (cat.sha256 !== sha256(cpp)) {
					// Tabelle passt, der Rest des Quelltexts hat sich geändert: kein Grund für einen Fehler,
					// aber Konstantenwerte aus SDK-Enums sind dann ungeprüft.
					warnings.push({ file, line: 1, message: `${cat.source} changed since the catalog was written; tables match, constant values unchecked` , level: 'info' });
				}
			}
		}
		out.push({
			name: plugin.name,
			version: plugin.version || '',
			commands: plugin.commands.map((c) => ({ name: c.name, signature: signatureOf(c.params), ...(c.help ? { help: c.help } : {}) })),
			constants: (plugin.constants || []).map((k) => ({ name: k.name, value: String(k.value ?? '') }))
		});
	}
	return out;
}

module.exports = { readCatalogs, readSourceTable, compareCatalog, signatureOf, sha256 };
