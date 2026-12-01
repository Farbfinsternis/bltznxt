// Ein Ordner im Benutzerordner der IDE mit flachen Textdateien — die
// gemeinsame Grundlage der Dienste "themes" (themes/*.json) und "packages"
// (packages/*.bltzpkg).
//
// Der Dienst liest und schreibt nur Text; was darin steht, prüft der Renderer
// (core/themes.js, core/packages.js). Namen sind flach und folgen einem
// Muster, damit nichts außerhalb des Ordners erreichbar ist.
//
// `watch()` meldet Änderungen im Ordner als Ereignis an das Fenster, das
// gefragt hat — so wirkt eine von Hand bearbeitete Datei sofort.

'use strict';

const fs = require('fs');
const path = require('path');
const { EVENT: EVENT_CHANNEL } = require('../channels');

/**
 * @param {{ name: string, folder: string, pattern: RegExp, maxBytes: number, event: string }} opts
 *   name     für Meldungen ("themes")
 *   folder   Unterordner im Benutzerordner
 *   pattern  erlaubte Dateinamen
 *   event    Ereignis bei Änderungen ("themes:changed")
 */
function createUserFolder({ name, folder, pattern, maxBytes, event }) {
	let baseDir = null;
	/** @type {Map<number, { watcher: fs.FSWatcher, timer: any }>} je WebContents */
	const watchers = new Map();

	function dir() {
		const base = baseDir || require('./store').getBaseDir();
		if (!base) throw new Error(`${name}: kein Basisordner gesetzt`);
		return path.join(base, folder);
	}

	function fileFor(file) {
		if (typeof file !== 'string' || !pattern.test(file)) throw new Error(`${name}: ungültiger Dateiname "${file}"`);
		return path.join(dir(), file);
	}

	/** Der Ordner (wird angelegt), etwa um ihn im Explorer zu zeigen. */
	async function folderPath() {
		await fs.promises.mkdir(dir(), { recursive: true });
		return dir();
	}

	/** Den Ordner im Dateimanager des Systems öffnen — nur diesen einen. */
	async function openFolder() {
		const { shell } = require('electron');
		const error = await shell.openPath(await folderPath());
		return error ? { opened: false, error } : { opened: true };
	}

	/**
	 * Alle Dateien mit Inhalt. Unlesbare und zu große kommen mit `error`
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
			if (!e.isFile() || !pattern.test(e.name)) continue;
			const full = path.join(dir(), e.name);
			try {
				const stat = await fs.promises.stat(full);
				if (stat.size > maxBytes) {
					out.push({ file: e.name, error: `larger than ${Math.round(maxBytes / 1024)} KB` });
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
	async function write(file, text) {
		const target = fileFor(file);
		if (Buffer.byteLength(String(text), 'utf8') > maxBytes) throw new Error(`${name}: Datei zu groß`);
		await fs.promises.mkdir(dir(), { recursive: true });
		const tmp = `${target}.${process.pid}.tmp`;
		await fs.promises.writeFile(tmp, String(text), 'utf8');
		await fs.promises.rename(tmp, target);
		return file;
	}

	async function remove(file) {
		try {
			await fs.promises.unlink(fileFor(file));
		} catch (err) {
			if (err.code !== 'ENOENT') throw err;
		}
	}

	async function exists(file) {
		try {
			await fs.promises.access(fileFor(file));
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
				if (!sender.isDestroyed()) sender.send(EVENT_CHANNEL, event, null);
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

	return {
		api: { folder: folderPath, openFolder, list, write, remove, exists, watch },
		/** Nur für Tests: ein eigener Basisordner. Sonst gilt der Benutzerordner des Dienstes "store". */
		setBaseDir(d) {
			baseDir = d;
		}
	};
}

module.exports = { createUserFolder };
