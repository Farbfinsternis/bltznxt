// Dienst "debug": die Debug-Sitzungen laufender Programme.
//
// Der Dienst "build" öffnet für einen Lauf mit Debugger eine Sitzung (`open`)
// und gibt dem Programm ihre Adresse mit. Alles Weitere steuert der Renderer:
// `request` schickt ihm eine DAP-Anfrage, Ereignisse kommen als "debug:event"
// mit dem `token` des Laufs (siehe ../debug-session.js).

'use strict';

const { BrowserWindow } = require('electron');

const { EVENT } = require('../channels');
const { createDebugSession } = require('../debug-session');

/** Was der Renderer fragen darf: genau das, was die Laufzeit kann (DEBUGGER.md). */
const COMMANDS = new Set([
	'initialize', 'launch', 'setBreakpoints', 'configurationDone', 'threads', 'stackTrace', 'scopes', 'variables',
	'setVariable', 'evaluate', 'continue', 'next', 'stepIn', 'stepOut', 'pause', 'terminate', 'disconnect'
]);

/** @type {Map<string, { session: Awaited<ReturnType<typeof createDebugSession>>, sender: import('electron').WebContents }>} */
const sessions = new Map();

const windowOf = (sender) => {
	const win = sender && !sender.isDestroyed() ? BrowserWindow.fromWebContents(sender) : null;
	return win && !win.isDestroyed() ? win : null;
};

/** @returns {Promise<string>} der Wert für BLTZNXT_DEBUG */
async function open(token, sender) {
	const session = await createDebugSession((event) => {
		if (event.type === 'closed') sessions.delete(token);
		const win = windowOf(sender);
		if (win) win.webContents.send(EVENT, 'debug:event', { token, ...event });
		// Ohne Fenster hört niemand zu: das Programm läuft allein weiter
		else if (event.type !== 'closed') session.close();
	});
	sessions.set(token, { session, sender });
	return session.env;
}

/** Der Lauf ist zu Ende oder kam nie zustande. */
function close(token) {
	const s = sessions.get(token);
	sessions.delete(token);
	if (s) s.session.close();
}

/**
 * Eine DAP-Anfrage. Lehnt das Programm sie ab ("Not a number") oder ist es
 * schon weg, ist das eine Antwort und kein Fehler des Aufrufs.
 * @returns {Promise<{ body: object } | { error: string }>}
 */
async function request(token, command, args) {
	if (!COMMANDS.has(command)) throw new Error(`debug: unbekannte Anfrage "${command}"`);
	const s = sessions.get(token);
	if (!s || (this && this.sender && s.sender !== this.sender)) return { error: 'The program is gone' };
	try {
		return { body: (await s.session.request(command, args)) || {} };
	} catch (err) {
		return { error: err.message };
	}
}

/** Die Verbindung lösen; das Programm läuft ohne Debugger weiter. */
async function detach(token) {
	const s = sessions.get(token);
	if (s && (!this || !this.sender || s.sender === this.sender)) close(token);
}

/**
 * Wer vorn ist: beim Halt die IDE (`front`), beim Weiterlaufen wieder das
 * Fenster dahinter — das Spiel, wenn es beim Halt vorn war.
 * @returns {Promise<boolean>} war die IDE schon vorn?
 */
async function front(on) {
	const win = windowOf(this && this.sender);
	if (!win || !win.isVisible()) return true; // versteckt: im Test
	const was = win.isFocused();
	if (on) {
		if (win.isMinimized()) win.restore();
		win.focus();
	} else win.blur();
	return was;
}

module.exports = { api: { request, detach, front }, open, close };
