// Erweiterung "toolchain": der Compiler als Dienst.
//
// Dünne Schicht über dem Backend-Dienst "toolchain": sie reicht den Pfad aus
// den Einstellungen mit und hält den Zustand ("gefunden?") im Kontext, damit
// Menüs und Ansichten darauf reagieren können. Sie kennt den Compiler nur als
// Kommandozeile — was ein Aufruf bedeutet, steht in electron/services/toolchain.js.
//
// Später kann eine zweite Erweiterung einen anderen Dienst "toolchain" liefern
// (anderer Compiler, anderes Protokoll), solange sie dieselben Methoden bietet.
//
// Dienst "toolchain":
//   info                 letzter Stand von getInfo() (oder null)
//   refresh()            Compiler neu suchen; meldet 'toolchain:changed'
//   getInfo()            { available, path, source, version }
//   listCommands()       [{ name, signature, params }]
//   symbols()            { commands: [...], keywords: ['If', 'Then', ...] }
//   context(source)      { status, origin, commands, keywords, constants, plugins, conflicts } (H0)
//   plugins(source)      [{ name, version, dir, local, trusted, fingerprint }]
//   trustPlugin(dir)     { ok, output } - blitzcc -trust-plugin (PL9)
//   compile(file, opts)  siehe electron/services/toolchain.js
//
// Kontext: toolchain.available
// Ereignis: toolchain:changed

const NO_COMPILER = { path: null, source: 'none', available: false, version: null };

export default {
	id: 'toolchain',

	contributes: {
		settings: {
			'toolchain.compilerPath': {
				type: 'string',
				default: '',
				description: 'setting.toolchain.compilerPath'
			}
		},
		statusItems: [{ id: 'toolchain', align: 'right', priority: 10, tooltip: 'toolchain.tooltip' }]
	},

	messages: {
		en: {
			'toolchain.tooltip': 'Compiler',
			'toolchain.found': 'blitzcc {version}',
			'toolchain.foundNoVersion': 'blitzcc',
			'toolchain.missing': 'blitzcc not found',
			'setting.toolchain.compilerPath': 'Path to blitzcc. Empty: search BLITZPATH, PATH and the development folder.'
		}
	},

	activate(ctx) {
		const { platform, settings, context } = ctx;
		let info = null;

		const options = () => ({ compilerPath: settings.get('toolchain.compilerPath') || undefined });

		async function getInfo() {
			if (!platform.hasBackend) return NO_COMPILER;
			return platform.invoke('toolchain', 'getInfo', options());
		}

		async function refresh() {
			try {
				info = await getInfo();
			} catch (err) {
				console.error('[toolchain] Compiler nicht erreichbar:', err);
				info = NO_COMPILER;
			}
			context.set('toolchain.available', info.available);
			showStatus();
			ctx.events.emit('toolchain:changed', info);
			return info;
		}

		function showStatus() {
			const statusbar = ctx.services.tryGet('statusbar');
			if (statusbar && info) {
				statusbar.setText(
					'toolchain',
					info.available
						? info.version ? ctx.i18n.t('toolchain.found', { version: 'v' + info.version }) : ctx.i18n.t('toolchain.foundNoVersion')
						: ctx.i18n.t('toolchain.missing'),
					info.path || ''
				);
			}
		}
		ctx.subscriptions.add(ctx.i18n.onDidChange(showStatus));

		ctx.services.provide('toolchain', {
			get info() { return info; },
			refresh,
			getInfo,
			async listCommands() {
				if (!platform.hasBackend) return [];
				return platform.invoke('toolchain', 'listCommands', options());
			},
			/**
			 * Befehle und Schlüsselwörter (mit ihrer Schreibweise) aus `blitzcc +k`,
			 * dazu die Plugins; mit `source` auch die neben dieser Quelldatei.
			 * @param {string} [source]
			 */
			async symbols(source) {
				if (!platform.hasBackend) return { commands: [], keywords: [] };
				return platform.invoke('toolchain', 'listSymbols', { ...options(), source: source || undefined });
			},
			/**
			 * Alles zu einer Quelldatei in einem Aufruf (HELP_PLAN.md, H0):
			 * { status, origin, commands, keywords, constants, plugins, conflicts }.
			 * Die Quelle kommt aus dem Dienst "sourceContext", damit sie zum Build passt.
			 * @param {string} [source]
			 */
			async context(source) {
				if (!platform.hasBackend) {
					return { status: 'no-compiler', origin: { compiler: null, version: null, source: source || '' }, commands: [], keywords: [], constants: [], plugins: [], conflicts: [] };
				}
				return platform.invoke('toolchain', 'listContext', { ...options(), source: source || undefined });
			},
			/**
			 * Die Plugins zu einer Quelldatei, mit `local` und `trusted` (PL9).
			 * @param {string} source
			 */
			async plugins(source) {
				if (!platform.hasBackend || !source) return [];
				return platform.invoke('toolchain', 'listPlugins', { ...options(), source });
			},
			/**
			 * Ein Plugin des Projekts freigeben - nur nach Zustimmung des Nutzers.
			 * @param {string} dir
			 */
			async trustPlugin(dir) {
				if (!platform.hasBackend) return { ok: false, output: '' };
				const result = await platform.invoke('toolchain', 'trustPlugin', { ...options(), dir });
				if (result.ok) ctx.events.emit('plugins:changed');
				return result;
			},
			async compile(file, opts = {}) {
				return platform.invoke('toolchain', 'compile', file, { ...opts, ...options() });
			}
		});

		context.set('toolchain.available', false);

		// Ein anderer Compilerpfad heißt: neu suchen, Befehlsliste neu holen
		ctx.subscriptions.add(
			settings.onDidChange((e) => {
				if (e.key === 'toolchain.compilerPath') refresh();
			})
		);

		// Nicht abwarten — die Suche nach dem Compiler darf den Start nicht aufhalten.
		refresh();
	}
};
