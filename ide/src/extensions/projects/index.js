// Erweiterung "projects": optionale Projekte (PLAN.md, P9).
//
// Standard bleibt "einfach loslegen": ohne Projekt ändert diese Erweiterung
// nichts. Ein Projekt ist ein Ordner mit einer `<name>.bltzprj`
// (core/project.js). Ist eines offen,
//   * baut F5/F6/F7 immer seine Hauptdatei, nicht den aktiven Reiter,
//   * gehen Icon und Versionsangaben als Schalter an blitzcc,
//   * schlägt "Programm erstellen" EXE-Name und Ordner aus dem Projekt vor,
//   * zeigt die Seitenleiste den Projektordner und der Fenstertitel den Namen,
//   * kommen beim nächsten Öffnen die Reiter wieder, die offen waren.
//
// Menü Datei: New Project..., Open Project..., Project from Current File...,
// Project Settings..., Close Project, Recent Projects.
//
// Dienst "projects":
//   current                    { file, dir, project } oder null
//   buildTarget()              was F5 bauen soll: { file, args, skipped, commandLine, steamAppId } oder null
//   executablePath(windows)    Vorschlag für "Programm erstellen"
//   gameFolder(windows)        der Spielordner: { target, exe, root, files } oder null
//   steamUpload(windows)       was der Upload zu Steam braucht (core/project.js) oder null
//   setCommandLine(text)
//   update(change)             Projekt ändern und speichern: change(project) -> neues Projekt
//   open(file), close()

import { createEmitter } from '../../core/events.js';
import { encodeFile } from '../../core/encoding.js';
import {
	PROJECT_EXTENSION, basename, createProject, dirname, executablePath, gameFolder, isProjectFile, mainPath, steamUpload,
	parseProject, projectField, projectFileName, projectSwitches, resolveIn, safeFileName, serializeProject, validateProject,
	PROJECT_PROBLEM_MESSAGES
} from '../../core/project.js';
import { mountProjectPage, PAGE_MESSAGES } from './page.js';

const RECENT_MAX = 10;
const PAGE = 'project';
const filters = (t) => [{ name: t('project.filter.project'), extensions: ['bltzprj'] }];

