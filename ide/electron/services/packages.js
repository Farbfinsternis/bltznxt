// Dienst "packages" im Main-Prozess: installierte Community-Pakete
// (PLAN.md, P11) in `<Benutzerordner>/packages/<id>.bltzpkg`.
//
// Ein installiertes Paket liegt unverändert dort; Prüfen und Anwenden macht
// der Renderer (core/packages.js, Erweiterung "packages"). Änderungen im
// Ordner kommen als Ereignis "packages:changed".

'use strict';

const { createUserFolder } = require('./user-folder');

module.exports = createUserFolder({
	name: 'packages',
	folder: 'packages',
	pattern: /^[a-z0-9][a-z0-9._-]*\.bltzpkg$/,
	// wie PACKAGE_MAX_BYTES in core/packages.js
	maxBytes: 2 * 1024 * 1024,
	event: 'packages:changed'
});
