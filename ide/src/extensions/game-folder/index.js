// Erweiterung "game-folder": der Spielordner (STEAM.md, ST5).
//
// "Spielordner erstellen" macht aus einem Projekt einen Ordner zum Weitergeben:
// das Programm mit seinen Bibliotheken, die Dateien aus der Medienliste des
// Projekts und die Lizenztexte. Vorher zeigt ein Dialog, was hineinkommt. Gebaut
// wird über "build-run", kopiert und getauscht im Main-Prozess
// (electron/services/game-folder.js).
//
// Dienst "gameFolder":
//   create({ quiet })  fragen und erstellen; -> Pfad des Ordners oder null. quiet: ohne Meldung am Ende
//                 (der Upload zu Steam macht danach weiter)
//   preview()     was hineinkäme, für die Projektseite; null ohne Projekt
//   formatBytes(n)
// Befehl: program.gameFolder (Menü Programm)

const MAX_LIST = 8; // so viele Namen zeigt ein Dialog

export default {
	id: 'game-folder',
	dependsOn: ['projects', 'build-run'],

	messages: {
		en: {
			'program.gameFolder': 'Create Game Folder...',
			'gameFolder.title': 'Create game folder',
			'gameFolder.target': 'The folder to pass on is created here:\n{target}',
			'gameFolder.content': 'It contains the program, its libraries and licenses.\nFiles from the list in the project settings: {count} ({size})',
			'gameFolder.contentEmpty':
				'It contains the program, its libraries and licenses. The project does not list any other files. ' +
				'If the program loads pictures, sounds or the like, list them in the project settings first.',
			'gameFolder.unmatched': 'Nothing was found for:\n{list}',
			'gameFolder.replace': 'The folder from last time is replaced.',
			'gameFolder.extra': 'In the old folder, these files were added or changed:\n{list}\n\nThe whole old folder goes to the trash.',
			'gameFolder.more': '... and {count} more',
			'gameFolder.create': 'Create',
			'gameFolder.settings': 'Project settings',
			'gameFolder.show': 'Show in file manager',
			'gameFolder.copying': 'Creating the game folder...',
			'gameFolder.done': 'The game folder is ready:\n{target}\n\nFiles: {count} ({size})',
			'gameFolder.noLicenses':
				'The license texts are missing, because this installation of BLTZNXT does not contain them (folder sdk/licenses). ' +
				'Do not pass the folder on without them.',
			'gameFolder.error.foreign':
				'This folder already exists, and BLTZNXT did not create it:\n{detail}\n\n' +
				'It is not touched. Move it away, or choose another place in the project settings.',
			'gameFolder.error.extra': 'While the program was being built, files were added or changed in the old folder:\n{detail}\n\nNothing was replaced. Try again.',
			'gameFolder.error.busy': 'The old folder cannot be replaced. Is the program in it still running?\n\n{detail}',
			'gameFolder.error.noProgram': 'The compiler did not create the program {detail}.',
			'gameFolder.error.write': 'The game folder could not be created.\n\n{detail}'
		}
	},

	contributes: (ctx) => ({
		commands: [
			{
				id: 'program.gameFolder',
				title: 'program.gameFolder',
				enabledWhen: 'project.open && files.available && toolchain.available && !build.compiling && !gameFolder.busy',
				run: () => ctx.services.get('gameFolder').create()
			}
		],
		menus: [{ menu: 'program', command: 'program.gameFolder', group: '1_run', order: 5 }],
		statusItems: [{ id: 'gameFolder.status', align: 'left', priority: 12 }]
	}),

	activate(ctx) {
		const { platform, settings, context, i18n } = ctx;
		const t = i18n.t;
		const dialogs = () => ctx.services.get('dialogs');
		const projects = () => ctx.services.get('projects');
		const invoke = (method, ...args) => platform.invoke('gameFolder', method, ...args);
		const ask = (text, buttons) => dialogs().message({ title: t('gameFolder.title'), text, buttons, cancelId: 'cancel' });
		const ok = () => ({ id: 'cancel', label: t('button.ok'), default: true });

		const formatBytes = (n) => {
			const [value, unit] = n >= 1e9 ? [n / 1e9, 'GB'] : n >= 1e5 ? [n / 1e6, 'MB'] : n >= 1e3 ? [n / 1e3, 'KB'] : [n, 'B'];
			return `${new Intl.NumberFormat(i18n.language, { maximumFractionDigits: 1 }).format(value)} ${unit}`;
		};

		const shortList = (names) =>
			[...names.slice(0, MAX_LIST), ...(names.length > MAX_LIST ? [t('gameFolder.more', { count: names.length - MAX_LIST })] : [])].join('\n');

		const PROBLEMS = { foreign: 'foreign', extra: 'extra', busy: 'busy', 'no-program': 'noProgram' };
		/** Einen Fehler melden; wo es hilft, mit dem Weg in die Projekteinstellungen. */
		async function tell({ problem, detail }) {
			const text = t(`gameFolder.error.${PROBLEMS[problem] || 'write'}`, { detail: problem === 'extra' ? shortList(detail.split('\n')) : detail });
			if (problem !== 'foreign') return void (await ask(text, [ok()]));
			const choice = await ask(text, [{ id: 'settings', label: t('gameFolder.settings') }, ok()]);
			if (choice === 'settings') projects().showSettings();
		}

		context.set('gameFolder.busy', false);

		/** Was der Dienst im Main-Prozess braucht; null ohne Projekt. */
		async function request() {
			if (!platform.hasBackend) return null;
			const os = (await platform.invoke('host', 'info'))?.platform;
			return projects().gameFolder(!os || os === 'win32');
		}

		async function preview() {
			const req = await request();
			return req ? invoke('plan', req) : null;
		}

		/** Zeigen, was entsteht. `false`: abgebrochen. */
		async function confirm(plan) {
			const text = [
				t('gameFolder.target', { target: plan.target }),
				plan.files.length || plan.unmatched.length
					? t('gameFolder.content', { count: plan.files.length, size: formatBytes(plan.bytes) })
					: t('gameFolder.contentEmpty'),
				plan.unmatched.length ? t('gameFolder.unmatched', { list: shortList(plan.unmatched) }) : '',
				plan.extra.length ? t('gameFolder.extra', { list: shortList(plan.extra) }) : plan.state === 'own' ? t('gameFolder.replace') : ''
			].filter(Boolean).join('\n\n');
			const choice = await ask(text, [
				{ id: 'create', label: t('gameFolder.create'), default: true },
				{ id: 'settings', label: t('gameFolder.settings') },
				{ id: 'cancel', label: t('button.cancel') }
			]);
			if (choice === 'settings') projects().showSettings();
			return choice === 'create';
		}

		async function build(req, trashOld) {
			const job = await invoke('begin', req);
			if (!job.ok) return job;
			let built = false;
			try {
				const sep = job.dir.includes('\\') ? '\\' : '/';
				built = await ctx.services.get('build').createExecutable(`${job.dir}${sep}${req.exe}`);
			} finally {
				if (!built) await invoke('abort', job.token);
			}
			if (!built) return null; // den Grund hat "build-run" schon gezeigt
			const bar = ctx.services.tryGet('statusbar');
			bar?.setText('gameFolder.status', t('gameFolder.copying'));
			try {
				return await invoke('finish', job.token, {
					compilerPath: settings.get('toolchain.compilerPath') || undefined,
					source: projects().buildTarget()?.file,
					trashOld
				});
			} finally {
				bar?.clear('gameFolder.status');
			}
		}

		async function create({ quiet = false } = {}) {
			if (context.get('gameFolder.busy')) return null;
			context.set('gameFolder.busy', true);
			try {
				const req = await request();
				if (!req) return null;
				const plan = await invoke('plan', req);
				if (plan.state === 'foreign') {
					await tell({ problem: 'foreign', detail: plan.target });
					return null;
				}
				if (!(await confirm(plan))) return null;
				const res = await build(req, plan.extra.length > 0);
				if (!res) return null;
				if (!res.ok) {
					await tell(res);
					return null;
				}
				const text = t('gameFolder.done', { count: res.count, size: formatBytes(res.bytes), target: res.target });
				ctx.services.get('build').log(text.replace(/\n+/g, ' '));
				if (quiet && res.licenses) return res.target;
				const choice = await ask(
					res.licenses ? text : `${text}\n\n${t('gameFolder.noLicenses')}`,
					[{ id: 'show', label: t('gameFolder.show') }, ok()]
				);
				if (choice === 'show') await platform.invoke('shell', 'showInFolder', res.target);
				return res.target;
			} catch (err) {
				await tell({ problem: 'write', detail: String(err.message || err) });
				return null;
			} finally {
				context.set('gameFolder.busy', false);
			}
		}

		ctx.services.provide('gameFolder', { create, preview, formatBytes });
	}
};
