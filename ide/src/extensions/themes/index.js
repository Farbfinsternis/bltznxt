// Erweiterung "themes": die mitgelieferten Farbschemata und die eigenen.
//
// Mitgeliefert: ein Beitrag zum Punkt "themes" (Form siehe core/themes.js).
// Eigene: JSON-Dateien im Ordner `themes/` des Benutzerordners (Dienst
// "themes" im Main-Prozess). Sie werden beim Start gelesen, bei jeder
// Änderung im Ordner neu gelesen und als weiterer Beitrag angemeldet — ein
// eigenes Theme mit der id eines mitgelieferten ersetzt dieses.
// Ausgewählt wird über die Einstellung `workbench.theme`.
//
// Vorrang bei gleicher id: mitgeliefert < aus einem Paket < eigene Datei.
//
// Dienst "themes":
//   all()                     gültige Themes, je id das zuletzt beigetragene
//   current()                 das gewählte Theme
//   isUser(id)                stammt aus einer eigenen Datei?
//   packageOf(id)             id des Pakets, aus dem das Theme kommt, oder null
//   setPackageThemes(list)    Themes aus installierten Paketen (Erweiterung "packages")
//   problems                  Meldungen zu unbrauchbaren Dateien
//   save(theme)               als eigene Datei <id>.json schreiben
//   remove(id)                eigene Datei löschen
//   uniqueId(base)            freie id ("mein-theme", "mein-theme-2", ...)
//   reload()
//   onDidChange(fn)
// Befehle: themes.import, themes.export, themes.openFolder

import { createEmitter } from '../../core/events.js';
import { parseThemeFile, serializeTheme, validateTheme, resolveTheme, slugify, THEME_PROBLEM_MESSAGES } from '../../core/themes.js';

/** Ohne Backend (Browser) liegen eigene Themes im kleinen Speicher der Plattform. */
const FALLBACK_STORE = 'user-themes.json';

const BUILTIN = [
	{
		// Die Vorgabe der Original-IDE (blitzide/prefs.cpp, setDefault, PRO):
		// rgb_bkgrnd 225588, rgb_string 00ff66, rgb_ident ffffff,
		// rgb_keyword aaffff, rgb_comment ffee00, rgb_digit 33ffdd, rgb_default eeeeee
		id: 'blitz-classic',
		label: 'theme.blitzClassic',
		dark: true,
		editor: {
			background: '#225588',
			default: '#eeeeee',
			identifier: '#ffffff',
			keyword: '#aaffff',
			comment: '#ffee00',
			string: '#00ff66',
			number: '#33ffdd'
		}
	},
	{
		id: 'dark',
		label: 'theme.dark',
		dark: true,
		editor: {
			background: '#1e1e1e',
			default: '#d4d4d4',
			identifier: '#9cdcfe',
			keyword: '#569cd6',
			comment: '#6a9955',
			string: '#ce9178',
			number: '#b5cea8',
			command: '#dcdcaa',
			function: '#d7ba7d',
			type: '#4ec9b0',
			constant: '#4fc1ff',
			label: '#c586c0'
		}
	},
	{
		id: 'light',
		label: 'theme.light',
		dark: false,
		editor: {
			background: '#ffffff',
			default: '#000000',
			identifier: '#001080',
			keyword: '#0000ff',
			comment: '#008000',
			string: '#a31515',
			number: '#098658',
			command: '#795e26',
			function: '#af5f00',
			type: '#267f99',
			constant: '#0070c1',
			label: '#af00db'
		}
		// Oberfläche: die helle Vorgabe (UI_LIGHT in core/themes.js)
	}
];

