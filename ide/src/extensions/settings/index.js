// Erweiterung "settings": die Einstellungsseite (PLAN.md, P8).
//
// Ein eigener Reiter (Seite "settings", Datei > Settings, Strg+,) mit zwei
// Teilen:
//   * Theme — Auswahl, Kopieren/Umbenennen/Löschen, Import/Export, eine
//     Vorschau mit allen Farbklassen und je Klasse ein Farbwähler. Ein
//     mitgeliefertes Theme bleibt unverändert: die erste Änderung legt eine
//     eigene Kopie an. Änderungen wirken sofort (als vorläufiger Beitrag zum
//     Punkt "themes") und werden kurz danach in die Theme-Datei geschrieben.
//   * alle übrigen Einstellungen, erzeugt aus den Schemata der Erweiterungen
//     (Typ boolean, number, string, enum) und nach Präfix gruppiert.
//
// Die Seite kennt Monaco nicht: die Vorschau kommt vom Dienst "editor"
// (`createPreview`), die Themes vom Dienst "themes".

import {
	COLOR_SECTIONS, PREVIEW_SOURCE, copyTheme, effectiveColor, groupSettings, hasStyle, isSet, normalizeHex, styleOn,
	withColor, withStyle
} from './model.js';
import { importPrefs } from './prefs-import.js';
import { FONT_STYLES } from '../../core/themes.js';

const PAGE = 'settings';
const SAVE_DELAY_MS = 400;

export default {
	id: 'settings',
	dependsOn: ['themes', 'editor'],

	messages: {
		en: {
			'settings.title': 'Settings',
			'settings.open': 'Settings...',
			'settings.nav.theme': 'Theme',
			'settings.theme.choose': 'Colour theme',
			'settings.theme.copy': 'Copy...',
			'settings.theme.rename': 'Rename...',
			'settings.theme.delete': 'Delete',
			'settings.theme.dark': 'Dark theme (light or dark menus, panels and scroll bars)',
			'settings.theme.builtin': 'Built-in theme. Changing a colour creates your own copy, the original stays as it is.',
			'settings.theme.package': 'From the package "{name}". Changing a colour creates your own copy, the package stays as it is.',
			'settings.theme.user': 'Your theme, stored as {file} in the themes folder.',
			'settings.theme.problems': 'These theme files could not be used:',
			'settings.theme.copyName': '{name} (copy)',
			'settings.theme.copyPrompt': 'Name of the new theme:',
			'settings.theme.renamePrompt': 'New name of the theme:',
			'settings.theme.deleteConfirm': 'Delete the theme "{name}"? Its file is removed from the themes folder.',
			'settings.theme.importPrefs': 'Import Blitz3D Colours...',
			'settings.prefs.title': 'Import Blitz3D colours',
			'settings.prefs.incomplete': 'The file does not contain the seven colours of the Blitz3D IDE (rgb_bkgrnd, rgb_string, ...). Please choose cfg/blitzide.prefs of a Blitz3D installation.',
			'settings.prefs.themeName': 'Blitz3D (imported)',
			'settings.theme.reset': 'Use derived colour',
			'settings.theme.derived': 'derived',
			'settings.style.bold': 'Bold',
			'settings.style.italic': 'Italic',
			'settings.style.underline': 'Underline',
			'settings.style.bold.short': 'B',
			'settings.style.italic.short': 'I',
			'settings.style.underline.short': 'U',
			'settings.section.syntax': 'Syntax',
			'settings.section.surface': 'Editor',
			'settings.section.ui': 'Interface',
			'settings.color.default': 'Default text',
			'settings.color.identifier': 'Identifiers',
			'settings.color.keyword': 'Keywords',
			'settings.color.comment': 'Comments',
			'settings.color.string': 'Strings',
			'settings.color.number': 'Numbers',
			'settings.color.command': 'Built-in commands',
			'settings.color.function': 'Your functions',
			'settings.color.type': 'Types',
			'settings.color.constant': 'Constants',
			'settings.color.label': 'Labels',
			'settings.color.operator': 'Operators and brackets',
			'settings.color.background': 'Background',
			'settings.color.cursor': 'Cursor',
			'settings.color.selection': 'Selection',
			'settings.color.lineHighlight': 'Current line',
			'settings.color.lineNumber': 'Line numbers',
			'settings.color.lineNumberActive': 'Current line number',
			'settings.color.indentGuide': 'Indent guides',
			'settings.color.--bg': 'Background',
			'settings.color.--bg-alt': 'Bars and sidebar',
			'settings.color.--bg-raised': 'Menus and dialogs',
			'settings.color.--bg-hover': 'Hover',
			'settings.color.--bg-active': 'Selected item',
			'settings.color.--border': 'Borders',
			'settings.color.--fg': 'Text',
			'settings.color.--fg-dim': 'Dimmed text',
			'settings.color.--fg-disabled': 'Disabled text',
			'settings.color.--accent': 'Accent (status bar, buttons)',
			'settings.color.--accent-fg': 'Text on accent',
			'settings.color.--danger': 'Errors',
			'settings.group.editor': 'Editor',
			'settings.group.workbench': 'Workbench',
			'settings.group.build': 'Build',
			'settings.group.files': 'Files',
			'settings.group.explorer': 'Sidebar',
			'settings.group.toolchain': 'Compiler',
			'settings.group.program': 'Program',
			'settings.group.steam': 'Steam',
			'settings.resetValue': 'Reset to default ({value})',
			'button.ok': 'OK',
			'button.yes': 'Yes',
			'button.no': 'No',
			'button.cancel': 'Cancel'
		}
	},

	contributes: (ctx) => ({
		commands: [
			{
				id: 'workbench.openSettings',
				title: 'settings.open',
				run: () => ctx.documents.open({ kind: 'page', page: PAGE, label: 'settings.title' })
			}
		],
		menus: [{ menu: 'file', command: 'workbench.openSettings', group: '8_settings' }],
		keybindings: [{ command: 'workbench.openSettings', key: 'Ctrl+,' }],
		views: [{ id: 'settings.page', location: 'editor', when: `page.id == '${PAGE}'`, mount: (el) => mountPage(el, ctx), remountOnLanguage: true }]
	})
};

