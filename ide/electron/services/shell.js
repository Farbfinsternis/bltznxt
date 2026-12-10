// Dienst "shell": Dateien im Standardprogramm des Systems öffnen, im
// Dateimanager zeigen, Text in die Zwischenablage.
//
// Öffnen nur für Medien (Bilder, Klänge, Modelle) — das, wofür die Original-IDE
// den `mediaview.exe` startet. Ausführbare Dateien und Skripte öffnet der
// Dienst nie, auch wenn der Renderer darum bittet: ein Klick in der Dateiliste
// darf kein Programm starten. "Im Dateimanager zeigen" startet nichts, es
// markiert die Datei im Explorer (Windows) bzw. Dateimanager (Linux).

'use strict';

const path = require('path');

const MEDIA = new Set([
	// Bilder
	'.png', '.jpg', '.jpeg', '.bmp', '.tga', '.gif', '.pcx', '.iff', '.webp',
	// Klänge und Musik
	'.wav', '.mp3', '.ogg', '.mid', '.midi', '.mod', '.s3m', '.xm', '.it', '.rmi', '.sgt', '.flac',
	// Modelle
	'.x', '.3ds', '.md2', '.b3d', '.glb', '.gltf'
]);

// Webseiten, die die IDE im Browser öffnet: nur diese, der Renderer nennt den Namen
const PAGES = {
	steamworksSdk: 'https://partner.steamgames.com/downloads/list',
	issues: 'https://github.com/Farbfinsternis/bltznxt/issues'
};

/** Austauschbar für die UI-Tests: sonst gingen echte Explorer-Fenster auf. */
const realImpl = () => {
	const { shell, clipboard } = require('electron');
	return {
		openPath: (p) => shell.openPath(p),
		showItemInFolder: (p) => shell.showItemInFolder(p),
		openUrl: (url) => shell.openExternal(url),
		writeText: (text) => clipboard.writeText(text)
	};
};
let impl = null;
const sys = () => impl || (impl = realImpl());
function setImpl(next) {
	impl = next || null;
}

/** @returns {Promise<{ opened: boolean, error?: string }>} */
async function openExternal(file) {
	if (typeof file !== 'string' || !MEDIA.has(path.extname(file).toLowerCase())) {
		return { opened: false, error: 'not a media file' };
	}
	const error = await sys().openPath(path.resolve(file));
	return error ? { opened: false, error } : { opened: true };
}

/** Datei oder Ordner im Dateimanager des Systems zeigen (markiert). */
async function showInFolder(p) {
	if (typeof p !== 'string' || !p) throw new Error('shell: leerer Pfad');
	sys().showItemInFolder(path.resolve(p));
}

/** Eine der bekannten Webseiten im Browser des Systems öffnen. */
async function openPage(name) {
	if (!Object.prototype.hasOwnProperty.call(PAGES, name)) throw new Error(`shell: unbekannte Seite "${name}"`);
	await sys().openUrl(PAGES[name]);
}

/** Text in die Zwischenablage des Systems. */
async function copyText(text) {
	sys().writeText(String(text ?? ''));
}

module.exports = { api: { openExternal, showInFolder, openPage, copyText }, MEDIA, setImpl };