export default {
	id: 'themes',

	messages: {
		en: {
			'theme.blitzClassic': 'Blitz3D Classic',
			'theme.dark': 'Dark',
			'theme.light': 'Light',
			'themes.import': 'Import Theme...',
			'themes.export': 'Export Theme...',
			'themes.openFolder': 'Open Themes Folder',
			'themes.filter': 'Theme files',
			'themes.import.title': 'Import theme',
			'themes.export.title': 'Export theme',
			'themes.import.invalid': 'The file is not a usable theme:\n{problems}',
			'themes.import.exists': 'A theme with the id "{id}" exists already. Replace it?',
			'themes.import.done': 'Theme "{label}" imported.',
			'button.yes': 'Yes',
			'button.no': 'No',
			'button.ok': 'OK',
			...THEME_PROBLEM_MESSAGES
		}
	},

	contributes: {
		themes: BUILTIN
	},

	activate(ctx) {
		const { platform, i18n } = ctx;
		const events = createEmitter();
		const t = (key, params) => i18n.t(key, params);
		/** @type {Set<string>} ids aus eigenen Dateien */
		let userIds = new Set();
		let problems = [];
		// Reihenfolge der Beiträge = Vorrang: erst Paket-Themes, dann eigene Dateien
		const packageHandle = ctx.contributions.contribute('themes', []);
		const handle = ctx.contributions.contribute('themes', []);
		/** @type {Map<string, string>} Theme-id -> Paket-id */
		let packageIds = new Map();

		// ---- Ablage: Dateien mit Backend, kleiner Speicher ohne ----------------------
		const repo = platform.hasBackend
			? {
				list: () => platform.invoke('themes', 'list'),
				write: (file, text) => platform.invoke('themes', 'write', file, text),
				remove: (file) => platform.invoke('themes', 'remove', file)
			}
			: {
				async read() {
					try {
						return JSON.parse((await platform.store.read(FALLBACK_STORE)) || '{}');
					} catch {
						return {};
					}
				},
				async list() {
					const all = await this.read();
					return Object.keys(all).sort().map((file) => ({ file, text: all[file] }));
				},
				async write(file, text) {
					const all = await this.read();
					all[file] = text;
					await platform.store.write(FALLBACK_STORE, JSON.stringify(all));
				},
				async remove(file) {
					const all = await this.read();
					delete all[file];
					await platform.store.write(FALLBACK_STORE, JSON.stringify(all));
				}
			};

		/** id -> Dateiname der eigenen Themes */
		const fileOf = new Map();

		async function reload() {
			let entries = [];
			try {
				entries = await repo.list();
			} catch (err) {
				console.warn('[themes] eigene Themes nicht lesbar:', err.message);
			}
			const themes = [];
			const found = [];
			fileOf.clear();
			for (const e of entries) {
				if (e.error) {
					found.push(`${e.file}: ${e.error}`);
					continue;
				}
				const { theme, problems: p } = parseThemeFile(e.text, e.file, t);
				if (!theme) {
					found.push(...p);
					continue;
				}
				theme.origin = 'user';
				theme.file = e.file;
				fileOf.set(theme.id, e.file);
				themes.push(theme);
			}
			for (const p of found) console.warn(`[themes] ${p}`);
			problems = found;
			userIds = new Set(themes.map((th) => th.id));
			handle.update(themes);
			events.emit('change');
		}

		/** Gültige Themes, je id das zuletzt beigetragene, in Beitragsreihenfolge. */
		function all() {
			const list = ctx.contributions.get('themes').filter((th) => validateTheme(th).length === 0);
			const byId = new Map();
			for (const th of list) byId.set(th.id, th);
			const seen = new Set();
			const out = [];
			for (const th of list) {
				if (seen.has(th.id)) continue;
				seen.add(th.id);
				out.push(byId.get(th.id));
			}
			return out;
		}

		function uniqueId(base) {
			const ids = new Set(all().map((th) => th.id));
			const root = slugify(base);
			if (!ids.has(root)) return root;
			for (let n = 2; ; n++) if (!ids.has(`${root}-${n}`)) return `${root}-${n}`;
		}

		async function save(theme) {
			const problemsNow = validateTheme(theme, t);
			if (problemsNow.length) throw new Error(problemsNow.join('\n'));
			const file = fileOf.get(theme.id) || `${theme.id}.json`;
			await repo.write(file, serializeTheme(theme));
			await reload();
			return theme.id;
		}

		async function remove(id) {
			const file = fileOf.get(id);
			if (!file) return false;
			await repo.remove(file);
			await reload();
			return true;
		}

		const dialogs = () => ctx.services.get('dialogs');
		const ok = [{ id: 'ok', label: t('button.ok'), default: true }];

		async function importTheme() {
			if (!platform.hasBackend) return false;
			const paths = await platform.invoke('dialog', 'open', {
				title: t('themes.import.title'),
				filters: [{ name: t('themes.filter'), extensions: ['json'] }]
			});
			if (!paths) return false;
			const { bytes } = await platform.invoke('files', 'read', paths[0]);
			const name = paths[0].split(/[\\/]/).pop();
			const { theme, problems: p } = parseThemeFile(new TextDecoder('utf-8').decode(new Uint8Array(bytes)), name, t);
			if (!theme) {
				await dialogs().message({ title: t('themes.import.title'), text: t('themes.import.invalid', { problems: p.join('\n') }), buttons: ok });
				return false;
			}
			if (all().some((th) => th.id === theme.id)) {
				const choice = await dialogs().message({
					title: t('themes.import.title'),
					text: t('themes.import.exists', { id: theme.id }),
					buttons: [{ id: 'yes', label: t('button.yes'), default: true }, { id: 'no', label: t('button.no') }],
					cancelId: 'no'
				});
				if (choice !== 'yes') return false;
			}
			await save(theme);
			ctx.settings.set('workbench.theme', theme.id);
			return true;
		}

		async function exportTheme(id) {
			if (!platform.hasBackend) return false;
			const theme = resolveTheme(all(), id ?? ctx.settings.get('workbench.theme'));
			if (!theme) return false;
			const target = await platform.invoke('dialog', 'save', {
				title: t('themes.export.title'),
				defaultPath: `${theme.id}.json`,
				filters: [{ name: t('themes.filter'), extensions: ['json'] }]
			});
			if (!target) return false;
			// Mitgelieferte Themes tragen einen Textschlüssel als Namen — ausgeschrieben exportieren
			const text = serializeTheme({ ...theme, label: t(theme.label || theme.id) });
			await platform.invoke('files', 'write', target, new TextEncoder().encode(text));
			return target;
		}

		ctx.commands.register({ id: 'themes.import', title: 'themes.import', enabledWhen: 'platform.backend', run: importTheme });
		ctx.commands.register({ id: 'themes.export', title: 'themes.export', enabledWhen: 'platform.backend', run: exportTheme });
		ctx.commands.register({
			id: 'themes.openFolder',
			title: 'themes.openFolder',
			enabledWhen: 'platform.backend',
			run: () => platform.invoke('themes', 'openFolder')
		});
		ctx.context.set('platform.backend', platform.hasBackend);

		ctx.services.provide('themes', {
			all,
			current: () => resolveTheme(all(), ctx.settings.get('workbench.theme')),
			isUser: (id) => userIds.has(id),
			packageOf: (id) => (userIds.has(id) ? null : packageIds.get(id) ?? null),
			/** @param {Array<{ theme: any, packageId: string }>} list */
			setPackageThemes(list) {
				packageIds = new Map(list.map((e) => [e.theme.id, e.packageId]));
				packageHandle.update(list.map((e) => ({ ...e.theme, origin: 'package', package: e.packageId })));
			},
			get problems() {
				return [...problems];
			},
			save,
			remove,
			uniqueId,
			reload,
			import: importTheme,
			export: exportTheme,
			onDidChange: (fn) => events.on('change', fn)
		});
		ctx.subscriptions.add(ctx.contributions.onDidChange('themes', () => events.emit('change')));

		reload();
		if (platform.hasBackend) {
			platform.invoke('themes', 'watch').catch(() => {});
			ctx.subscriptions.add(platform.on('themes:changed', () => reload()));
		}
	}
};