export default {
	id: 'projects',
	dependsOn: ['files', 'toolchain'],

	messages: {
		en: {
			'project.new': 'New Project...',
			'project.open': 'Open Project...',
			'project.fromFile': 'Project from Current File...',
			'project.close': 'Close Project',
			'project.settings': 'Project Settings...',
			'menu.recentProjects': 'Recent Projects',
			'project.title': 'Project',
			'project.new.title': 'New Project',
			'project.new.name': 'Name of the project:',
			'project.new.folder': 'Choose the folder in which the project folder is created',
			'project.new.exists': 'There is already a project in\n{dir}.\nOpen it instead?',
			'project.open.title': 'Open Project',
			'project.error.title': 'Project',
			'project.error.read': 'The project file cannot be read:\n{file}\n\n{problems}',
			'project.error.write': 'The project file cannot be saved:\n{file}\n\n{message}',
			'project.error.main': 'The main file of the project does not exist:\n{file}',
			'project.fromFile.unsaved': 'Save the file first — the project is created next to it.',
			'project.skipped': 'This compiler does not know {switches}; the project builds without it.',
			'project.template': '; {name}\n; Created with BLTZNXT\n\nGraphics 800, 600, 0, 2\nSetBuffer BackBuffer()\n\nWhile Not KeyHit(1)\n\tCls\n\tText 10, 10, "{name}"\n\tFlip\nWend\nEnd\n',
			'button.ok': 'OK',
			'button.yes': 'Yes',
			'button.no': 'No',
			'button.cancel': 'Cancel',
			'project.filter.project': 'BLTZNXT projects (*.bltzprj)',
			...PAGE_MESSAGES,
			...PROJECT_PROBLEM_MESSAGES
		}
	},

	contributes: (ctx) => {
		const ops = () => ctx.services.get('projects');
		return {
			commands: [
				{ id: 'project.new', title: 'project.new', enabledWhen: 'files.available', run: () => ops().create() },
				{ id: 'project.open', title: 'project.open', enabledWhen: 'files.available', run: () => ops().choose() },
				{ id: 'project.openPath', title: 'project.open', enabledWhen: 'files.available', run: (file) => ops().open(file) },
				{ id: 'project.fromFile', title: 'project.fromFile', enabledWhen: "files.available && document.kind == 'file' && !project.open", run: () => ops().fromCurrentFile() },
				{ id: 'project.settings', title: 'project.settings', enabledWhen: 'project.open', run: () => ops().showSettings() },
				{ id: 'project.close', title: 'project.close', enabledWhen: 'project.open', run: () => ops().close() }
			],
			menus: [
				{ menu: 'file', command: 'project.new', group: '5_project', order: 1 },
				{ menu: 'file', command: 'project.open', group: '5_project', order: 2 },
				{ menu: 'file', command: 'project.fromFile', group: '5_project', order: 3 },
				{ menu: 'file', command: 'project.settings', group: '5_project', order: 4 },
				{ menu: 'file', command: 'project.close', group: '5_project', order: 5 },
				{ menu: 'file', submenu: 'project.recent', title: 'menu.recentProjects', group: '6_recent', order: 2 }
			],
			views: [{ id: 'project.page', location: 'editor', when: `page.id == '${PAGE}'`, mount: (el) => mountProjectPage(el, ctx), remountOnLanguage: true }]
		};
	},

	activate(ctx) {
		const { platform, state, documents, i18n, context } = ctx;
		const t = (k, p) => i18n.t(k, p);
		const invoke = (...a) => platform.invoke(...a);
		const files = () => ctx.services.get('files');
		const dialogs = () => ctx.services.get('dialogs');
		const events = createEmitter();
		const ok = () => [{ id: 'ok', label: t('button.ok'), default: true }];
		const say = (text) => dialogs().message({ title: t('project.error.title'), text, buttons: ok() });

		/** @type {{ file: string, dir: string, project: any } | null} */
		let current = null;

		function sync() {
			context.set('project.open', Boolean(current));
			context.set('project.name', current ? current.project.name : '');
			events.emit('change', current);
			ctx.events.emit('project:changed', current);
		}

		// ---- Lesen und schreiben -----------------------------------------------------------------
		async function read(file) {
			const { path, bytes } = await invoke('files', 'read', file);
			const { project, problems } = parseProject(new TextDecoder('utf-8').decode(new Uint8Array(bytes)), path, t);
			if (!project) throw new Error(problems.join('\n'));
			return { file: path, dir: dirname(path), project };
		}

		async function write(file, project) {
			await invoke('files', 'write', file, new TextEncoder().encode(serializeProject(project)));
		}

		// ---- Zuletzt geöffnet ----------------------------------------------------------------------
		const recent = () => (state.get('projects.recent', []) || []).filter((p) => typeof p === 'string');
		function remember(file) {
			const lower = file.toLowerCase();
			state.set('projects.recent', [file, ...recent().filter((p) => p.toLowerCase() !== lower)].slice(0, RECENT_MAX));
		}
		const recentMenu = ctx.contributions.contribute('menus', []);
		const showRecent = () =>
			recentMenu.update(recent().map((file) => ({ menu: 'project.recent', command: 'project.openPath', title: file, args: [file] })));
		showRecent();
		ctx.subscriptions.add(state.onDidChange((e) => e.key === 'projects.recent' && showRecent()));

		// ---- Offene Reiter je Projekt merken -------------------------------------------------------
		// Beim Beenden schließt die IDE alle Reiter — das darf die Liste nicht leeren.
		let frozen = false;
		let tabTimer = null;
		const tabsKey = 'projects.tabs';
		function recordTabs() {
			tabTimer = null;
			if (!current || frozen) return;
			const open = documents.list().filter((d) => d.kind === 'file' && d.uri).map((d) => d.uri);
			const all = { ...(state.get(tabsKey, {}) || {}) };
			const key = current.file.toLowerCase();
			// Steht eine Seite (Projekteinstellungen) vorne, bleibt die zuletzt vordere Datei gemerkt
			let active = documents.active && documents.active.kind === 'file' ? documents.active.uri : null;
			if (!active && open.includes(lastFront)) active = lastFront;
			if (!active && all[key] && open.includes(all[key].active)) active = all[key].active;
			all[key] = { open, active: active || null };
			state.set(tabsKey, all);
		}
		const scheduleTabs = () => {
			clearTimeout(tabTimer);
			tabTimer = setTimeout(recordTabs, 300);
		};
		// Die zuletzt vordere Datei sofort festhalten — recordTabs läuft verzögert, und bis dahin
		// kann schon eine Seite vorne stehen.
		let lastFront = null;
		ctx.subscriptions.add(documents.on('activated', (doc) => {
			if (doc && doc.kind === 'file' && doc.uri) lastFront = doc.uri;
		}));
		for (const name of ['opened', 'closed', 'activated', 'renamed']) {
			ctx.subscriptions.add(documents.on(name, () => {
				if (name === 'opened') frozen = false;
				scheduleTabs();
			}));
		}
		ctx.subscriptions.add(platform.on('window:close-requested', () => {
			clearTimeout(tabTimer);
			recordTabs();
			frozen = true;
		}));
		ctx.subscriptions.add(() => clearTimeout(tabTimer));

		// ---- Öffnen und schließen ------------------------------------------------------------------
		async function open(file) {
			let loaded;
			try {
				loaded = await read(file);
			} catch (err) {
				await say(t('project.error.read', { file, problems: err.message }));
				return false;
			}
			if (current && current.file.toLowerCase() === loaded.file.toLowerCase()) {
				current = loaded;
				sync();
				return true;
			}
			if (current && !(await close())) return false;
			current = loaded;
			remember(loaded.file);
			sync();
			ctx.services.tryGet('explorer')?.setRoot(loaded.dir);

			// Die Reiter vom letzten Mal, sonst die Hauptdatei
			const saved = (state.get(tabsKey, {}) || {})[loaded.file.toLowerCase()];
			const main = mainPath(loaded.project, loaded.file);
			const list = saved && Array.isArray(saved.open) && saved.open.length ? saved.open : [main];
			for (const p of list) {
				if (await invoke('files', 'exists', p)) await files().openPath(p);
			}
			const front = saved && saved.active ? saved.active : main;
			const doc = documents.find(front) || documents.find(main);
			if (doc) documents.activate(doc.id);
			else if (!(await invoke('files', 'exists', main))) await say(t('project.error.main', { file: main }));
			return true;
		}

		/** @returns {Promise<boolean>} `false`: der Benutzer hat beim Schließen einer Datei abgebrochen */
		async function close() {
			if (!current) return true;
			clearTimeout(tabTimer);
			recordTabs();
			frozen = true;
			const ok = await files().closeAll();
			frozen = false;
			if (!ok) return false;
			// Auch Seiten des Projekts (Einstellungen) gehören zu den Reitern — closeAll hat sie mitgenommen
			current = null;
			sync();
			ctx.services.tryGet('explorer')?.setRoot(null);
			return true;
		}

		async function choose() {
			const paths = await invoke('dialog', 'open', { title: t('project.open.title'), filters: filters(t) });
			return paths ? open(paths[0]) : false;
		}

		// ---- Anlegen -------------------------------------------------------------------------------
		async function create() {
			const name = await dialogs().prompt({
				title: t('project.new.title'),
				label: t('project.new.name'),
				value: '',
				okLabel: t('button.ok'),
				cancelLabel: t('button.cancel')
			});
			if (!name || !name.trim()) return false;
			const parent = await invoke('dialog', 'folder', { title: t('project.new.folder'), defaultPath: state.get('files.lastDir', '') || undefined });
			if (!parent) return false;
			const dir = resolveIn(parent, safeFileName(name));
			const project = createProject({ name: name.trim() });
			const file = resolveIn(dir, projectFileName(name));
			if (await invoke('files', 'exists', file)) {
				const choice = await dialogs().message({
					title: t('project.new.title'),
					text: t('project.new.exists', { dir }),
					buttons: [{ id: 'yes', label: t('button.yes'), default: true }, { id: 'no', label: t('button.no') }],
					cancelId: 'no'
				});
				return choice === 'yes' ? open(file) : false;
			}
			try {
				await invoke('files', 'mkdir', dir);
				const main = mainPath(project, file);
				if (!(await invoke('files', 'exists', main))) {
					let encoded = encodeFile(t('project.template', { name: project.name }), 'windows-1252', '\r\n');
					if (encoded.unmappable) encoded = encodeFile(t('project.template', { name: project.name }), 'utf-8', '\r\n');
					await invoke('files', 'write', main, encoded.bytes);
				}
				await write(file, project);
			} catch (err) {
				await say(t('project.error.write', { file, message: err.message }));
				return false;
			}
			return open(file);
		}

		/** Ein bestehendes Programm zum Projekt machen: Projektdatei neben die aktive Datei. */
		async function fromCurrentFile() {
			const doc = documents.active;
			if (!doc || doc.kind !== 'file' || !doc.uri) {
				await say(t('project.fromFile.unsaved'));
				return false;
			}
			if (doc.dirty && !(await files().save({ doc }))) return false;
			const stem = basename(doc.uri).replace(/\.[^.]*$/, '');
			const file = resolveIn(dirname(doc.uri), `${safeFileName(stem)}${PROJECT_EXTENSION}`);
			if (!(await invoke('files', 'exists', file))) {
				const project = createProject({ name: stem, main: basename(doc.uri) });
				try {
					await write(file, project);
				} catch (err) {
					await say(t('project.error.write', { file, message: err.message }));
					return false;
				}
			}
			return open(file);
		}

		// ---- Ändern --------------------------------------------------------------------------------
		/** @returns {Promise<string[]>} Meldungen; leer = gespeichert */
		// Änderungen laufen nacheinander: jede baut auf dem gespeicherten Stand der vorigen auf,
		// sonst überschreiben schnell aufeinander folgende Felder einander.
		let updates = Promise.resolve();
		function update(change) {
			const run = updates.then(() => applyUpdate(change));
			updates = run.catch(() => {});
			return run;
		}
		async function applyUpdate(change) {
			if (!current) return ['no project'];
			const target = current;
			const next = change(structuredClone(target.project));
			const problems = validateProject(next, t);
			if (problems.length) return problems;
			try {
				await write(target.file, next);
			} catch (err) {
				return [err.message];
			}
			// Während des Schreibens kann das Projekt geschlossen oder ein anderes geöffnet worden
			// sein: gespeichert ist die Änderung, aber das Projekt darf nicht wieder aufleben —
			// sonst stünde es ohne Datei da (Titel mit Projekt, recordTabs scheitert an current.file).
			if (!current || current.file !== target.file) return [];
			current = { ...current, project: next };
			sync();
			return [];
		}

		function showSettings() {
			if (!current) return null;
			return documents.open({ kind: 'page', page: PAGE, label: 'project.title' });
		}

		// ---- Bauen ---------------------------------------------------------------------------------
		function supportedSwitches() {
			const info = ctx.services.tryGet('toolchain')?.info;
			return info && Array.isArray(info.switches) ? info.switches : [];
		}

		function buildTarget() {
			if (!current) return null;
			const { args, skipped } = projectSwitches(current.project, current.file, supportedSwitches());
			return {
				file: mainPath(current.project, current.file),
				args,
				skipped,
				commandLine: current.project.commandLine,
				projectName: current.project.name,
				steamAppId: projectField(current.project, 'steam.appId')
			};
		}

		ctx.services.provide('projects', {
			get current() {
				return current ? { ...current, project: structuredClone(current.project) } : null;
			},
			buildTarget,
			executablePath: (windows) => (current ? executablePath(current.project, current.file, { windows }) : null),
			gameFolder: (windows) => (current ? gameFolder(current.project, current.file, { windows }) : null),
			steamUpload: (windows) => (current ? steamUpload(current.project, current.file, { windows }) : null),
			setCommandLine: (text) => update((p) => ({ ...p, commandLine: String(text) })),
			supportedSwitches,
			update,
			open,
			close,
			choose,
			create,
			fromCurrentFile,
			showSettings,
			isProjectFile,
			onDidChange: (fn) => events.on('change', fn)
		});
		sync();
	}
};
