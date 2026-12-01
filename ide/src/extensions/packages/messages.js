// Texte der Erweiterung "packages" — eigene Datei, damit die Prüfung auf
// Vollständigkeit der Übersetzungen sie ohne Bundler laden kann.

export default {
	en: {
		'packages.install': 'Install Package...',
		'packages.openFolder': 'Open Packages Folder',
		'packages.exportTheme': 'Export Theme as Package...',
		'packages.exportTemplate': 'Export Translation Template...',
		'packages.filter': 'BLTZNXT packages (*.bltzpkg)',

		'packages.install.title': 'Install package',
		'packages.install.button': 'Install',
		'packages.install.invalid': 'The file is not a usable package:\n{problems}',
		'packages.install.unreadable': 'The file "{path}" cannot be read:\n{message}',
		'packages.install.done': '"{name}" is installed.',
		'packages.confirm.by': '{name} {version} by {author}',
		'packages.confirm.license': 'Licence: {license}',
		'packages.confirm.contents': 'Contents:',
		'packages.confirm.replaces': 'Replaces the installed version {version}.',
		'packages.confirm.warnings': 'Notes:',
		'packages.kind.theme': 'Theme',
		'packages.kind.language': 'Language',
		'packages.language.percent': '{name} ({percent} %)',
		'packages.use.theme': 'Use theme',
		'packages.use.language': 'Switch to {name}',
		'packages.use.close': 'Close',

		'packages.remove': 'Remove',
		'packages.remove.title': 'Remove package',
		'packages.remove.confirm': 'Remove "{name}" {version}? Its file is deleted from the packages folder.',

		'packages.export.title': 'Save package',
		'packages.export.missing': 'Name, author and version are needed.',
		'packages.exportTheme.title': 'Export theme as package',
		'packages.exportTheme.text': 'A package can be shared with others and installed in their BLTZNXT IDE.',
		'packages.template.title': 'Export translation template',
		'packages.template.text':
			'The template contains every text of the IDE: "source" holds the English text, "messages" the translation — empty means not translated yet. Existing translations of the language are included.',
		'packages.template.badCode': 'Please give a language code such as "es" or "pt-BR" (not "en") and the name of the language.',
		'packages.field.name': 'Name:',
		'packages.field.author': 'Author:',
		'packages.field.version': 'Version:',
		'packages.field.license': 'Licence (optional):',
		'packages.field.description': 'Description (optional):',
		'packages.field.code': 'Language code:',
		'packages.field.languageName': 'Name of the language (in that language):',

		'packages.section': 'Packages',
		'packages.section.text': 'Themes and translations from other users. Install a .bltzpkg file with the button, by dragging it into the window or with "Open with...".',
		'packages.none': 'No packages installed.',
		'packages.problems': 'These files in the packages folder could not be used:',
		'packages.noBackend': 'Packages are only available in the desktop app.',
		'packages.item.by': 'Version {version} · {author}',
		'packages.item.license': 'Licence: {license}',
		'packages.item.missing': '{count} texts not translated'
	}
};
