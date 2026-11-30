// Erweiterung "workbench": das Gerüst der Menüleiste und was zum Fenster selbst gehört.
//
//   * legt die Menüs der Original-IDE an (File, Edit, Program, Help) — leer, die
//     Erweiterungen mit den passenden Befehlen füllen sie; ein Menü ohne
//     Einträge bleibt unsichtbar
//   * "Show Toolbars" (Umschalt+Esc): Symbol- und Statusleiste ein/aus, wie im Original
//   * "About"
//   * Sprache der Oberfläche als Einstellung
//   * meldet eine unlesbare Einstellungsdatei

import pkg from '../../../package.json';
import { resolveTheme, validateTheme, completeUi } from '../../core/themes.js';
import { pickLanguage } from '../../core/i18n.js';
import messages from './messages.js';

/**
 * Auswahl für workbench.language: "auto" (folgt dem System) und jede Sprache,
 * für die es eine Tabelle gibt — eingebaut oder aus einem Paket. Angezeigt
 * wird der Name aus der Tabelle der Sprache selbst ("language.name").
 */
function languageChoices(i18n, current) {
	const codes = i18n.languages().sort((a, b) => (a === 'en' ? -1 : b === 'en' ? 1 : a.localeCompare(b)));
	// Eine gewählte Sprache, deren Paket fehlt, bleibt sichtbar statt still zu verschwinden
	if (current && current !== 'auto' && !codes.includes(current)) codes.push(current);
	return [
		{ value: 'auto', label: i18n.t('setting.workbench.language.auto') },
		...codes.map((code) => ({ value: code, label: i18n.table(code)['language.name'] || code }))
	];
}

