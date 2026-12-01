// Erweiterung "packages": Community-Pakete installieren und verwalten (PLAN.md, P11).
//
// Ein Paket (`.bltzpkg`, core/packages.js) bringt Themes und/oder Sprachen.
// Installierte Pakete liegen unverändert in `<Benutzerordner>/packages/`
// (Dienst "packages" im Main-Prozess); diese Erweiterung liest sie beim Start
// und bei jeder Änderung im Ordner, meldet ihre Themes beim Dienst "themes"
// an (Vorrang: mitgeliefert < Paket < eigene Datei) und ihre Sprachen als
// Texttabellen (sie gewinnen über eingebaute derselben Sprache).
//
// Installiert wird über den Knopf auf der Einstellungsseite, durch Ziehen ins
// Fenster und über "Öffnen mit..." bzw. die Kommandozeile (Erweiterung
// "files" leitet `.bltzpkg` hierher). Vor dem Installieren kommt eine
// Rückfrage mit Name, Version, Autor, Lizenz und Inhalt.
//
// Dienst "packages":
//   list()                    [{ file, pkg, warnings, languages: [{ code, name, percent, missing }] }]
//   problems                  Meldungen zu unbrauchbaren Dateien im Paketordner
//   install(path), remove(id), reload()
//   exportTheme(themeId), exportTemplate()
//   onDidChange(fn)
// Befehle: packages.install, packages.installPath, packages.openFolder,
//          packages.exportTheme, packages.exportTemplate

import pkgJson from '../../../package.json';
import { createEmitter } from '../../core/events.js';
import {
	PACKAGE_EXTENSION, PACKAGE_PROBLEM_MESSAGES, completeness, isLanguageCode, languageTemplate, packageFileName,
	packageId, parsePackage, serializePackage, themePackage
} from '../../core/packages.js';
import messages from './messages.js';

const FILTER_EXT = PACKAGE_EXTENSION.slice(1);

