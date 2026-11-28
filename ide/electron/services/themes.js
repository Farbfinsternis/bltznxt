// Dienst "themes" im Main-Prozess: Theme-Dateien im Benutzerordner der IDE.
//
// Ein Theme ist eine JSON-Datei in `<Benutzerordner>/themes/`. Der Dienst
// liest und schreibt nur Text; was darin steht, prüft der Renderer
// (core/themes.js). Namen sind flach (`mein-theme.json`), damit nichts
// außerhalb des Ordners erreichbar ist.
//
// `watch()` meldet Änderungen im Ordner als Ereignis "themes:changed" an das
// Fenster, das gefragt hat — so wirkt eine von Hand bearbeitete Datei sofort.

'use strict';

const fs = require('fs');
const path = require('path');
const { EVENT: EVENT_CHANNEL } = require('../channels');

const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*\.json$/;
/** Größer ist kein Theme mehr, sondern ein Versehen. */
const MAX_BYTES = 256 * 1024;

let baseDir = null;
/** @type {Map<number, { watcher: fs.FSWatcher, timer: any }>} je WebContents */
const watchers = new Map();

/**
 * Nur für Tests: ein eigener Basisordner. Sonst gilt der Benutzerordner des
 * Dienstes "store" — die Themes liegen neben settings.json.
 */
function setBaseDir(dir) {
	baseDir = dir;
}

function dir() {
	const base = baseDir || require('./store').getBaseDir();
	if (!base) throw new Error('themes: kein Basisordner gesetzt');
	return path.join(base, 'themes');
}

function fileFor(name) {
	if (typeof name !== 'string' || !NAME_RE.test(name)) throw new Error(`themes: ungültiger Dateiname "${name}"`);
	return path.join(dir(), name);
}

/** Der Ordner (wird angelegt), etwa um ihn im Explorer zu zeigen. */
async function folder() {
	await fs.promises.mkdir(dir(), { recursive: true });
	return dir();
}

/** Den Ordner im Dateimanager des Systems öffnen — nur diesen einen. */
async function openFolder() {
	const { shell } = require('electron');
	const error = await shell.openPath(await folder());
	return error ? { opened: false, error } : { opened: true };
}

/**
 * Alle Theme-Dateien mit Inhalt. Unlesbare und zu große kommen mit `error`
 * statt `text` zurück, damit der Renderer sie melden kann.
 * @returns {Promise<Array<{ file: string, text?: string, error?: string }>>}
 */
async function list() {
	let entries;
	try {
		entries = await fs.promises.readdir(dir(), { withFileTypes: true });
	} catch (err) {
		if (err.code === 'ENOENT') return [];
		throw err;
	}
	const out = [];
	for (const e of entries) {
		if (!e.isFile() || !NAME_RE.test(e.name)) continue;
		const full = path.join(dir(), e.name);
		try {
			const stat = await fs.promises.stat(full);
			if (stat.size > MAX_BYTES) {
				out.push({ file: e.name, error: `larger than ${MAX_BYTES / 1024} KB` });
				continue;
			}
			out.push({ file: e.name, text: await fs.promises.readFile(full, 'utf8') });
		} catch (err) {
			out.push({ file: e.name, error: String(err.message || err) });
		}
	}
	out.sort((a, b) => a.file.localeCompare(b.file));
	return out;
}

/** Atomar schreiben (temporäre Datei, dann umbenennen). */
async function write(name, text) {
	const file = fileFor(name);
	if (Buffer.byteLength(String(text), 'utf8') > MAX_BYTES) throw new Error('themes: Datei zu groß');
	await fs.promises.mkdir(dir(), { recursive: true });
	const tmp = `${file}.${process.pid}.tmp`;
	await fs.promises.writeFile(tmp, String(text), 'utf8');
	await fs.promises.rename(tmp, file);
	return name;
}

async function remove(name) {
	try {
		await fs.promises.unlink(fileFor(name));
	} catch (err) {
		if (err.code !== 'ENOENT') throw err;
	}
}

async function exists(name) {
	try {
		await fs.promises.access(fileFor(name));
		return true;
	} catch {
		return false;
	}
}

/** Änderungen im Ordner an das aufrufende Fenster melden (gebündelt). */
async function watch() {
	const sender = this && this.sender;
	if (!sender || watchers.has(sender.id)) return false;
	await fs.promises.mkdir(dir(), { recursive: true });
	const entry = { watcher: null, timer: null };
	entry.watcher = fs.watch(dir(), () => {
		clearTimeout(entry.timer);
		entry.timer = setTimeout(() => {
			if (!sender.isDestroyed()) sender.send(EVENT_CHANNEL, 'themes:changed', null);
		}, 250);
	});
	entry.watcher.on('error', () => {});
	watchers.set(sender.id, entry);
	sender.once('destroyed', () => {
		clearTimeout(entry.timer);
		entry.watcher.close();
		watchers.delete(sender.id);
	});
	return true;
}

module.exports = {
	api: { folder, openFolder, list, write, remove, exists, watch },
	setBaseDir
};
