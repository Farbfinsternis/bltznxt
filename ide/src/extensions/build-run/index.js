// Erweiterung "build-run": Programm-Menü der Original-IDE.
//
//   Run program (F5), Run program again (F6), Check for errors (F7),
//   Create Executable..., Program Command Line..., Debug Enabled?, dazu
//   Stop program (Umschalt+F5) — das Original stoppt nur im Debugger.
//
// Ablauf wie in blitzide/mainframe.cpp (MainFrame::build): geänderte Dateien
// mit Namen werden gespeichert, ein namenloser Tab geht in eine Datei im
// Temp-Ordner, blitzcc läuft mit `blitzide=1` (siehe electron/build-protocol.js),
// ein Fehler öffnet die Datei an der Stelle und wird gemeldet — hier zusätzlich
// als Marker im Editor und als Zeile im Ausgabe-Panel.
//
// Dienst "build":
//   run(), rerun(), check(), publish()   -> Promise
//   stop()
//   createExecutable(output)              das Programm des Projekts ohne Debug nach `output`;
//                                         -> Promise<boolean>, sobald es fertig ist
//   log(text)                             Zeile ins Ausgabe-Panel
//   lines                                 Zeilen des Ausgabe-Panels
//
// Kontext: build.compiling (blitzcc arbeitet), program.running (mindestens ein
// Programm läuft), build.hasLast (es gibt etwas für F6), output.hasContent,
// program.debugOn.
// Ereignisse: build:started ({ token, mode, file, scratchFile, docId, debugger }),
// build:finished ({ token, mode, ok, file }). Gibt es einen Dienst "debugger"
// und ist Debug an, läuft das Programm unter ihm.

import { icons } from './icons.js';

const OWNER = 'blitzcc'; // Absender der Marker im Editor
const basename = (p) => String(p).split(/[\\/]/).pop();
const sameFile = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();
// blitzcc: ein Plugin aus dem Projekt ist nicht freigegeben (PLUGINS.md, PL9)
const UNTRUSTED_RE = /^plugin "([^"]+)" next to the source is not trusted on this computer/;

/** Controller je Aktivierung, damit `activate` an den der `contributes`-Funktion kommt. */
const controllers = new WeakMap();

