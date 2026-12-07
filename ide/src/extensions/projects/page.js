// Seite "Projekteinstellungen" (Reiter, Datei > Project Settings...).
//
// Jedes Feld speichert beim Verlassen ("change") in die Projektdatei; ein
// ungültiger Wert wird neben dem Feld gemeldet und nicht gespeichert.

import { projectField, relativeTo, withProjectField } from '../../core/project.js';

const FIELDS = [
	{ section: 'general', key: 'name', label: 'project.field.name' },
	{ section: 'general', key: 'main', label: 'project.field.main', browse: 'bb' },
	{ section: 'output', key: 'output.name', label: 'project.field.outputName', placeholder: 'name' },
	{ section: 'output', key: 'output.dir', label: 'project.field.outputDir', browse: 'folder', placeholderKey: 'project.field.outputDir.default' },
	{ section: 'output', key: 'icon', label: 'project.field.icon', browse: 'icon', switch: '-icon' },
	{ section: 'version', key: 'version.version', label: 'project.field.version', placeholderText: '1.0.0', switch: '-version' },
	{ section: 'version', key: 'version.product', label: 'project.field.product', placeholder: 'name', switch: '-product' },
	{ section: 'version', key: 'version.company', label: 'project.field.company', switch: '-company' },
	{ section: 'version', key: 'version.copyright', label: 'project.field.copyright', placeholderText: '(c) 2026', switch: '-copyright' },
	{ section: 'program', key: 'commandLine', label: 'project.field.commandLine' },
	{ section: 'game', key: 'game.files', label: 'project.field.gameFiles', hint: 'project.field.gameFiles.hint', lines: true },
	{ section: 'game', key: 'game.dir', label: 'project.field.gameDir', hint: 'project.field.gameDir.hint', browse: 'folder', placeholderText: 'release' },
	{ section: 'steam', key: 'steam.appId', label: 'project.field.steamAppId', hint: 'project.field.steamAppId.hint' },
	{ section: 'steam', key: 'steam.depots.windows', label: 'project.field.steamDepotWindows', hint: 'project.field.steamDepot.hint' },
	{ section: 'steam', key: 'steam.depots.linux', label: 'project.field.steamDepotLinux' },
	{ section: 'steam', key: 'steam.description', label: 'project.field.steamDescription', hint: 'project.field.steamDescription.hint' },
	{ section: 'steam', key: 'steam.branch', label: 'project.field.steamBranch', hint: 'project.field.steamBranch.hint' }
];

const MAX_PREVIEW = 500; // so viele Dateien zeigt die Vorschau des Spielordners

// Eine Liste steht im Feld als Zeilen, in der Projektdatei als Array
const toText = (field, value) => (field.lines ? (value || []).join('\n') : value);
const fromText = (field, text) => (field.lines ? text.split(/\r?\n/).map((s) => s.trim()).filter(Boolean) : text.trim());

export const PAGE_MESSAGES = {
	'project.page.file': 'Project file: {file}',
	'project.section.general': 'Project',
	'project.section.output': 'Executable',
	'project.section.version': 'Version information (Windows)',
	'project.section.program': 'Program',
	'project.section.game': 'Game folder',
	'project.section.steam': 'Steam',
	'project.field.name': 'Name',
	'project.field.main': 'Main file (F5 always builds this file)',
	'project.field.outputName': 'Name of the executable',
	'project.field.outputDir': 'Folder of the executable',
	'project.field.outputDir.default': 'project folder',
	'project.field.icon': 'Icon (.ico or .png)',
	'project.field.version': 'Version',
	'project.field.product': 'Product name',
	'project.field.company': 'Company or author',
	'project.field.copyright': 'Copyright',
	'project.field.commandLine': 'Command line passed to the program',
	'project.browse': 'Choose...',
	'project.unsupported': 'The compiler in use does not support this yet ({switch}); it is ignored when building.',
	'project.field.gameFiles': 'Files the program needs',
	'project.field.gameFiles.hint':
		'Program > Create Game Folder puts them next to the program. One entry per line, relative to the main file: gfx (a folder with everything in it), ' +
		'sounds/*.ogg, **/*.png (in all folders). !gfx/raw leaves something out. Source code, project files and steam_appid.txt never go in.',
	'project.field.gameDir': 'Where the game folder is created',
	'project.field.gameDir.hint': 'In it, each system gets its own folder with the name of the program.',
	'project.game.summary': 'Files: {count} ({size})',
	'project.game.more': '... and {count} more',
	'project.game.unmatched': 'Nothing was found for: {list}',
	'project.game.error': 'The files cannot be listed: {message}',
	'project.game.refresh': 'Refresh',
	'project.field.steamAppId': 'App ID',
	'project.field.steamAppId.hint': 'The number Valve gave your game; 480 is Valve\'s test app. When you run the program from the IDE, SteamInit uses it unless the program names one, and SteamRestart does nothing.',
	'project.field.steamDepotWindows': 'Depot for Windows',
	'project.field.steamDepot.hint': 'Where the files of the game go on Steam. Only for uploading, not for trying out.',
	'project.field.steamDepotLinux': 'Depot for Linux',
	'project.field.steamDescription': 'Description of the build',
	'project.field.steamDescription.hint': 'Only you see it, in the list of builds on Valve\'s website.',
	'project.field.steamBranch': 'Beta branch',
	'project.field.steamBranch.hint': 'Empty: the build is uploaded, but no player gets it until you release it on Valve\'s website.',
	'project.steam.ready': 'The Steam plugin {version} is set up.',
	'project.steam.notReady': 'The Steam commands need a plugin, which is not set up yet.',
	'project.steam.setup': 'Set up Steam...',
	'project.filter.bb': 'Blitz programs',
	'project.filter.icon': 'Icons (*.ico, *.png)'
};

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

