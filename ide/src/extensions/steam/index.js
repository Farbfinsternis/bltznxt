// Erweiterung "steam": das Steam-Plugin einrichten (STEAM.md, ST3).
//
// Die Befehle SteamInit, SteamSetAchievement usw. kommen aus einem Plugin, das BLTZNXT
// auf diesem Rechner mit dem Steamworks-SDK des Nutzers baut; mitliefern darf
// es Valves Dateien nicht. Der Nutzer wählt einmal den Ordner des SDK, den
// Rest macht der Dienst "steam" im Main-Prozess.
//
// Dienst "steam":
//   setup({ reason?, quiet? })     fragt nach dem SDK und baut; -> true, wenn das Plugin bereit ist.
//                                  reason: Text voran, quiet: keine Erfolgsmeldung
//   info(source)                   was da ist, siehe electron/services/steam.js
//   missing(message, source)       Text, wenn die Meldung von blitzcc am fehlenden oder zu alten
//                                  Plugin liegt, sonst null
// Befehl: steam.setup (Menü Programm)
//
// Experimentell (Nutzer 2026-12-10): Einen ganzen Weg bis Steam können wir
// ohne eigene App-ID nicht prüfen; das sagen Menü und Dialoge.

const PAGE = 'steamworksSdk'; // electron/services/shell.js
const UNKNOWN_RE = /^unknown function or command '([^']+)'/;
const MAX_OUTPUT = 12; // so viele Zeilen des Skripts zeigt der Fehlerdialog