export default {
	id: 'build-run',
	dependsOn: ['files', 'toolchain', 'editor'],

	messages: {
		en: {
			'program.run': 'Run program',
			'program.rerun': 'Run program again',
			'program.check': 'Check for errors',
			'program.publish': 'Create Executable...',
			'program.commandLine': 'Program Command Line...',
			'program.debug': 'Debug Enabled?',
			'program.stop': 'Stop program',

			'program.commandLine.title': 'Program Command Line',
			'program.commandLine.label': 'Program command line:',
			'program.publish.title': 'Select executable filename',
			'output.title': 'Output',
			'build.start.run': 'Building {name}',
			'build.start.check': 'Checking {name}',
			'build.start.publish': 'Creating executable from {name}',
			'build.status.compiling': 'Compiling...',
			'build.status.elapsed': '{phase} ({seconds} s)',
			'build.done.built': 'Built in {seconds} s.',
			'build.status.running': 'Program running',
			'build.error.title': 'Compilation error',
			'build.failed.title': 'Cannot build',
			'build.done.check': 'No errors found.',
			'build.done.exit': 'blitzcc exited with code {code}.',
			'build.done.stopped': 'Program stopped.',
			'build.project.noMain': 'The main file of the project does not exist:\n{file}',
			'build.project.skipped': 'This compiler does not know {switches}; built without.',
			'build.noCompiler': 'blitzcc not found. Set the compiler path in the settings or BLITZPATH.',
			'build.filter.exe': 'Executable files (*.exe)',
			'build.trust.title': 'Plugin from the project',
			'build.trust.text':
				'The program uses the plugin "{name}"{version}, which came with the project:\n{dir}\n\n' +
				'A plugin is a program. When your program runs, the plugin can do whatever your user account can do: ' +
				'read, change and send your files. Allow it only if you know where it comes from.\n\n' +
				'BLTZNXT remembers the files as they are now (SHA-256 {fingerprint}). ' +
				'If they change, it asks again.',
			'build.trust.allow': 'Trust plugin',
			'build.trust.declined': 'Plugin "{name}" was not allowed; the program was not built.',

			'setting.program.debug': 'Compile with debugging enabled (-d).',
			'setting.program.commandLine': 'Command line passed to the program.',
			'setting.build.errorDialog': 'Show a message box when the compiler reports an error (the original IDE does).'
		}
	},

	contributes: (ctx) => {
		const controller = createController(ctx);
		controllers.set(ctx, controller);

		const ready = 'toolchain.available && !build.compiling';
		// Im Projekt baut F5 die Hauptdatei, gleich welcher Reiter vorne ist
		const canBuild = `(document.active || project.open) && files.available && ${ready}`;

		return {
			settings: {
				// Original: prg_debug (Vorgabe an)
				'program.debug': { type: 'boolean', default: true, description: 'setting.program.debug' },
				// Original: cmd_line
				'program.commandLine': { type: 'string', default: '', description: 'setting.program.commandLine' },
				'build.errorDialog': {
					type: 'boolean',
					default: true,
					description: 'setting.build.errorDialog'
				}
			},

			commands: [
				{ id: 'program.run', title: 'program.run', icon: icons.run, enabledWhen: canBuild, run: () => controller.build('run') },
				{ id: 'program.rerun', title: 'program.rerun', enabledWhen: `build.hasLast && files.available && ${ready}`, run: () => controller.rerun() },
				{ id: 'program.check', title: 'program.check', enabledWhen: canBuild, run: () => controller.build('check') },
				{ id: 'program.publish', title: 'program.publish', enabledWhen: canBuild, run: () => controller.build('publish') },
				{ id: 'program.commandLine', title: 'program.commandLine', run: () => controller.editCommandLine() },
				{
					id: 'program.debug',
					title: 'program.debug',
					run: () => ctx.settings.set('program.debug', !ctx.settings.get('program.debug'))
				},
				{ id: 'program.stop', title: 'program.stop', icon: icons.stop, enabledWhen: 'program.running', run: () => controller.stop() }
			],

			// Programm-Menü des Originals; "Stop" ist neu
			menus: [
				{ menu: 'program', command: 'program.run', group: '1_run', order: 1 },
				{ menu: 'program', command: 'program.rerun', group: '1_run', order: 2 },
				{ menu: 'program', command: 'program.check', group: '1_run', order: 3 },
				{ menu: 'program', command: 'program.publish', group: '1_run', order: 4 },
				{ menu: 'program', command: 'program.stop', group: '2_stop', order: 1 },
				{ menu: 'program', command: 'program.commandLine', group: '3_options', order: 1 },
				{ menu: 'program', command: 'program.debug', group: '3_options', order: 2, checkedWhen: 'program.debugOn' }
			],

			keybindings: [
				{ command: 'program.run', key: 'F5' },
				{ command: 'program.rerun', key: 'F6' },
				{ command: 'program.check', key: 'F7' },
				{ command: 'program.stop', key: 'Shift+F5' }
			],

			// Symbolleiste des Originals: Programm starten
			toolbar: [{ command: 'program.run', icon: icons.run, group: '4_run', order: 1 }],

			statusItems: [{ id: 'build.status', align: 'left', priority: 10 }],

			views: [
				{
					id: 'output',
					location: 'panel',
					title: 'output.title',
					order: 20,
					when: 'output.hasContent',
					mount: (el) => mountOutput(el, controller)
				}
			]
		};
	},

	activate(ctx) {
		const controller = controllers.get(ctx);
		controller.start();
		ctx.subscriptions.add(() => controller.dispose());
	}
};

// ---------------------------------------------------------------------------

