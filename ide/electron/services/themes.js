// Dienst "themes" im Main-Prozess: Theme-Dateien im Benutzerordner der IDE.
//
// Ein Theme ist eine JSON-Datei in `<Benutzerordner>/themes/` (neben
// settings.json). Was darin steht, prüft der Renderer (core/themes.js).
// Änderungen im Ordner kommen als Ereignis "themes:changed".

'use strict';

const { createUserFolder } = require('./user-folder');

module.exports = createUserFolder({
	name: 'themes',
	folder: 'themes',
	pattern: /^[A-Za-z0-9][A-Za-z0-9._-]*\.json$/,
	// Größer ist kein Theme mehr, sondern ein Versehen
	maxBytes: 256 * 1024,
	event: 'themes:changed'
});