// ---------------------------------------------------------------------------

/** Kleiner DOM-Helfer (die Erweiterung bringt ihren eigenen mit, wie die anderen). */
function el(tag, props, ...children) {
	const node = document.createElement(tag);
	for (const [key, value] of Object.entries(props || {})) {
		if (value === undefined || value === null || value === false) continue;
		if (key === 'class') node.className = value;
		else if (key === 'text') node.textContent = value;
		else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
		else if (key in node && typeof value !== 'string') node[key] = value;
		else node.setAttribute(key, value === true ? '' : String(value));
	}
	for (const child of children) if (child !== null && child !== undefined && child !== false) node.append(child);
	return node;
}

function mountPage(root, ctx) {
	const { settings, i18n } = ctx;
	const t = (key, params) => i18n.t(key, params);
	const themes = ctx.services.get('themes');
	const dialogs = () => ctx.services.get('dialogs');
	const offs = [];

	root.classList.add('settings-page');
	const nav = el('nav', { class: 'settings-nav' });
	const body = el('div', { class: 'settings-body' });
	root.append(nav, body);

	// ======================================================= Theme =========
	/** Vorläufiges Theme während einer Änderung — gewinnt als späterer Beitrag. */
	const draftHandle = ctx.contributions.contribute('themes', []);
	offs.push(() => draftHandle.dispose());
	let draft = null;
	let saveTimer = null;
	let saveToken = 0;

	const current = () => themes.current();
	const labelOf = (theme) => t(theme.label || theme.id);

	async function persistDraft() {
		saveTimer = null;
		if (!draft) return;
		const token = ++saveToken;
		const theme = draft;
		try {
			await themes.save(theme);
		} catch (err) {
			console.error('[settings] Theme nicht gespeichert:', err);
			return;
		}
		// Kam inzwischen keine neue Änderung, ist die Datei jetzt maßgeblich
		if (token === saveToken && draft === theme) {
			draft = null;
			draftHandle.update([]);
		}
	}

	/** Mitgeliefertes Theme? Dann zuerst eine eigene Kopie anlegen und wählen. */
	async function editable() {
		const theme = draft || current();
		if (!theme) return null;
		if (themes.isUser(theme.id)) return theme;
		const name = t('settings.theme.copyName', { name: labelOf(theme) });
		const copy = copyTheme(theme, { id: themes.uniqueId(name), label: name });
		await themes.save(copy);
		settings.set('workbench.theme', copy.id);
		return themes.current();
	}

	let editChain = Promise.resolve();
	function edit(change) {
		editChain = editChain.then(async () => {
			const theme = await editable();
			if (!theme) return;
			draft = change(theme);
			draftHandle.update([draft]);
			clearTimeout(saveTimer);
			saveTimer = setTimeout(persistDraft, SAVE_DELAY_MS);
		}).catch((err) => console.error('[settings]', err));
		return editChain;
	}
	offs.push(() => {
		// Beim Schließen der Seite nichts verlieren
		if (saveTimer) {
			clearTimeout(saveTimer);
			persistDraft();
		}
	});

	const themeSection = el('section', { class: 'settings-section', 'data-section': 'theme' });
	const themeSelect = el('select', {
		class: 'settings-input',
		'aria-label': t('settings.theme.choose'),
		onchange: () => settings.set('workbench.theme', themeSelect.value)
	});
	const btn = (key, onclick) => el('button', { class: 'settings-button', type: 'button', text: t(key), 'data-action': key, onclick });
	const renameBtn = btn('settings.theme.rename', () => renameTheme());
	const deleteBtn = btn('settings.theme.delete', () => deleteTheme());
	const darkBox = el('input', {
		type: 'checkbox',
		onchange: () => edit((th) => ({ ...th, dark: darkBox.checked }))
	});
	const note = el('p', { class: 'settings-note' });
	const problemsBox = el('div', { class: 'settings-problems' });
	const previewBox = el('div', { class: 'settings-preview' });

	async function copyCurrent() {
		const theme = current();
		const name = await dialogs().prompt({
			title: t('settings.theme.copy'),
			label: t('settings.theme.copyPrompt'),
			value: t('settings.theme.copyName', { name: labelOf(theme) }),
			okLabel: t('button.ok'),
			cancelLabel: t('button.cancel')
		});
		if (!name || !name.trim()) return;
		const copy = copyTheme(theme, { id: themes.uniqueId(name), label: name.trim() });
		await themes.save(copy);
		settings.set('workbench.theme', copy.id);
	}

	async function renameTheme() {
		const theme = current();
		if (!themes.isUser(theme.id)) return;
		const name = await dialogs().prompt({
			title: t('settings.theme.rename'),
			label: t('settings.theme.renamePrompt'),
			value: labelOf(theme),
			okLabel: t('button.ok'),
			cancelLabel: t('button.cancel')
		});
		if (!name || !name.trim()) return;
		// Die id bleibt: Einstellung und Dateiname zeigen weiter auf dasselbe Theme
		await edit((th) => ({ ...th, label: name.trim() }));
	}

	async function deleteTheme() {
		const theme = current();
		if (!themes.isUser(theme.id)) return;
		const choice = await dialogs().message({
			title: t('settings.theme.delete'),
			text: t('settings.theme.deleteConfirm', { name: labelOf(theme) }),
			buttons: [{ id: 'yes', label: t('button.yes') }, { id: 'no', label: t('button.no'), default: true }],
			cancelId: 'no'
		});
		if (choice !== 'yes') return;
		clearTimeout(saveTimer);
		saveTimer = null;
		draft = null;
		draftHandle.update([]);
		await themes.remove(theme.id);
		// Gab es darunter ein mitgeliefertes Theme gleichen Namens, gilt jetzt das
		if (!themes.all().some((th) => th.id === theme.id)) settings.reset('workbench.theme');
	}

	themeSection.append(
		el('h2', { class: 'settings-heading', text: t('settings.nav.theme') }),
		el('div', { class: 'settings-row settings-theme-row' },
			el('label', { class: 'settings-label', text: t('settings.theme.choose') }),
			themeSelect,
			btn('settings.theme.copy', () => copyCurrent()),
			renameBtn,
			deleteBtn
		),
		el('div', { class: 'settings-row settings-buttons' },
			el('button', { class: 'settings-button', type: 'button', text: t('themes.import'), onclick: () => ctx.commands.execute('themes.import'), 'data-action': 'themes.import' }),
			el('button', { class: 'settings-button', type: 'button', text: t('themes.export'), onclick: () => ctx.commands.execute('themes.export'), 'data-action': 'themes.export' }),
			ctx.commands.has('packages.exportTheme') && el('button', { class: 'settings-button', type: 'button', text: t('packages.exportTheme'), onclick: () => ctx.commands.execute('packages.exportTheme'), 'data-action': 'packages.exportTheme' }),
			el('button', { class: 'settings-button', type: 'button', text: t('themes.openFolder'), onclick: () => ctx.commands.execute('themes.openFolder'), 'data-action': 'themes.openFolder' }),
			el('button', { class: 'settings-button', type: 'button', text: t('settings.theme.importPrefs'), onclick: () => runPrefsImport(), 'data-action': 'importPrefs' })
		),
		note,
		problemsBox,
		previewBox,
		el('label', { class: 'settings-row settings-check' }, darkBox, el('span', { text: t('settings.theme.dark') }))
	);

	async function runPrefsImport() {
		const theme = await importPrefs(ctx);
		if (theme) settings.set('workbench.theme', theme.id);
	}

	// Farbzeilen: einmal gebaut, danach nur die Werte nachgeführt — ein
	// Neuaufbau mitten im Ziehen am Farbwähler würde ihn schließen.
	/** @type {Array<{ row: any, swatch: HTMLInputElement, text: HTMLInputElement, reset: HTMLButtonElement, line: HTMLElement, label: HTMLElement, styleButtons: HTMLButtonElement[] }>} */
	const colorRows = [];
	for (const section of COLOR_SECTIONS) {
		const grid = el('div', { class: 'settings-colors' });
		for (const row of section.rows) {
			const swatch = el('input', { type: 'color', class: 'settings-swatch', 'aria-label': t(`settings.color.${row.key}`) });
			const text = el('input', { type: 'text', class: 'settings-input settings-hex', spellcheck: false, 'aria-label': t(`settings.color.${row.key}`) });
			const reset = el('button', { class: 'settings-reset', type: 'button', title: t('settings.theme.reset'), text: '↺' });
			const label = el('span', { class: 'settings-color-label', text: t(`settings.color.${row.key}`) });
			// Schriftschnitt (P16): drei Schalter je Textklasse, die Beschriftung zeigt ihn gleich mit
			const styleButtons = hasStyle(row)
				? FONT_STYLES.map((style) => {
					const b = el('button', {
						class: `settings-style settings-style-${style}`,
						type: 'button',
						'data-style': style,
						'aria-pressed': 'false',
						title: t(`settings.style.${style}`),
						'aria-label': `${t(`settings.color.${row.key}`)}: ${t(`settings.style.${style}`)}`,
						text: t(`settings.style.${style}.short`)
					});
					// Umschalten am Theme, nicht am Knopf: zwei schnelle Klicks heben sich sicher auf
					b.addEventListener('click', () => edit((th) => withStyle(th, row, style, !styleOn(th, row, style))).then(updateTheme));
					return b;
				})
				: [];
			const line = el('div', { class: 'settings-color', 'data-color': row.key },
				label, swatch, text, reset,
				// Zeilen ohne Schalter halten den Platz frei, damit die Farbspalten aller Blöcke fluchten
				el('span', { class: 'settings-styles', 'aria-hidden': styleButtons.length ? null : 'true' }, ...styleButtons));
			swatch.addEventListener('input', () => {
				// Der Farbwähler kennt kein Alpha: das vorhandene behalten
				const old = effectiveColor(draft || current(), row);
				const value = swatch.value.toLowerCase() + (old && old.length === 9 ? old.slice(7) : '');
				text.value = value;
				edit((th) => withColor(th, row, value));
			});
			text.addEventListener('change', () => {
				const value = normalizeHex(text.value, { alpha: row.optional });
				if (!value) {
					updateTheme();
					return;
				}
				edit((th) => withColor(th, row, value));
			});
			reset.addEventListener('click', () => edit((th) => withColor(th, row, null)));
			grid.append(line);
			colorRows.push({ row, swatch, text, reset, line, label, styleButtons });
		}
		themeSection.append(el('h3', { class: 'settings-subheading', text: t(`settings.section.${section.id}`) }), grid);
	}

	function updateTheme() {
		const theme = draft || current();
		const all = themes.all();
		themeSelect.replaceChildren(...all.map((th) => el('option', { value: th.id, text: labelOf(th) })));
		if (!theme) return;
		themeSelect.value = theme.id;
		const user = themes.isUser(theme.id);
		renameBtn.disabled = !user;
		deleteBtn.disabled = !user;
		darkBox.checked = theme.dark !== false;
		const fromPackage = !user && typeof themes.packageOf === 'function' ? themes.packageOf(theme.id) : null;
		const packageName = fromPackage && ctx.services.tryGet('packages')?.list().find((e) => e.pkg.id === fromPackage)?.pkg.name;
		note.textContent = user
			? t('settings.theme.user', { file: theme.file || `${theme.id}.json` })
			: fromPackage ? t('settings.theme.package', { name: packageName || fromPackage }) : t('settings.theme.builtin');
		const problems = themes.problems;
		problemsBox.hidden = problems.length === 0;
		problemsBox.replaceChildren(
			el('div', { text: t('settings.theme.problems') }),
			...problems.map((p) => el('div', { class: 'settings-problem', text: p }))
		);
		for (const r of colorRows) {
			const value = effectiveColor(theme, r.row);
			const set = isSet(theme, r.row);
			if (document.activeElement !== r.swatch) r.swatch.value = value.slice(0, 7);
			if (document.activeElement !== r.text) r.text.value = value;
			r.line.classList.toggle('derived', !set);
			r.text.title = set ? '' : t('settings.theme.derived');
			r.reset.hidden = !(r.row.optional && set);
			for (const b of r.styleButtons) {
				const on = styleOn(theme, r.row, b.dataset.style);
				b.setAttribute('aria-pressed', String(on));
				r.label.classList.toggle(`is-${b.dataset.style}`, on);
			}
		}
	}

	offs.push(themes.onDidChange(updateTheme));
	offs.push(settings.onDidChange((e) => {
		if (e.key === 'workbench.theme') updateTheme();
	}));

	// Vorschau: ein kleiner Editor vom Dienst "editor"
	ctx.services.waitFor('editor').then((editor) => {
		if (disposed) return;
		disposePreview = editor.createPreview(previewBox, PREVIEW_SOURCE);
	});
	let disposePreview = null;
	let disposed = false;

	// ======================================================= Pakete ========
	// Nur wenn die Erweiterung "packages" da ist (PLAN.md, P11)
	const packagesSection = el('section', { class: 'settings-section', 'data-section': 'packages' });
	const packagesSvc = () => ctx.services.tryGet('packages');
	const packageAction = (key, command) =>
		el('button', { class: 'settings-button', type: 'button', text: t(key), 'data-action': command, onclick: () => ctx.commands.execute(command) });

	function renderPackages() {
		const svc = packagesSvc();
		packagesSection.hidden = !svc;
		if (!svc) return;
		const list = svc.list();
		const items = list.map(({ pkg, languages, warnings }) =>
			el('div', { class: 'settings-package', 'data-package': pkg.id },
				el('div', { class: 'settings-package-head' },
					el('span', { class: 'settings-package-name', text: pkg.name }),
					el('span', { class: 'settings-key', text: t('packages.item.by', { version: pkg.version, author: pkg.author }) }),
					el('button', {
						class: 'settings-button settings-package-remove',
						type: 'button',
						text: t('packages.remove'),
						'data-action': 'packages.remove',
						onclick: () => svc.remove(pkg.id)
					})),
				pkg.description && el('div', { class: 'settings-note', text: pkg.description }),
				(pkg.license || pkg.homepage) && el('div', { class: 'settings-key', text: [pkg.license && t('packages.item.license', { license: pkg.license }), pkg.homepage].filter(Boolean).join(' · ') }),
				...pkg.themes.map((th) => el('div', { class: 'settings-package-line', text: `${t('packages.kind.theme')}: ${th.label}` })),
				...languages.map((l) => el('div', { class: 'settings-package-line', 'data-language': l.code },
					`${t('packages.kind.language')}: ${t('packages.language.percent', { name: l.name, percent: l.percent })}`,
					l.missing.length ? el('span', { class: 'settings-key', text: ` — ${t('packages.item.missing', { count: l.missing.length })}` }) : null)),
				...warnings.map((w) => el('div', { class: 'settings-problem', text: w }))
			));
		const problemsNow = svc.problems;
		packagesSection.replaceChildren(
			el('h2', { class: 'settings-heading', text: t('packages.section') }),
			el('p', { class: 'settings-note', text: ctx.platform.hasBackend ? t('packages.section.text') : t('packages.noBackend') }),
			el('div', { class: 'settings-row settings-buttons' },
				packageAction('packages.install', 'packages.install'),
				packageAction('packages.openFolder', 'packages.openFolder'),
				packageAction('packages.exportTemplate', 'packages.exportTemplate')),
			...(items.length ? items : [el('p', { class: 'settings-note settings-packages-none', text: t('packages.none') })]),
			// replaceChildren schreibt null als Text: Meldungen nur, wenn es welche gibt
			...(problemsNow.length ? [el('div', { class: 'settings-problems' },
				el('div', { text: t('packages.problems') }),
				...problemsNow.map((p) => el('div', { class: 'settings-problem', text: p })))] : [])
		);
	}
	ctx.services.waitFor('packages').then((svc) => {
		if (disposed) return;
		offs.push(svc.onDidChange(() => {
			renderPackages();
			// Neue Sprachen erscheinen in der Sprachauswahl, neue Themes in der Theme-Auswahl
			renderGeneric();
			updateTheme();
		}));
		renderPackages();
		renderGeneric();
	});

	// ================================================ übrige Einstellungen ==
	const generic = el('div', { class: 'settings-generic' });
	/** @type {Map<string, { input: HTMLElement, reset: HTMLButtonElement, def: any }>} */
	let controls = new Map();

	function controlFor(key) {
		const def = settings.describe(key) || {};
		const value = settings.get(key);
		let input;
		if (typeof def.choices === 'function') {
			// Auswahl, die sich ändern kann (etwa Sprachen aus Paketen): [{ value, label }]
			const choices = def.choices();
			input = el('select', { class: 'settings-input' }, ...choices.map((c) => el('option', { value: String(c.value), text: c.label })));
			input.value = String(value);
			input.addEventListener('change', () => settings.set(key, input.value));
		} else if (Array.isArray(def.enum)) {
			// Anzeige je Wert aus "setting.<key>.<wert>", sonst der Wert selbst
			const optionText = (v) => {
				const k = `setting.${key}.${v}`;
				const text = t(k);
				return text === k ? String(v) : text;
			};
			input = el('select', { class: 'settings-input' }, ...def.enum.map((v) => el('option', { value: String(v), text: optionText(v) })));
			input.value = String(value);
			input.addEventListener('change', () => {
				const v = def.enum.find((x) => String(x) === input.value);
				settings.set(key, v);
			});
		} else if (def.type === 'boolean') {
			input = el('input', { type: 'checkbox' });
			input.checked = Boolean(value);
			input.addEventListener('change', () => settings.set(key, input.checked));
		} else if (def.type === 'number') {
			input = el('input', { type: 'number', class: 'settings-input settings-number' });
			input.value = String(value);
			input.addEventListener('change', () => {
				const n = Number(input.value);
				if (input.value.trim() === '' || !Number.isFinite(n)) input.value = String(settings.get(key));
				else settings.set(key, n);
			});
		} else if (def.type === 'string' || def.type === undefined) {
			input = el('input', { type: 'text', class: 'settings-input settings-text', spellcheck: false });
			input.value = value === undefined ? '' : String(value);
			input.addEventListener('change', () => settings.set(key, input.value));
		} else {
			// Listen und Objekte: nur anzeigen, bearbeitet wird in settings.json
			input = el('code', { class: 'settings-json', text: JSON.stringify(value) });
		}
		input.setAttribute('data-setting', key);
		const reset = el('button', {
			class: 'settings-reset',
			type: 'button',
			text: '↺',
			onclick: () => settings.reset(key)
		});
		controls.set(key, { input, reset, def });
		syncControl(key);
		return el('div', { class: 'settings-row settings-setting' },
			el('div', { class: 'settings-setting-text' },
				// description ist ein Textschlüssel; fremde Erweiterungen dürfen auch fertigen Text geben
				el('div', { class: 'settings-label', text: def.description ? t(def.description) : key }),
				el('div', { class: 'settings-key', text: key })),
			el('div', { class: 'settings-setting-control' }, input, reset));
	}

	function syncControl(key) {
		const c = controls.get(key);
		if (!c) return;
		const value = settings.get(key);
		if (document.activeElement !== c.input) {
			if (c.input.type === 'checkbox') c.input.checked = Boolean(value);
			else if (c.input.tagName === 'CODE') c.input.textContent = JSON.stringify(value);
			else c.input.value = value === undefined ? '' : String(value);
		}
		const isDefault = JSON.stringify(value) === JSON.stringify(c.def.default);
		c.reset.hidden = isDefault;
		const k = `setting.${key}.${c.def.default}`;
		const choice = typeof c.def.choices === 'function' ? c.def.choices().find((x) => x.value === c.def.default) : null;
		const shown = choice ? choice.label : Array.isArray(c.def.enum) && t(k) !== k ? t(k) : JSON.stringify(c.def.default);
		c.reset.title = t('settings.resetValue', { value: shown });
	}

	function renderGeneric() {
		controls = new Map();
		const groups = groupSettings(settings.keys());
		generic.replaceChildren(...groups.map((g) =>
			el('section', { class: 'settings-section', 'data-section': g.group },
				el('h2', { class: 'settings-heading', text: t(`settings.group.${g.group}`) === `settings.group.${g.group}` ? g.group : t(`settings.group.${g.group}`) }),
				...g.keys.map(controlFor))));
		nav.replaceChildren(
			navLink('theme', t('settings.nav.theme')),
			...(packagesSvc() ? [navLink('packages', t('packages.section'))] : []),
			...groups.map((g) => navLink(g.group, generic.querySelector(`[data-section="${g.group}"] h2`).textContent))
		);
	}

	function navLink(section, label) {
		return el('button', {
			class: 'settings-nav-item',
			type: 'button',
			text: label,
			onclick: () => body.querySelector(`[data-section="${section}"]`)?.scrollIntoView({ block: 'start' })
		});
	}

	offs.push(settings.onDidChange((e) => syncControl(e.key)));
	// Schema-Änderung (Erweiterung an/aus): neu aufbauen, gebündelt
	let schemaTimer = null;
	offs.push(settings.onDidChangeSchema(() => {
		clearTimeout(schemaTimer);
		schemaTimer = setTimeout(renderGeneric, 0);
	}));
	offs.push(() => clearTimeout(schemaTimer));

	body.append(themeSection, packagesSection, generic);
	renderPackages();
	updateTheme();
	renderGeneric();

	return () => {
		disposed = true;
		for (const off of offs.splice(0)) {
			try { off(); } catch (err) { console.error(err); }
		}
		if (disposePreview) disposePreview();
		root.replaceChildren();
	};
}