function createController(ctx) {
	const { documents, settings, state, context, platform, i18n } = ctx;
	const t = i18n.t;

	/** @type {Array<{ text: string, kind: 'info' | 'error' | 'output', target?: { file: string, docId?: number, line: number, column: number } }>} */
	const lines = [];
	const listeners = new Set();
	/** @type {Map<string, object>} laufende Bauvorgänge nach token */
	const sessions = new Map();
	let programs = 0;
	let compiling = 0;
	let counter = 0;
	let offEvents = () => {};

	const files = () => ctx.services.get('files');
	const dialogs = () => ctx.services.get('dialogs');
	const statusbar = () => ctx.services.tryGet('statusbar');

	function syncContext() {
		context.set('build.compiling', compiling > 0);
		context.set('program.running', programs > 0);
		context.set('build.hasLast', Boolean(state.get('build.lastFile')));
		context.set('output.hasContent', lines.length > 0);
		context.set('program.debugOn', Boolean(settings.get('program.debug')));
	}

	function status(text) {
		const bar = statusbar();
		if (!bar) return;
		if (text) bar.setText('build.status', text);
		else bar.clear('build.status');
	}

	function addLine(line) {
		lines.push(line);
		for (const fn of listeners) fn(line);
		syncContext();
	}

	function clearOutput() {
		lines.length = 0;
		for (const fn of listeners) fn(null);
		syncContext();
	}

	// ---- Fehler zeigen ---------------------------------------------------------------
	async function jumpTo(target) {
		let doc = target.docId !== undefined ? documents.get(target.docId) : null;
		if (!doc) doc = await files().openPath(target.file);
		if (!doc) return;
		documents.activate(doc.id);
		const editor = ctx.services.tryGet('editor');
		if (editor) editor.reveal(target.line, target.column);
	}

	async function reportError(session, ev, { dialog = settings.get('build.errorDialog') } = {}) {
		const message = ev.message;
		let target = null;
		if (ev.file) {
			const isScratch = session.scratchFile && sameFile(ev.file, session.scratchFile);
			target = {
				file: isScratch ? session.doc.uri || session.doc.title : ev.file,
				docId: isScratch ? session.doc.id : undefined,
				line: ev.line,
				column: ev.column
			};
		}

		addLine({
			kind: 'error',
			text: target ? `${basename(target.file)}:${target.line}:${target.column}: ${message}` : message,
			target: target || undefined
		});
		ctx.services.tryGet('panel')?.show('output');

		// Datei öffnen, Cursor setzen, Marker — wie im Original springt die IDE an die Stelle
		if (target) {
			let doc = target.docId !== undefined ? documents.get(target.docId) : documents.find(target.file);
			if (!doc) doc = await files().openPath(ev.file);
			if (doc) {
				target.docId = doc.id;
				documents.activate(doc.id);
				const editor = ctx.services.tryGet('editor');
				if (editor) {
					editor.setDiagnostics(doc.id, OWNER, [
						{ line: ev.line, column: ev.column, endLine: ev.endLine, endColumn: ev.endColumn, severity: 'error', message }
					]);
					editor.reveal(ev.line, ev.column);
				}
			}
		}

		if (dialog) {
			await dialogs().message({
				title: t('build.error.title'),
				text: message,
				buttons: [{ id: 'ok', label: t('button.ok'), default: true }]
			});
		}
	}

	// ---- Ereignisse von blitzcc -----------------------------------------------------------
	async function onEvent(ev) {
		const session = sessions.get(ev.token);
		if (!session) return;

		switch (ev.type) {
			case 'progress':
				addLine({ kind: 'info', text: ev.text });
				session.phase = ev.text;
				showPhase(session);
				break;

			case 'error': {
				session.failed = true;
				// Kein Fehler im Programm: nach dem Ende fragt die IDE, ob das
				// Plugin freigegeben werden soll (askTrust)
				const m = UNTRUSTED_RE.exec(ev.message || '');
				if (m) {
					session.untrusted = m[1];
					addLine({ kind: 'error', text: ev.message });
					break;
				}
				// Ein Befehl des Steam-Plugins, das fehlt oder zu alt ist: die Stelle
				// zeigen wie jeden Fehler, aber statt der Meldung das Einrichten anbieten
				const steam = (await ctx.services.tryGet('steam')?.missing(ev.message, session.file)) || null;
				if (!steam) {
					await reportError(session, ev);
					break;
				}
				await reportError(session, ev, { dialog: false });
				addLine({ kind: 'info', text: steam });
				if (settings.get('build.errorDialog')) session.steam = steam;
				break;
			}

			case 'running':
				addLine({ kind: 'info', text: t('build.done.built', { seconds: seconds(session) }) });
				addLine({ kind: 'info', text: 'Executing...' });
				session.running = true;
				programs++;
				endCompiling(session);
				status(t('build.status.running'));
				break;

			case 'output':
				addLine({ kind: 'output', text: ev.text });
				break;

			case 'failed':
				endCompiling(session);
				sessions.delete(ev.token);
				addLine({ kind: 'error', text: ev.message });
				status('');
				await dialogs().message({
					title: t('build.failed.title'),
					text: ev.message,
					buttons: [{ id: 'ok', label: t('button.ok'), default: true }]
				});
				finished(session, false);
				session.request.done?.(false);
				break;

			case 'exit': {
				endCompiling(session);
				sessions.delete(ev.token);
				if (session.running) programs = Math.max(0, programs - 1);
				const ok = !session.failed && ev.code === 0;
				if (ok && session.mode === 'check') addLine({ kind: 'info', text: t('build.done.check') });
				else if (ok && session.mode === 'publish') addLine({ kind: 'info', text: t('build.done.built', { seconds: seconds(session) }) });
				else if (!ok && !session.failed && !session.stopped) addLine({ kind: 'error', text: t('build.done.exit', { code: ev.code }) });
				if (session.stopped) addLine({ kind: 'info', text: t('build.done.stopped') });
				// Der Text der Statuszeile gilt nur für das jüngste, noch laufende Programm
				if (programs === 0) status('');
				finished(session, ok);
				let again = false;
				if (session.untrusted) again = await askTrust(session);
				else if (session.steam && (await ctx.services.get('steam').setup({ reason: session.steam, quiet: true }))) again = await startBuild(session.request);
				if (!again) session.request.done?.(ok); // sonst meldet sich der neue Lauf
				break;
			}
		}
		syncContext();
	}

	/**
	 * Ein Plugin, das mit dem Projekt kam, ist nicht freigegeben (PL9): zeigen,
	 * was es ist und woher, und nur mit ausdrücklicher Zustimmung freigeben
	 * und neu bauen. Abbrechen ist die Vorgabe.
	 * @returns {Promise<boolean>} `true`: ein neuer Lauf ist unterwegs
	 */
	async function askTrust(session) {
		const toolchain = ctx.services.get('toolchain');
		const list = await toolchain.plugins(session.file);
		const want = session.untrusted.toLowerCase();
		const p = list.find((x) => x.name.toLowerCase() === want && x.local && !x.trusted);
		if (!p) return false; // die Meldung von blitzcc steht schon in der Ausgabe
		const choice = await dialogs().message({
			title: t('build.trust.title'),
			text: t('build.trust.text', { name: p.name, version: p.version ? ` ${p.version}` : '', dir: p.dir, fingerprint: p.fingerprint }),
			buttons: [{ id: 'trust', label: t('build.trust.allow') }, { id: 'cancel', label: t('button.cancel'), default: true }],
			cancelId: 'cancel'
		});
		if (choice !== 'trust') {
			addLine({ kind: 'info', text: t('build.trust.declined', { name: p.name }) });
			return false;
		}
		const res = await toolchain.trustPlugin(p.dir);
		if (!res.ok) {
			await dialogs().message({ title: t('build.failed.title'), text: res.output, buttons: [{ id: 'ok', label: t('button.ok'), default: true }] });
			return false;
		}
		return startBuild(session.request);
	}

	function endCompiling(session) {
		if (session.compiling) {
			session.compiling = false;
			compiling = Math.max(0, compiling - 1);
			if (session.timer) clearInterval(session.timer);
			session.timer = null;
		}
	}

	/** Sekunden seit dem Start, eine Nachkommastelle. */
	const seconds = (session) => ((Date.now() - session.startedAt) / 1000).toFixed(1);

	/**
	 * Statuszeile: die jetzige Phase, dazu die verstrichene Zeit. Der g++-Lauf
	 * gibt sonst lange kein Lebenszeichen von sich.
	 */
	function showPhase(session) {
		const elapsed = Math.floor((Date.now() - session.startedAt) / 1000);
		const phase = session.phase || t('build.status.compiling');
		status(elapsed >= 1 ? t('build.status.elapsed', { phase, seconds: elapsed }) : phase);
	}

	function finished(session, ok) {
		ctx.events.emit('build:finished', { token: session.token, mode: session.mode, ok, file: session.file });
		syncContext();
	}

	// ---- Bauen ----------------------------------------------------------------------------------
	/**
	 * @param {'run' | 'check' | 'publish'} mode
	 * @param {{ doc?: object }} [opts]
	 * @returns {Promise<boolean>} `true`: der Vorgang wurde gestartet
	 */
	async function build(mode, { doc = documents.active } = {}) {
		// Ein offenes Projekt bestimmt, was gebaut wird (PLAN.md, P9)
		const target = ctx.services.tryGet('projects')?.buildTarget() ?? null;
		if (target) return buildProject(mode, target);
		if (!doc || doc.kind === 'page') return false;
		if (!(await files().saveNamed())) return false;

		let output;
		if (mode === 'publish') {
			const exe = await askExecutable(doc);
			if (!exe) return false;
			output = exe;
		}

		let file = doc.uri;
		let scratchFile = null;
		try {
			if (!file) file = scratchFile = await files().writeScratch(doc);
		} catch (err) {
			await dialogs().message({ title: t('build.failed.title'), text: String(err.message || err), buttons: [{ id: 'ok', label: t('button.ok'), default: true }] });
			return false;
		}
		if (doc.uri) state.set('build.lastFile', doc.uri);
		return startBuild({ mode, doc, file, scratchFile, output, name: doc.uri ? basename(doc.uri) : doc.title, switches: [], commandLine: settings.get('program.commandLine') });
	}

	/**
	 * Die Hauptdatei des Projekts bauen, mit den Schaltern aus der Projektdatei.
	 * `extra` (createExecutable): output, debug, done.
	 */
	async function buildProject(mode, target, extra = {}) {
		if (!(await files().saveNamed())) return false;
		if (!(await platform.invoke('files', 'exists', target.file))) {
			await dialogs().message({ title: t('build.failed.title'), text: t('build.project.noMain', { file: target.file }), buttons: [{ id: 'ok', label: t('button.ok'), default: true }] });
			return false;
		}
		let { output } = extra;
		if (mode === 'publish' && !output) {
			output = await askProjectExecutable();
			if (!output) return false;
		}
		const doc = documents.find(target.file) || { id: null, uri: target.file, title: basename(target.file) };
		state.set('build.lastFile', target.file);
		const started = await startBuild({ mode, doc, file: target.file, scratchFile: null, output, name: `${target.projectName} (${basename(target.file)})`, switches: target.args, commandLine: target.commandLine, steamAppId: target.steamAppId, debug: extra.debug, done: extra.done });
		if (started && target.skipped.length) addLine({ kind: 'info', text: t('build.project.skipped', { switches: target.skipped.join(', ') }) });
		return started;
	}

	/**
	 * Das Programm des Projekts zum Weitergeben, ohne Rückfrage nach dem Ort und
	 * immer ohne Debug. Wartet, bis es fertig ist, auch über die Freigabe eines
	 * Plugins und das Einrichten von Steam hinweg.
	 * @param {string} output
	 * @returns {Promise<boolean>}
	 */
	function createExecutable(output) {
		const target = ctx.services.tryGet('projects')?.buildTarget() ?? null;
		if (!target || compiling > 0) return Promise.resolve(false);
		return new Promise((resolve, reject) => {
			buildProject('publish', target, { output, debug: false, done: resolve }).then((started) => started || resolve(false), reject);
		});
	}

	async function startBuild(request) {
		const { mode, doc, file, scratchFile, output, name, switches, commandLine, steamAppId } = request;

		clearOutput();
		ctx.services.tryGet('editor')?.clearDiagnostics(OWNER);

		const token = `b${Date.now().toString(36)}${++counter}`;
		const session = {
			token, mode, doc, file, scratchFile,
			request, // für einen neuen Lauf nach der Freigabe eines Plugins
			untrusted: null,
			steam: null, // Grund, nach dem Ende das Einrichten von Steam anzubieten
			compiling: true, running: false, failed: false, stopped: false,
			startedAt: Date.now(), phase: '', timer: null
		};
		// Die Ausgabe zeigt vom ersten Augenblick an, was passiert
		addLine({ kind: 'info', text: t(`build.start.${mode}`, { name }) });
		ctx.services.tryGet('panel')?.show('output');
		showPhase(session);
		session.timer = setInterval(() => showPhase(session), 1000);
		if (typeof session.timer.unref === 'function') session.timer.unref(); // hält unter Node (Tests) den Prozess nicht fest
		sessions.set(token, session);
		compiling++;
		syncContext();
		const debug = request.debug ?? settings.get('program.debug');
		const withDebugger = debug && mode === 'run' && Boolean(ctx.services.tryGet('debugger'));
		ctx.events.emit('build:started', { token, mode, file, scratchFile, docId: doc.id, debugger: withDebugger });

		try {
			const result = await platform.invoke('build', 'start', {
				token,
				file,
				mode,
				debug,
				debugger: withDebugger,
				output,
				switches,
				commandLine,
				steamAppId,
				compilerPath: settings.get('toolchain.compilerPath') || undefined
			});
			if (!result.started) return false; // 'failed' ist schon unterwegs
		} catch (err) {
			endCompiling(session);
			sessions.delete(token);
			status('');
			syncContext();
			await dialogs().message({ title: t('build.failed.title'), text: String(err.message || err), buttons: [{ id: 'ok', label: t('button.ok'), default: true }] });
			return false;
		}
		return true;
	}

	// Unter Windows heißt ein Programm "spiel.exe", sonst "spiel"
	let isWindows = null;
	async function windowsHost() {
		if (isWindows === null) {
			// Ohne Auskunft (altes Backend ohne info()) wie bisher: Windows
			let os = null;
			try {
				os = (await platform.invoke('host', 'info'))?.platform ?? null;
			} catch {
				/* bleibt null */
			}
			isWindows = !os || os === 'win32';
		}
		return isWindows;
	}

	/** "Programm erstellen" im Projekt: Vorschlag aus Name und Ausgabeordner des Projekts. */
	async function askProjectExecutable() {
		const win = await windowsHost();
		const suggested = ctx.services.get('projects').executablePath(win);
		// Den Ausgabeordner des Projekts anlegen, damit der Dialog dort öffnet
		const dir = suggested.replace(/[\\/][^\\/]*$/, '');
		if (dir && dir !== suggested) await platform.invoke('files', 'mkdir', dir).catch(() => {});
		const chosen = await platform.invoke('dialog', 'save', {
			title: t('program.publish.title'),
			defaultPath: suggested,
			filters: win ? [{ name: t('build.filter.exe'), extensions: ['exe'] }] : []
		});
		if (!chosen) return null;
		if (!win) return chosen;
		return /\.exe$/i.test(chosen) ? chosen : `${chosen}.exe`;
	}

	async function askExecutable(doc) {
		const base = doc.uri ? basename(doc.uri).replace(/\.[^.]*$/, '') : 'untitled';
		const dir = doc.uri ? String(doc.uri).replace(/[\\/][^\\/]*$/, '') : state.get('files.lastDir', '');
		const sep = dir.includes('\\') ? '\\' : '/';
		const win = await windowsHost();
		const name = win ? `${base}.exe` : base;
		const chosen = await platform.invoke('dialog', 'save', {
			title: t('program.publish.title'),
			defaultPath: dir ? `${dir}${sep}${name}` : name,
			filters: win ? [{ name: t('build.filter.exe'), extensions: ['exe'] }] : []
		});
		if (!chosen) return null;
		if (!win) return chosen;
		return /\.exe$/i.test(chosen) ? chosen : `${chosen}.exe`;
	}

	/** F6: die zuletzt gebaute Datei öffnen und starten. */
	async function rerun() {
		const last = state.get('build.lastFile');
		if (!last) return false;
		const doc = await files().openPath(last);
		return doc ? build('run', { doc }) : false;
	}

	async function editCommandLine() {
		// Im Projekt gehört die Kommandozeile dem Projekt
		const projects = ctx.services.tryGet('projects');
		const project = projects && projects.current;
		const value = await dialogs().prompt({
			title: t('program.commandLine.title'),
			label: t('program.commandLine.label'),
			value: project ? project.project.commandLine : settings.get('program.commandLine'),
			okLabel: t('button.ok'),
			cancelLabel: t('button.cancel')
		});
		if (value === null) return;
		if (project) await projects.setCommandLine(value);
		else settings.set('program.commandLine', value);
	}

	async function stopPrograms() {
		for (const session of sessions.values()) session.stopped = true;
		await platform.invoke('build', 'stop');
	}

	function start() {
		syncContext();
		// Ereignisse der Reihe nach verarbeiten: während eines Fehlerdialogs darf
		// das folgende "exit" nicht überholen.
		let queue = Promise.resolve();
		offEvents = platform.on('build:event', (ev) => {
			queue = queue
				.then(() => onEvent(ev))
				.catch((err) => console.error('[build-run] Ereignis nicht verarbeitet:', err));
		});
		ctx.subscriptions.add(settings.onDidChange((e) => e.key === 'program.debug' && syncContext()));
		ctx.subscriptions.add(state.onDidChange((e) => e.key === 'build.lastFile' && syncContext()));
		// Sprachwechsel, während ein Programm läuft: "Program running" neu (die
		// Phasen beim Übersetzen kommen vom Compiler und erneuern sich selbst)
		ctx.subscriptions.add(i18n.onDidChange(() => {
			if (programs > 0 && compiling === 0) status(t('build.status.running'));
		}));
		ctx.services.provide('build', {
			run: () => build('run'),
			check: () => build('check'),
			publish: () => build('publish'),
			rerun,
			stop: stopPrograms,
			createExecutable,
			log: (text) => addLine({ kind: 'info', text }),
			get lines() { return lines; }
		});
	}

	return {
		start,
		dispose: () => {
			offEvents();
			for (const session of sessions.values()) if (session.timer) clearInterval(session.timer);
		},
		build,
		rerun,
		editCommandLine,
		stop: stopPrograms,
		lines,
		jumpTo,
		onLine: (fn) => {
			listeners.add(fn);
			return () => listeners.delete(fn);
		}
	};
}