export function mountProjectPage(root, ctx) {
	const { i18n, platform } = ctx;
	const t = (k, p) => i18n.t(k, p);
	const projects = ctx.services.get('projects');
	root.classList.add('settings-page', 'project-page');
	const body = el('div', { class: 'settings-body' });
	root.append(body);

	/** @type {Map<string, { input: HTMLInputElement | HTMLTextAreaElement, error: HTMLElement, note: HTMLElement | null, field: any }>} */
	const inputs = new Map();
	const fileLine = el('p', { class: 'settings-note' });

	async function save(field, value) {
		const c = inputs.get(field.key);
		const problems = await projects.update((p) => withProjectField(p, field.key, value));
		c.error.textContent = problems.join(' ');
		c.error.hidden = problems.length === 0;
	}

	async function browse(field) {
		const cur = projects.current;
		if (!cur) return;
		let chosen = null;
		if (field.browse === 'folder') {
			chosen = await platform.invoke('dialog', 'folder', { title: t(field.label), defaultPath: cur.dir });
		} else {
			const filters = field.browse === 'icon'
				? [{ name: t('project.filter.icon'), extensions: ['ico', 'png'] }]
				: [{ name: t('project.filter.bb'), extensions: ['bb'] }];
			const paths = await platform.invoke('dialog', 'open', { title: t(field.label), defaultPath: cur.dir, filters });
			chosen = paths ? paths[0] : null;
		}
		if (!chosen) return;
		// Im Projektordner relativ speichern, sonst absolut
		const value = relativeTo(cur.dir, chosen);
		inputs.get(field.key).input.value = value;
		await save(field, value);
	}

	const sections = new Map();
	const sectionEl = (id) => {
		if (!sections.has(id)) {
			sections.set(id, el('section', { class: 'settings-section', 'data-section': id },
				el('h2', { class: 'settings-heading', text: t(`project.section.${id}`) })));
		}
		return sections.get(id);
	};

	for (const field of FIELDS) {
		const input = field.lines
			? el('textarea', { class: 'settings-input settings-text project-lines', rows: '6', spellcheck: false, 'data-project-field': field.key })
			: el('input', { type: 'text', class: 'settings-input settings-text', spellcheck: false, 'data-project-field': field.key });
		input.addEventListener('change', () => save(field, fromText(field, input.value)));
		const error = el('div', { class: 'settings-problems', hidden: true });
		const note = field.switch ? el('div', { class: 'settings-note project-unsupported', hidden: true }) : null;
		inputs.set(field.key, { input, error, note, field });
		sectionEl(field.section).append(
			el('div', { class: 'settings-row settings-setting' },
				el('div', { class: 'settings-setting-text' }, el('div', { class: 'settings-label', text: t(field.label) }),
					field.hint && el('div', { class: 'settings-note', text: t(field.hint) }), error, note),
				el('div', { class: 'settings-setting-control' },
					input,
					field.browse && el('button', { class: 'settings-button', type: 'button', text: t('project.browse'), onclick: () => browse(field) })))
		);
	}

	// Ist das Plugin da? Das Einrichten selbst macht die Erweiterung "steam"
	const steamText = el('div', { class: 'settings-label' });
	const steamRow = el('div', { class: 'settings-row settings-setting', 'data-steam-state': '', hidden: true },
		el('div', { class: 'settings-setting-text' }, steamText),
		el('div', { class: 'settings-setting-control' },
			el('button', { class: 'settings-button', type: 'button', text: t('project.steam.setup'), onclick: () => ctx.commands.execute('steam.setup').catch((err) => console.error(err)) })));
	sectionEl('steam').querySelector('h2').after(steamRow);
	let steamAsk = 0;
	let steamFor = null; // Programm, für das die Zeile gilt: ein Plugin daneben geht vor
	async function renderSteam() {
		const steam = platform.hasBackend ? ctx.services.tryGet('steam') : null;
		const target = projects.buildTarget();
		steamFor = target ? target.file : null;
		if (!steam || !target) return;
		const mine = ++steamAsk;
		const info = await steam.info(target.file).catch((err) => {
			console.error('[projects] Stand des Steam-Plugins unbekannt:', err);
			return null;
		});
		if (mine !== steamAsk) return;
		steamRow.hidden = !info || !info.available;
		if (steamRow.hidden) return;
		steamRow.dataset.steamState = info.installed ? 'ready' : 'missing';
		steamText.textContent = info.installed ? t('project.steam.ready', { version: info.installed.version }) : t('project.steam.notReady');
	}

	// Vorschau des Spielordners: was die Liste gerade findet
	const gameSummary = el('summary', { class: 'settings-label' });
	const gameFiles = el('pre', { class: 'project-game-files' });
	const gameProblem = el('div', { class: 'settings-problems', hidden: true });
	const gameRow = el('div', { class: 'settings-row settings-setting', 'data-game-preview': '', hidden: true },
		el('div', { class: 'settings-setting-text' }, el('details', {}, gameSummary, gameFiles), gameProblem),
		el('div', { class: 'settings-setting-control' },
			el('button', { class: 'settings-button', type: 'button', text: t('project.game.refresh'), onclick: () => renderGame() })));
	inputs.get('game.files').input.closest('.settings-setting').after(gameRow);
	let gameAsk = 0;
	let gameFor = ''; // Angaben, für die die Vorschau gilt
	const gameKey = () => JSON.stringify(projects.gameFolder(true));
	async function renderGame() {
		const game = platform.hasBackend ? ctx.services.tryGet('gameFolder') : null;
		gameFor = gameKey();
		const mine = ++gameAsk;
		let plan = null;
		let message = '';
		try {
			plan = game ? await game.preview() : null;
		} catch (err) {
			message = t('project.game.error', { message: err.message });
		}
		if (mine !== gameAsk) return;
		gameRow.hidden = !message && (!plan || !(plan.files.length || plan.unmatched.length));
		if (gameRow.hidden) return;
		const files = plan ? plan.files : [];
		gameSummary.textContent = t('project.game.summary', { count: files.length, size: game.formatBytes(plan ? plan.bytes : 0) });
		gameFiles.textContent = [
			...files.slice(0, MAX_PREVIEW).map((f) => f.path),
			...(files.length > MAX_PREVIEW ? [t('project.game.more', { count: files.length - MAX_PREVIEW })] : [])
		].join('\n');
		if (plan && plan.unmatched.length) message = t('project.game.unmatched', { list: plan.unmatched.join(', ') });
		gameProblem.textContent = message;
		gameProblem.hidden = !message;
	}

	function render() {
		const cur = projects.current;
		if (!cur) return;
		fileLine.textContent = t('project.page.file', { file: cur.file });
		const supported = new Set(projects.supportedSwitches());
		for (const { input, note, field } of inputs.values()) {
			if (document.activeElement !== input) input.value = toText(field, projectField(cur.project, field.key));
			input.placeholder = field.placeholder === 'name' ? cur.project.name
				: field.placeholderKey ? t(field.placeholderKey)
				: field.placeholderText || '';
			if (note) {
				note.hidden = supported.has(field.switch);
				note.textContent = t('project.unsupported', { switch: field.switch });
			}
		}
	}

	body.append(
		el('h2', { class: 'settings-heading', text: t('project.title') }),
		fileLine,
		...sections.values()
	);
	render();
	renderSteam();
	renderGame();
	const offs = [
		// Die Seite gibt es schon, bevor ein Projekt offen ist
		projects.onDidChange(() => {
			render();
			if ((projects.buildTarget()?.file ?? null) !== steamFor) renderSteam();
			if (gameKey() !== gameFor) renderGame();
		}),
		ctx.events.on('toolchain:changed', () => {
			render();
			renderSteam();
		})
	];
	return () => {
		for (const off of offs) off();
		root.replaceChildren();
	};
}

// Für Tests: welche Felder die Seite hat
export const PROJECT_FIELDS = FIELDS.map((f) => f.key);
