// Texte der Erweiterung "workbench" — eigene Datei, damit die Prüfung auf
// Vollständigkeit der Übersetzungen (test/unit/i18n-de.test.js) sie ohne
// Bundler laden kann.

export default {
	en: {
		'menu.file': 'File',
		'menu.edit': 'Edit',
		'menu.program': 'Program',
		'menu.help': 'Help',

		'workbench.toggleToolbars': 'Show Toolbars',
		'workbench.toggleSidebar': 'Show Sidebar',
		'workbench.toggleRightSidebar': 'Show Jump List',
		'help.about': 'About BLTZNXT',
		'help.about.title': 'About BLTZNXT IDE',
		'help.about.text': 'BLTZNXT IDE {version}\nCompiler: {compiler}',
		'help.about.noCompiler': 'not found',

		'error.title': 'Error',
		'error.command': 'The command "{id}" failed:\n{message}',
		'tab.close': 'Close',

		'settings.corrupt.title': 'Settings file unreadable',
		'settings.corrupt.text':
			'The settings file could not be read ({error}).\nA copy was saved as {backup}; the IDE starts with default settings.',
		'button.ok': 'OK',

		'setting.workbench.showSidebar': 'Show the sidebar (file tree).',
		'setting.workbench.showToolbars': 'Show the toolbar and the status bar.',
		'setting.workbench.showRightSidebar': 'Show the right sidebar (jump list).',
		'setting.workbench.theme': 'Color theme (id of a theme contributed by an extension).',
		'setting.workbench.language': 'Language of the user interface.',
		'setting.workbench.language.auto': 'System language',
		// Name dieser Sprache in ihr selbst — jede Tabelle trägt ihn, die Sprachauswahl zeigt ihn
		'language.name': 'English',

		// Tasten in der Anzeige von Kürzeln (Menü, Symbolleiste); gedrückt wird, was die Tastatur sagt
		'key.Ctrl': 'Ctrl',
		'key.Shift': 'Shift',
		'key.Alt': 'Alt',
		'key.Meta': 'Meta',
		'key.Escape': 'Escape'
	}
};