export default {
	id: 'steam',
	dependsOn: ['toolchain'],

	messages: {
		en: {
			'steam.setup': 'Set Up Steam (experimental)...',
			'steam.setup.title': 'Set up Steam',
			'steam.setup.text':
				'The Steam commands come from a plugin. BLTZNXT builds it on this computer with your copy of the Steamworks SDK, ' +
				'version 1.65 or newer. The SDK is not part of BLTZNXT, because Valve does not allow passing it on.\n\n' +
				'Download it from Valve (you have to sign in there), unpack it and choose its folder.',
			'steam.experimental':
				'Steam support is experimental. The commands were tried with Valve\'s test app, but no game has gone through Steam with BLTZNXT yet. ' +
				'Please report what works and what does not on GitHub.',
			'steam.setup.installed': 'The Steam plugin {version} is set up.',
			'steam.setup.lastSdk': 'Last used SDK: {path}',
			'steam.setup.page': 'Download page',
			'steam.setup.choose': 'Choose folder...',
			'steam.setup.build': 'Build plugin',
			'steam.setup.folder': 'Folder of the Steamworks SDK',
			'steam.setup.building': 'Building the Steam plugin...',
			'steam.setup.done':
				'The Steam plugin {version} is ready. Every program can use the Steam commands now.\n\n' +
				'Steam must be running when you try them. There are examples in samples/steam.',
			'steam.setup.failed': 'The Steam plugin could not be built.\n\n{output}',
			'steam.setup.noSdk': 'This is not the folder of the Steamworks SDK:\n{path}\n\nThe folder of the SDK contains a folder public/steam.',
			'steam.setup.noSource': 'This installation of BLTZNXT does not contain the Steam plugin (folder sdk/steam).',
			'steam.setup.busy': 'The Steam plugin is being built already.',
			'steam.missing': '{name} is a command of the Steam plugin, and the plugin is not set up yet.',
			'steam.outdated': '{name} is a command of the Steam plugin {version}. Version {installed} is set up here; build it again.',
			'setting.steam.sdkPath': 'Folder of the Steamworks SDK, for building the Steam plugin.'
		}
	},

	contributes: (ctx) => ({
		settings: {
			'steam.sdkPath': { type: 'string', default: '', description: 'setting.steam.sdkPath' }
		},
		commands: [
			{ id: 'steam.setup', title: 'steam.setup', enabledWhen: 'toolchain.available && !steam.building', run: () => ctx.services.get('steam').setup() }
		],
		menus: [{ menu: 'program', command: 'steam.setup', group: '4_steam', order: 1 }],
		statusItems: [{ id: 'steam.status', align: 'left', priority: 11 }]
	}),

	activate(ctx) {
		const { platform, settings, context, i18n } = ctx;
		const t = i18n.t;
		const dialogs = () => ctx.services.get('dialogs');
		const options = () => ({ compilerPath: settings.get('toolchain.compilerPath') || undefined });
		const info = (source) => platform.invoke('steam', 'info', { ...options(), source: source || undefined, sdk: settings.get('steam.sdkPath') || undefined });
		const tell = (text) => dialogs().message({ title: t('steam.setup.title'), text, buttons: [{ id: 'ok', label: t('button.ok'), default: true }] });

		context.set('steam.building', false);

		async function setup({ reason = '', quiet = false } = {}) {
			if (!platform.hasBackend) return false;
			const now = await info();
			if (!now.available) {
				await tell(t('steam.setup.noSource'));
				return false;
			}
			const sdk = await askSdk(now, reason);
			return sdk ? build(sdk, now.version, quiet) : false;
		}

		/** Erklären, was gebraucht wird, und den Ordner wählen lassen. `null`: abgebrochen. */
		async function askSdk(now, reason) {
			const text = [
				reason || (now.installed ? t('steam.setup.installed', { version: now.installed.version }) : ''),
				t('steam.setup.text'),
				t('steam.experimental'),
				now.sdk ? t('steam.setup.lastSdk', { path: now.sdk }) : ''
			].filter(Boolean).join('\n\n');
			const buttons = [
				...(now.sdk ? [{ id: 'build', label: t('steam.setup.build'), default: true }] : []),
				{ id: 'choose', label: t('steam.setup.choose'), default: !now.sdk },
				{ id: 'page', label: t('steam.setup.page') },
				{ id: 'cancel', label: t('button.cancel') }
			];
			for (;;) {
				const choice = await dialogs().message({ title: t('steam.setup.title'), text, buttons, cancelId: 'cancel' });
				if (choice === 'build') return now.sdk;
				if (choice === 'page') {
					// Der Dialog bleibt: nach dem Herunterladen geht es hier weiter
					await platform.invoke('shell', 'openPage', PAGE);
				} else if (choice === 'choose') {
					const dir = await platform.invoke('dialog', 'folder', { title: t('steam.setup.folder'), defaultPath: settings.get('steam.sdkPath') || undefined });
					if (dir) return dir;
				} else {
					return null;
				}
			}
		}

		async function build(sdk, version, quiet) {
			const bar = ctx.services.tryGet('statusbar');
			context.set('steam.building', true);
			bar?.setText('steam.status', t('steam.setup.building'));
			let res;
			try {
				res = await platform.invoke('steam', 'setup', { ...options(), sdk });
			} catch (err) {
				res = { ok: false, problem: 'failed', output: String(err.message || err) };
			} finally {
				context.set('steam.building', false);
				bar?.clear('steam.status');
			}
			if (!res.ok) {
				if (res.problem === 'no-sdk') await tell(t('steam.setup.noSdk', { path: sdk }));
				else if (res.problem === 'no-source') await tell(t('steam.setup.noSource'));
				else if (res.problem === 'busy') await tell(t('steam.setup.busy'));
				else await tell(t('steam.setup.failed', { output: lastLines(res.output) }));
				return false;
			}
			settings.set('steam.sdkPath', res.sdk);
			await ctx.services.get('toolchain').refresh(); // die neuen Befehle in Farbe und Vervollständigung
			if (!quiet) await tell(t('steam.setup.done', { version }));
			return true;
		}

		/**
		 * Liegt es am Plugin, dass blitzcc einen Befehl nicht kennt? Nur für Befehle,
		 * die es im Quelltext des Plugins gibt: ein Tippfehler ist kein Anlass.
		 */
		async function missing(message, source) {
			const m = UNKNOWN_RE.exec(message || '');
			if (!m || !/^steam/i.test(m[1]) || !platform.hasBackend) return null;
			let now;
			try {
				now = await info(source);
			} catch {
				return null;
			}
			const name = now.commands.find((c) => c.toLowerCase() === m[1].toLowerCase());
			if (!name) return null;
			if (!now.installed) return t('steam.missing', { name });
			// Ein Plugin neben dem Programm geht vor; das von BLTZNXT neu zu bauen hülfe nicht
			if (now.installed.local || now.installed.version === now.version) return null;
			return t('steam.outdated', { name, version: now.version, installed: now.installed.version });
		}

		ctx.services.provide('steam', { setup, info, missing });
	}
};

/** Das Ende der Ausgabe: dort steht, woran es lag. */
function lastLines(output) {
	const lines = String(output || '').split('\n');
	return (lines.length > MAX_OUTPUT ? ['...', ...lines.slice(-MAX_OUTPUT)] : lines).join('\n');
}