export default {
	id: 'workbench',

	messages,

	contributes: (ctx) => ({
		settings: {
			'workbench.showSidebar': {
				type: 'boolean',
				default: true,
				description: 'setting.workbench.showSidebar'
			},
			'workbench.showRightSidebar': {
				type: 'boolean',
				default: true,
				description: 'setting.workbench.showRightSidebar'
			},
			'workbench.showToolbars': {
				type: 'boolean',
				default: true,
				description: 'setting.workbench.showToolbars'
			},
			'workbench.theme': {
				type: 'string',
				default: 'blitz-classic',
				description: 'setting.workbench.theme'
			},
			'workbench.language': {
				type: 'string',
				// keine feste Liste (enum): Sprachen kommen auch aus Paketen, und eine
				// gespeicherte Sprache darf vor ihrem Paket geladen werden
				choices: () => languageChoices(ctx.i18n, ctx.settings.get('workbench.language')),
				default: 'auto',
				description: 'setting.workbench.language'
			}
		},

		commands: [
			{
				id: 'workbench.toggleSidebar',
				title: 'workbench.toggleSidebar',
				run: () => ctx.settings.set('workbench.showSidebar', !ctx.settings.get('workbench.showSidebar'))
			},
			{
				id: 'workbench.toggleRightSidebar',
				title: 'workbench.toggleRightSidebar',
				run: () => ctx.settings.set('workbench.showRightSidebar', !ctx.settings.get('workbench.showRightSidebar'))
			},
			{
				id: 'workbench.toggleToolbars',
				title: 'workbench.toggleToolbars',
				run: () => ctx.settings.set('workbench.showToolbars', !ctx.settings.get('workbench.showToolbars'))
			},
			{
				id: 'help.about',
				title: 'help.about',
				run: async () => {
					const { i18n } = ctx;
					const info = ctx.services.tryGet('toolchain')?.info;
					await ctx.services.get('dialogs').message({
						title: i18n.t('help.about.title'),
						text: i18n.t('help.about.text', {
							version: 'v' + pkg.version,
							compiler: info && info.available
								? `${info.version ? 'v' + info.version + ' — ' : ''}${info.path}`
								: i18n.t('help.about.noCompiler')
						}),
						buttons: [{ id: 'ok', label: i18n.t('button.ok'), default: true }]
					});
				}
			}
		],

		// Reihenfolge der Menüs wie in der Original-IDE
		menubar: [
			{ id: 'file', title: 'menu.file', order: 10 },
			{ id: 'edit', title: 'menu.edit', order: 20 },
			{ id: 'program', title: 'menu.program', order: 30 },
			{ id: 'help', title: 'menu.help', order: 90 }
		],

		menus: [
			{ menu: 'edit', command: 'workbench.toggleToolbars', group: '9_view', order: 1, checkedWhen: 'workbench.toolbarsVisible' },
			{ menu: 'edit', command: 'workbench.toggleSidebar', group: '9_view', order: 2, checkedWhen: 'workbench.sidebarVisible' },
			{ menu: 'edit', command: 'workbench.toggleRightSidebar', group: '9_view', order: 3, checkedWhen: 'workbench.rightSidebarVisible' },
			{ menu: 'help', command: 'help.about', group: '9_about' }
		],

		keybindings: [
			{ command: 'workbench.toggleToolbars', key: 'Shift+Escape' },
			{ command: 'workbench.toggleSidebar', key: 'Ctrl+B' },
			{ command: 'workbench.toggleRightSidebar', key: 'Ctrl+Alt+B' }
		]
	}),

	activate(ctx) {
		const { settings, context, i18n } = ctx;

		// Farben der Oberfläche aus dem gewählten Theme (CSS-Variablen; siehe shell.css).
		// Was ein Theme nicht setzt, kommt aus der hellen oder dunklen Vorgabe.
		let applied = [];
		const clearUiTheme = () => {
			for (const name of applied) document.documentElement.style.removeProperty(name);
			applied = [];
		};
		const applyUiTheme = () => {
			clearUiTheme();
			const valid = ctx.contributions.get('themes').filter((t) => validateTheme(t).length === 0);
			const theme = resolveTheme(valid, settings.get('workbench.theme'));
			if (!theme) return;
			for (const [name, value] of Object.entries(completeUi(theme))) {
				document.documentElement.style.setProperty(name, value);
				applied.push(name);
			}
			document.documentElement.style.colorScheme = theme.dark === false ? 'light' : 'dark';
		};

		const syncToolbars = () => context.set('workbench.toolbarsVisible', settings.get('workbench.showToolbars'));
		const syncSidebar = () => context.set('workbench.sidebarVisible', settings.get('workbench.showSidebar'));
		const syncRight = () => context.set('workbench.rightSidebarVisible', settings.get('workbench.showRightSidebar'));
		syncToolbars();
		syncSidebar();
		syncRight();
		ctx.subscriptions.add(
			settings.onDidChange((e) => {
				if (e.key === 'workbench.showToolbars') syncToolbars();
				if (e.key === 'workbench.showSidebar') syncSidebar();
				if (e.key === 'workbench.showRightSidebar') syncRight();
				if (e.key === 'workbench.language') applyLanguage();
				if (e.key === 'workbench.theme') applyUiTheme();
			})
		);
		ctx.subscriptions.add(ctx.contributions.onDidChange('themes', applyUiTheme));
		ctx.subscriptions.add(() => clearUiTheme());
		applyUiTheme();

		// "auto": die Systemsprache, sofern es für sie Texte gibt — sonst Englisch
		function applyLanguage() {
			const value = settings.get('workbench.language');
			const system = typeof navigator !== 'undefined' ? (navigator.languages?.length ? navigator.languages : [navigator.language]) : [];
			const lang = value === 'auto' || !value ? pickLanguage(system, i18n.languages()) : value;
			i18n.setLanguage(lang);
			document.documentElement.lang = lang;
		}
		applyLanguage();
		// Eine Sprachtabelle kann nach dieser Erweiterung kommen (etwa "locale-de"):
		// bei "auto" dann noch einmal wählen. setLanguage meldet nur echte Wechsel.
		ctx.subscriptions.add(i18n.onDidChange(() => {
			const value = settings.get('workbench.language');
			if (value === 'auto' || !value) applyLanguage();
		}));

		// Fenstertitel: Pfad der aktiven Datei, wie im Original ("Blitz3D - <Datei>")
		const syncTitle = () => {
			const doc = ctx.documents.active;
			const name = doc && doc.kind === 'page' ? i18n.t(doc.title) : doc && (doc.uri || doc.title);
			const project = context.get('project.name');
			const app = project ? `${project} - BLTZNXT IDE` : 'BLTZNXT IDE';
			document.title = doc ? `${doc.dirty ? '* ' : ''}${name} - ${app}` : app;
		};
		syncTitle();
		for (const name of ['activated', 'saved', 'renamed', 'closed', 'changed']) {
			ctx.subscriptions.add(ctx.documents.on(name, syncTitle));
		}
		ctx.subscriptions.add(ctx.events.on('project:changed', syncTitle));

		ctx.subscriptions.add(
			ctx.events.on('settings:corrupt', async ({ error, backup }) => {
				const dialogs = await ctx.services.waitFor('dialogs');
				dialogs.message({
					title: i18n.t('settings.corrupt.title'),
					text: i18n.t('settings.corrupt.text', { error, backup }),
					buttons: [{ id: 'ok', label: i18n.t('button.ok'), default: true }]
				});
			})
		);
	}
};
