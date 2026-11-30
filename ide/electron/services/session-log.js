// Sitzungsprotokoll: warum die IDE startet und endet.
//
// `<Benutzerordner>/ide.log`, eine Zeile je Ereignis mit Zeitstempel. Gedacht
// für den Fall "die IDE war plötzlich zu" (PLAN.md, P12): steht dort
// "Fenster-× / Alt+F4", "Beenden im Menü", "Seite abgestürzt" oder "von außen
// beendet (SIGHUP)", ist die Frage beantwortet. Keine Inhalte, keine Pfade
// von Dateien — nur der Grund.
//
// Die Datei wächst nicht ohne Ende: über MAX_BYTES bleibt die jüngere Hälfte.

'use strict';

const fs = require('fs');
const path = require('path');

const MAX_BYTES = 256 * 1024;
let baseDir = null;

function file() {
	const base = baseDir || require('./store').getBaseDir();
	return base ? path.join(base, 'ide.log') : null;
}

/** Nur für Tests: ein eigener Ordner. */
function setBaseDir(dir) {
	baseDir = dir;
}

/**
 * Eine Zeile anhängen. Wirft nie — ein Protokoll darf die IDE nicht stören.
 * Synchron, damit auch die letzte Zeile vor dem Beenden auf der Platte ist.
 * @param {string} message
 */
function write(message) {
	const target = file();
	if (!target) return;
	try {
		fs.mkdirSync(path.dirname(target), { recursive: true });
		try {
			const size = fs.statSync(target).size;
			if (size > MAX_BYTES) {
				const text = fs.readFileSync(target, 'utf8');
				const keep = text.slice(text.length - Math.floor(MAX_BYTES / 2));
				fs.writeFileSync(target, keep.slice(keep.indexOf('\n') + 1), 'utf8');
			}
		} catch {
			/* noch keine Datei */
		}
		fs.appendFileSync(target, `${new Date().toISOString()} ${String(message).replace(/[\r\n]+/g, ' ')}\n`, 'utf8');
	} catch {
		/* Protokoll ist Beiwerk */
	}
}

module.exports = {
	write,
	setBaseDir,
	MAX_BYTES
};
