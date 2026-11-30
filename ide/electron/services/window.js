// Dienst "window": das Fenster schließen — aber erst, wenn der Renderer zustimmt.
//
// Das Schließen mit dem Kreuz wird abgefangen und dem Renderer gemeldet
// ("window:close-requested"). Der fragt bei ungespeicherten Dateien nach und
// ruft `close()`, wenn es weitergehen darf. Ohne diese Zustimmung schließt das
// Fenster nicht.

'use strict';

const { BrowserWindow } = require('electron');
const sessionLog = require('./session-log');

/** Fenster, die ohne Rückfrage schließen dürfen. */
const approved = new WeakSet();

/**
 * @param {import('electron').BrowserWindow} win
 * @param {(win: import('electron').BrowserWindow, name: string, payload?: any) => void} send
 */
function installCloseGuard(win, send) {
	win.on('close', (event) => {
		if (approved.has(win)) return;
		sessionLog.write('window: close requested by the system (title bar x, Alt+F4, taskbar)');
		event.preventDefault();
		send(win, 'window:close-requested');
	});
}

/**
 * Der Renderer hat zugestimmt: jetzt wirklich schließen.
 * @param {string} [reason]  warum, fürs Protokoll ("menu", "window")
 */
function close(reason) {
	const win = this && this.sender ? BrowserWindow.fromWebContents(this.sender) : null;
	if (!win) return;
	sessionLog.write(`window: closed by the IDE (${typeof reason === 'string' && /^[a-z-]{1,20}$/.test(reason) ? reason : 'unknown'})`);
	approved.add(win);
	win.close();
}

/** Die Bearbeitungsbefehle, die das Fenster selbst kann (Zwischenablage). */
const EDIT_ACTIONS = new Set(['cut', 'copy', 'paste']);

/**
 * Ausschneiden, Kopieren, Einfügen in das Element mit dem Fokus — so, wie es
 * das Betriebssystem tut. Der Renderer allein (`document.execCommand`) darf das
 * nur als Reaktion auf eine echte Benutzergeste; ein Menüpunkt, der einen
 * Befehl auslöst, ist auf dem Weg dorthin keine mehr.
 * @param {'cut' | 'copy' | 'paste'} action
 */
function edit(action) {
	if (!EDIT_ACTIONS.has(action)) throw new Error(`window: unbekannte Bearbeitung "${action}"`);
	if (this && this.sender) this.sender[action]();
}

module.exports = { api: { close, edit }, installCloseGuard };