export default {
	id: 'packages',
	dependsOn: ['themes', 'files'],

	messages: { en: { ...messages.en, ...PACKAGE_PROBLEM_MESSAGES } },

	activate(ctx) {
		const { platform, i18n, settings, state } = ctx;
		const t = (key, params) => i18n.t(key, params);
		const events = createEmitter();
		const dialogs = () => ctx.services.get('dialogs');
		const themes = () => ctx.services.get('themes');
		const ok = () => [{ id: 'ok', label: t('button.ok'), default: true }];

		/** @type {Array<{ file: string, pkg: any, warnings: string[], languages: any[] }>} */
		let installed = [];
		let problems = [];
		/** Abmeldungen der Sprachtabellen aus Paketen */
		let tableOffs = [];

		/** Die englische Tabelle der IDE ohne Paket-Texte: Maßstab für Platzhalter und Vollständigkeit. */
		const reference = () => i18n.table('en');

		const decode = (bytes) => new TextDecoder('utf-8').decode(new Uint8Array(bytes));

		function describeLanguages(pkg, ref) {
			return pkg.languages.map((l) => {
				const c = completeness(l.messages, ref);
				return { code: l.code, name: l.name, percent: c.percent, missing: c.missing };
			});
		}

		async function reload() {
			for (const off of tableOffs.splice(0)) off();
			let entries = [];
			if (platform.hasBackend) {
				try {
					entries = await platform.invoke('packages', 'list');
				} catch (err) {
					console.warn('[packages] Paketordner nicht lesbar:', err.message);
				}
			}
			const ref = reference();
			const list = [];
			const found = [];
			for (const e of entries) {
				if (e.error) {
					found.push(`${e.file}: ${e.error}`);
					continue;
				}
				const { pkg, problems: p, warnings } = parsePackage(e.text, { t, reference: ref });
				if (!pkg) {
					found.push(...p.map((m) => `${e.file}: ${m}`));
					continue;
				}
				list.push({ file: e.file, pkg, warnings, languages: describeLanguages(pkg, ref) });
			}
			for (const p of found) console.warn(`[packages] ${p}`);
			installed = list;
			problems = found;
			for (const { pkg } of list) {
				for (const lang of pkg.languages) tableOffs.push(i18n.add({ [lang.code]: lang.messages }));
			}
			themes().setPackageThemes(list.flatMap(({ pkg }) => pkg.themes.map((theme) => ({ theme, packageId: pkg.id }))));
			events.emit('change');
		}

		// ---- Installieren ------------------------------------------------------------------
		function summary(pkg, langs, warnings, previous) {
			const lines = [t('packages.confirm.by', { name: pkg.name, version: pkg.version, author: pkg.author })];
			if (pkg.license) lines.push(t('packages.confirm.license', { license: pkg.license }));
			if (pkg.homepage) lines.push(pkg.homepage);
			if (pkg.description) lines.push('', pkg.description);
			lines.push('', t('packages.confirm.contents'));
			for (const th of pkg.themes) lines.push(`  · ${t('packages.kind.theme')}: ${th.label}`);
			for (const l of langs) lines.push(`  · ${t('packages.kind.language')}: ${t('packages.language.percent', { name: l.name, percent: l.percent })}`);
			if (previous) lines.push('', t('packages.confirm.replaces', { version: previous.pkg.version }));
			if (warnings.length) lines.push('', t('packages.confirm.warnings'), ...warnings.map((w) => `  · ${w}`));
			return lines.join('\n');
		}

		async function installText(text) {
			const ref = reference();
			const { pkg, problems: p, warnings } = parsePackage(text, { t, reference: ref });
			if (!pkg) {
				await dialogs().message({ title: t('packages.install.title'), text: t('packages.install.invalid', { problems: p.join('\n') }), buttons: ok() });
				return false;
			}
			const previous = installed.find((e) => e.pkg.id === pkg.id) || null;
			const langs = describeLanguages(pkg, ref);
			const choice = await dialogs().message({
				title: t('packages.install.title'),
				text: summary(pkg, langs, warnings, previous),
				buttons: [{ id: 'install', label: t('packages.install.button'), default: true }, { id: 'cancel', label: t('button.cancel') }],
				cancelId: 'cancel'
			});
			if (choice !== 'install') return false;
			// Das Paket liegt so im Ordner, wie es kam (der Autor erkennt seine Datei wieder)
			if (previous && previous.file !== packageFileName(pkg.id)) await platform.invoke('packages', 'remove', previous.file);
			await platform.invoke('packages', 'write', packageFileName(pkg.id), text);
			await reload();
			await offerUse(pkg);
			return true;
		}

		/** Nach dem Installieren: das eine Theme / die eine Sprache gleich verwenden? */
		async function offerUse(pkg) {
			const buttons = [];
			if (pkg.themes.length === 1) buttons.push({ id: 'theme', label: t('packages.use.theme') });
			if (pkg.languages.length === 1 && i18n.language !== pkg.languages[0].code) buttons.push({ id: 'language', label: t('packages.use.language', { name: pkg.languages[0].name }) });
			buttons.push({ id: 'close', label: t('packages.use.close'), default: true });
			const choice = await dialogs().message({
				title: t('packages.install.title'),
				text: t('packages.install.done', { name: pkg.name }),
				buttons,
				cancelId: 'close'
			});
			if (choice === 'theme') settings.set('workbench.theme', pkg.themes[0].id);
			if (choice === 'language') settings.set('workbench.language', pkg.languages[0].code);
		}

		async function installPath(path) {
			if (!platform.hasBackend || !path) return false;
			let text;
			try {
				text = decode((await platform.invoke('files', 'read', path)).bytes);
			} catch (err) {
				await dialogs().message({ title: t('packages.install.title'), text: t('packages.install.unreadable', { path, message: err.message }), buttons: ok() });
				return false;
			}
			return installText(text);
		}

		async function chooseAndInstall() {
			if (!platform.hasBackend) return false;
			const paths = await platform.invoke('dialog', 'open', {
				title: t('packages.install.title'),
				filters: [{ name: t('packages.filter'), extensions: [FILTER_EXT] }]
			});
			if (!paths) return false;
			return installPath(paths[0]);
		}

		async function remove(id) {
			const entry = installed.find((e) => e.pkg.id === id);
			if (!entry) return false;
			const choice = await dialogs().message({
				title: t('packages.remove.title'),
				text: t('packages.remove.confirm', { name: entry.pkg.name, version: entry.pkg.version }),
				buttons: [{ id: 'yes', label: t('button.yes') }, { id: 'no', label: t('button.no'), default: true }],
				cancelId: 'no'
			});
			if (choice !== 'yes') return false;
			const themeIds = entry.pkg.themes.map((th) => th.id);
			const codes = entry.pkg.languages.map((l) => l.code);
			await platform.invoke('packages', 'remove', entry.file);
			await reload();
			// Was ausgewählt war und jetzt fehlt, fällt auf die Vorgabe zurück
			if (themeIds.includes(settings.get('workbench.theme')) && !themes().all().some((th) => th.id === settings.get('workbench.theme'))) {
				settings.reset('workbench.theme');
			}
			if (codes.includes(settings.get('workbench.language')) && !i18n.languages().includes(settings.get('workbench.language'))) {
				settings.reset('workbench.language');
			}
			return true;
		}

		// ---- Weitergeben -------------------------------------------------------------------
		async function saveAs(pkg) {
			const target = await platform.invoke('dialog', 'save', {
				title: t('packages.export.title'),
				defaultPath: packageFileName(pkg.id),
				filters: [{ name: t('packages.filter'), extensions: [FILTER_EXT] }]
			});
			if (!target) return null;
			await platform.invoke('files', 'write', target, new TextEncoder().encode(serializePackage(pkg)));
			return target;
		}

		/** Gemerkte Angaben des Autors (für das nächste Paket). */
		const remembered = () => state.get('packages.author', { author: '', license: '' });

		async function exportTheme(themeId) {
			if (!platform.hasBackend) return null;
			const svc = themes();
			const theme = themeId ? svc.all().find((th) => th.id === themeId) : svc.current();
			if (!theme) return null;
			const label = t(theme.label || theme.id);
			const values = await dialogs().form({
				title: t('packages.exportTheme.title'),
				text: t('packages.exportTheme.text'),
				fields: [
					{ id: 'name', label: t('packages.field.name'), value: label },
					{ id: 'author', label: t('packages.field.author'), value: remembered().author },
					{ id: 'version', label: t('packages.field.version'), value: '1.0.0' },
					{ id: 'license', label: t('packages.field.license'), value: remembered().license, placeholder: 'CC0-1.0' },
					{ id: 'description', label: t('packages.field.description'), value: '' }
				],
				okLabel: t('button.ok'),
				cancelLabel: t('button.cancel')
			});
			if (!values) return null;
			const missing = ['name', 'author', 'version'].filter((k) => !values[k].trim());
			if (missing.length) {
				await dialogs().message({ title: t('packages.exportTheme.title'), text: t('packages.export.missing'), buttons: ok() });
				return null;
			}
			state.set('packages.author', { author: values.author.trim(), license: values.license.trim() });
			const pkg = themePackage({ ...theme, label }, {
				id: packageId(`theme-${values.name}`),
				name: values.name.trim(),
				author: values.author.trim(),
				version: values.version.trim(),
				license: values.license.trim(),
				description: values.description.trim(),
				ide: pkgJson.version
			});
			return saveAs(pkg);
		}

		async function exportTemplate() {
			if (!platform.hasBackend) return null;
			const current = i18n.language !== 'en' ? i18n.language : '';
			const values = await dialogs().form({
				title: t('packages.template.title'),
				text: t('packages.template.text'),
				fields: [
					{ id: 'code', label: t('packages.field.code'), value: current, placeholder: 'es, pt-BR' },
					{ id: 'name', label: t('packages.field.languageName'), value: current ? (i18n.table(current)['language.name'] || '') : '', placeholder: 'Español' },
					{ id: 'author', label: t('packages.field.author'), value: remembered().author }
				],
				okLabel: t('button.ok'),
				cancelLabel: t('button.cancel')
			});
			if (!values) return null;
			const code = values.code.trim();
			if (!isLanguageCode(code) || code.toLowerCase() === 'en' || !values.name.trim()) {
				await dialogs().message({ title: t('packages.template.title'), text: t('packages.template.badCode'), buttons: ok() });
				return null;
			}
			if (values.author.trim()) state.set('packages.author', { ...remembered(), author: values.author.trim() });
			// Vorhandene Übersetzung (eingebaut oder aus Paketen) gleich mitnehmen: so geht auch Nachpflegen
			const have = i18n.languages().find((l) => l.toLowerCase() === code.toLowerCase());
			const pkg = languageTemplate({
				reference: reference(),
				code,
				name: values.name.trim(),
				existing: have ? i18n.table(have) : {},
				author: values.author.trim(),
				ide: pkgJson.version
			});
			return saveAs(pkg);
		}

		// ---- Befehle und Dienst ------------------------------------------------------------
		const backend = 'platform.backend';
		ctx.subscriptions.add(ctx.commands.register({ id: 'packages.install', title: 'packages.install', enabledWhen: backend, run: chooseAndInstall }));
		ctx.subscriptions.add(ctx.commands.register({ id: 'packages.installPath', title: 'packages.install', enabledWhen: backend, run: installPath }));
		ctx.subscriptions.add(ctx.commands.register({ id: 'packages.openFolder', title: 'packages.openFolder', enabledWhen: backend, run: () => platform.invoke('packages', 'openFolder') }));
		ctx.subscriptions.add(ctx.commands.register({ id: 'packages.exportTheme', title: 'packages.exportTheme', enabledWhen: backend, run: exportTheme }));
		ctx.subscriptions.add(ctx.commands.register({ id: 'packages.exportTemplate', title: 'packages.exportTemplate', enabledWhen: backend, run: exportTemplate }));

		ctx.services.provide('packages', {
			list: () => installed.map((e) => ({ ...e })),
			get problems() {
				return [...problems];
			},
			install: installPath,
			installText,
			remove,
			reload,
			exportTheme,
			exportTemplate,
			onDidChange: (fn) => events.on('change', fn)
		});

		reload();
		if (platform.hasBackend) {
			platform.invoke('packages', 'watch').catch(() => {});
			ctx.subscriptions.add(platform.on('packages:changed', () => reload()));
		}
		ctx.subscriptions.add(() => {
			for (const off of tableOffs.splice(0)) off();
			themes().setPackageThemes([]);
		});
	}
};
