// Erweiterung "steam-upload": Prüfung und Upload zu Steam (STEAM.md, ST6).
//
// "Auf Steam hochladen" baut den Spielordner dieses Systems neu, prüft ihn und
// die Angaben des Projekts (jede Zeile mit Grund) und startet dann Valves
// steamcmd in einem eigenen Fenster: zuerst als Probelauf, der nichts
// hochlädt. Passwort und Steam-Guard-Code tippt der Nutzer dort ein; BLTZNXT
// merkt sich höchstens den Kontonamen (Einstellung steam.account). Prüfen,
// Skripte schreiben und starten macht der Dienst im Main-Prozess
// (electron/services/steam-upload.js).
//
// Dienst "steamUpload":
//   upload()      prüfen, fragen, starten; -> 'preview', 'upload' oder null
// Befehl: steam.upload (Menü Programm)
//
// Experimentell (Nutzer 2026-12-10): Ohne eigene App-ID ist kein Upload bis
// Steam geprüft. Die ersten Nutzer, die damit veröffentlichen, testen es.

const PAGE = 'steamworksSdk'; // electron/services/shell.js
const MARK = { ok: '✓', info: '•', warn: '!', error: '✗' };

export default {
	id: 'steam-upload',
	dependsOn: ['projects', 'game-folder', 'steam'], // steam: die Einstellung steam.sdkPath

	messages: {
		en: {
			'steam.upload': 'Upload to Steam (experimental)...',
			'steamUpload.title': 'Upload to Steam',
			'steamUpload.blocked': 'Nothing can be uploaded until the points marked ✗ are fixed.',
			'steamUpload.ready':
				'Start with a trial run: steamcmd signs in and checks the build, but uploads nothing. ' +
				'It opens its own window, where you type your password and the Steam Guard code. BLTZNXT never sees them.',
			'steamUpload.experimental':
				'Uploading is experimental: it has not been tried with a real Steam game yet. The trial run shows problems first. ' +
				'Please report how it went on GitHub.',
			'steamUpload.report': 'Report on GitHub',
			'steamUpload.preview': 'Trial run',
			'steamUpload.upload': 'Upload',
			'steamUpload.settings': 'Project settings',
			'steamUpload.choose': 'Choose folder...',
			'steamUpload.page': 'Download page',
			'steamUpload.folder': 'Folder of the Steamworks SDK',
			'steamUpload.needSdk':
				'Uploading needs steamcmd, Valve\'s tool for uploads. It is part of the Steamworks SDK (folder tools/ContentBuilder), ' +
				'which BLTZNXT may not pass on. Choose the folder of the SDK.',
			'steamUpload.noSdk': 'This is not the folder of the Steamworks SDK, or steamcmd is missing in it:\n{path}',
			'steamUpload.started':
				'steamcmd runs in its own window now. Type your password and the Steam Guard code there.\n\n' +
				'The scripts and the log of steamcmd are in:\n{dir}',
			'steamUpload.log': 'steamcmd started in its own window: {script}',
			'steamUpload.noTerminal': 'No terminal program was found for steamcmd. Run this script in a terminal:\n{script}',
			'steamUpload.failed': 'steamcmd could not be started.\n\n{detail}',
			'steamUpload.system.windows': 'Windows',
			'steamUpload.system.linux': 'Linux',
			'steamUpload.check.appId.missing': 'The project has no App ID. Enter the number Valve gave your game in the project settings.',
			'steamUpload.check.appId.test': 'App ID 480 is Valve\'s test app, nobody can upload to it. Enter the App ID of your game in the project settings.',
			'steamUpload.check.appId.ok': 'App ID {appId}',
			'steamUpload.check.source.mismatch':
				'{file}, line {line}: {command}({number}) names another App ID than the project ({appId}). ' +
				'Remove the number; then the program takes the App ID that Steam passes.',
			'steamUpload.check.source.test':
				'{file}, line {line}: {command}({number}) names Valve\'s test app. Remove the number; then the program takes the App ID that Steam passes.',
			'steamUpload.check.source.ok': 'The program names the same App ID as the project.',
			'steamUpload.check.source.none': 'The program names no App ID, so it takes the one Steam passes.',
			'steamUpload.check.depots.none': 'The project has no depot. Enter the depot IDs from Valve\'s website in the project settings.',
			'steamUpload.check.depot.none': '{system}: there is a game folder, but the project has no depot for it. It is not uploaded.',
			'steamUpload.check.folder.missing': '{system}: there is no game folder for depot {depot}. Create it on {system} and put it here:\n{path}',
			'steamUpload.check.folder.foreign': '{system}: BLTZNXT did not create this folder, so it is not uploaded:\n{path}',
			'steamUpload.check.folder.ok': '{system}: game folder from {time}, {count} files ({size}), built without debugger',
			'steamUpload.check.folder.added':
				'{system}: these files came into the game folder after it was created, perhaps saved games of a test run. ' +
				'Every player would get them. Create the game folder again.\n{list}',
			'steamUpload.check.folder.changed': '{system}: these files changed after the game folder was created:\n{list}',
			'steamUpload.check.program.missing': '{system}: the program {name} is missing in the game folder.',
			'steamUpload.check.appIdFile':
				'{system}: the game folder contains steam_appid.txt. With it, the game ignores the App ID Steam passes. Remove it and create the folder again.',
			'steamUpload.check.steamApi.ok': '{system}: the program uses the Steam plugin, and {name} is there.',
			'steamUpload.check.steamApi.missing': '{system}: the program uses the Steam plugin, but {name} is missing. Without it the game does not start.',
			'steamUpload.check.steamApi.unused': '{system}: the program does not use the Steam commands. That is allowed.',
			'steamUpload.check.licenses.missing': '{system}: the license texts are missing (folder licenses).',
			'steamUpload.check.path.quote': 'steamcmd cannot read this path, because it contains quotation marks or line breaks:\n{path}',
			'steamUpload.check.icon.missing': 'The project has no icon for the program.',
			'steamUpload.check.version.missing': 'The project has no version number. It helps to tell builds apart.',
			'steamUpload.check.branch.live': 'Uploading sets the build live on the beta branch "{branch}". Only players who choose that branch get it.',
			'steamUpload.check.branch.none': 'After uploading, players get the build only when you set it live on Valve\'s website.',
			'steamUpload.check.steamcmd.ok': 'steamcmd: {path}',
			'steamUpload.check.steamcmd.missing': 'steamcmd was not found. It is part of the Steamworks SDK.',
			'setting.steam.account':
				'Name of your Steam account, for uploading. steamcmd asks for the password itself; BLTZNXT never stores it. Empty: steamcmd asks for the name too.'
		}
	},

	contributes: (ctx) => ({
		settings: {
			'steam.account': { type: 'string', default: '', description: 'setting.steam.account' }
		},
		commands: [
			{
				id: 'steam.upload',
				title: 'steam.upload',
				enabledWhen: 'project.open && files.available && toolchain.available && !build.compiling && !gameFolder.busy && !steamUpload.busy',
				run: () => ctx.services.get('steamUpload').upload()
			}
		],
		menus: [{ menu: 'program', command: 'steam.upload', group: '4_steam', order: 2 }]
	}),

	activate(ctx) {
		const { platform, settings, context, i18n } = ctx;
		const t = i18n.t;
		const dialogs = () => ctx.services.get('dialogs');
		const projects = () => ctx.services.get('projects');
		const invoke = (method, ...args) => platform.invoke('steamUpload', method, ...args);
		const ask = (text, buttons) => dialogs().message({ title: t('steamUpload.title'), text, buttons, cancelId: 'cancel' });
		const ok = () => ({ id: 'cancel', label: t('button.ok'), default: true });
		const sdk = () => settings.get('steam.sdkPath') || undefined;

		context.set('steamUpload.busy', false);

		/** Eine Zeile der Prüfung als Text. */
		function lineText({ level, code, params }) {
			const p = { ...params };
			if (p.system) p.system = t(`steamUpload.system.${p.system}`);
			if (code === 'folder.ok') {
				p.time = new Date(p.time).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });
				p.size = ctx.services.get('gameFolder').formatBytes(p.bytes);
			}
			return `${MARK[level] || MARK.info} ${t(`steamUpload.check.${code}`, p)}`;
		}

		/** Das Ergebnis der Prüfung zeigen. -> 'preview', 'upload' oder null */
		async function show(res) {
			const text = [t('steamUpload.experimental'), res.lines.map(lineText).join('\n'), t(res.ok ? 'steamUpload.ready' : 'steamUpload.blocked')].join('\n\n');
			const settingsButton = { id: 'settings', label: t('steamUpload.settings') };
			const buttons = res.ok
				? [{ id: 'preview', label: t('steamUpload.preview'), default: true }, { id: 'upload', label: t('steamUpload.upload') }, settingsButton, { id: 'cancel', label: t('button.cancel') }]
				: [settingsButton, ok()];
			const choice = await ask(text, buttons);
			if (choice === 'settings') projects().showSettings();
			return choice === 'preview' || choice === 'upload' ? choice : null;
		}

		/** Den Ordner des SDK wählen lassen, bis steamcmd darin liegt. `false`: abgebrochen. */
		async function chooseSdk() {
			for (;;) {
				const choice = await ask(t('steamUpload.needSdk'), [
					{ id: 'choose', label: t('steamUpload.choose'), default: true },
					{ id: 'page', label: t('steamUpload.page') },
					{ id: 'cancel', label: t('button.cancel') }
				]);
				if (choice === 'page') {
					await platform.invoke('shell', 'openPage', PAGE);
					continue;
				}
				if (choice !== 'choose') return false;
				const dir = await platform.invoke('dialog', 'folder', { title: t('steamUpload.folder'), defaultPath: sdk() });
				if (!dir) continue;
				const found = await invoke('locate', dir);
				if (found) {
					settings.set('steam.sdkPath', found.sdk);
					return true;
				}
				await ask(t('steamUpload.noSdk', { path: dir }), [ok()]);
			}
		}

		async function upload() {
			if (!platform.hasBackend || context.get('steamUpload.busy')) return null;
			context.set('steamUpload.busy', true);
			try {
				const os = (await platform.invoke('host', 'info'))?.platform;
				const req = projects().steamUpload(!os || os === 'win32');
				if (!req) return null;

				// Erst die Angaben des Projekts: fehlt dort etwas, lohnt kein Bau
				let res = await invoke('check', req, { sdk: sdk() });
				if (res.lines.some((l) => l.level === 'error' && !l.params.system && l.code !== 'steamcmd.missing')) {
					await show(res);
					return null;
				}
				if (!res.steamcmd && !(await chooseSdk())) return null;

				// Hochgeladen wird ein frischer Spielordner, nie ein alter Debug-Bau
				if (req.depots.find((d) => d.system === req.system)?.depot) {
					if (!(await ctx.services.get('gameFolder').create({ quiet: true }))) return null;
				}
				res = await invoke('check', req, { sdk: sdk() });
				const choice = await show(res);
				if (!choice) return null;

				const started = await invoke('start', req, { sdk: sdk(), preview: choice === 'preview', account: settings.get('steam.account') || '' });
				if (!started.ok) {
					if (started.problem === 'no-terminal') await ask(t('steamUpload.noTerminal', { script: started.script }), [ok()]);
					else await ask(t('steamUpload.failed', { detail: started.detail }), [ok()]);
					return null;
				}
				ctx.services.tryGet('build')?.log(t('steamUpload.log', { script: started.script }));
				// Experimentell: wer es benutzt, testet es für alle; der Weg zur Rückmeldung steht gleich daneben
				if ((await ask(t('steamUpload.started', { dir: started.dir }), [{ id: 'report', label: t('steamUpload.report') }, ok()])) === 'report') {
					await platform.invoke('shell', 'openPage', 'issues');
				}
				return choice;
			} catch (err) {
				await ask(t('steamUpload.failed', { detail: String(err.message || err) }), [ok()]);
				return null;
			} finally {
				context.set('steamUpload.busy', false);
			}
		}

		ctx.services.provide('steamUpload', { upload });
	}
};