// ---------------------------------------------------------------------------
// Ausgabe-Panel
// ---------------------------------------------------------------------------

function mountOutput(el, controller) {
	el.classList.add('output');
	const list = document.createElement('div');
	list.className = 'output-list';
	list.setAttribute('role', 'log');
	el.append(list);

	function row(line) {
		const div = document.createElement('div');
		div.className = `output-line output-${line.kind}` + (line.target ? ' link' : '');
		div.textContent = line.text;
		if (line.target) div.addEventListener('click', () => controller.jumpTo(line.target));
		return div;
	}

	const toBottom = () => {
		list.scrollTop = list.scrollHeight;
	};
	// Steht man (fast) unten, läuft die Ausgabe mit; hat man nach oben gescrollt,
	// um etwas zu lesen, bleibt sie stehen. Der Zustand wird beim Scrollen
	// gemerkt, denn in einem verborgenen Reiter gibt es keine Maße.
	let follow = true;
	list.addEventListener('scroll', () => {
		if (list.clientHeight > 0) follow = list.scrollHeight - list.scrollTop - list.clientHeight < 24;
	});
	// Wird der Reiter eingeblendet oder das Panel größer, ans Ende gehen (falls man dort war)
	const observer = new ResizeObserver(() => {
		if (follow) toBottom();
	});
	observer.observe(list);

	function render() {
		list.replaceChildren(...controller.lines.map(row));
		follow = true;
		toBottom();
	}
	render();

	const off = controller.onLine((line) => {
		if (line === null) {
			list.replaceChildren();
			follow = true;
			return;
		}
		list.append(row(line));
		if (follow) toBottom();
	});

	return () => {
		observer.disconnect();
		off();
	};
}
