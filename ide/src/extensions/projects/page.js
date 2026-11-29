// Seite "Projekteinstellungen" (Reiter, Datei > Project Settings...).
//
// Jedes Feld speichert beim Verlassen ("change") in die Projektdatei; ein
// ungültiger Wert wird neben dem Feld gemeldet und nicht gespeichert.

import { relativeTo } from '../../core/project.js';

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
	{ section: 'program', key: 'commandLine', label: 'project.field.commandLine' }
];

const MESSAGES = {
	'project.page.file': 'Project file: {file}',
	'project.section.general': 'Project',
	'project.section.output': 'Executable',
	'project.section.version': 'Version information (Windows)',
	'project.section.program': 'Program',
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
	'project.steam.later': 'Steam integration comes with its own update. It will be set up here, per project.',
	'project.filter.bb': 'Blitz programs',
	'project.filter.icon': 'Icons (*.ico, *.png)'
};

const get = (obj, key) => key.split('.').reduce((o, k) => (o ? o[k] : undefined), obj);
function set(obj, key, value) {
	const parts = key.split('.');
	const last = parts.pop();
	let o = obj;
	for (const p of parts) o = o[p];
	o[last] = value;
	return obj;
}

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
	const offI18n = i18n.add({ en: MESSAGES });
	const t = (k, p) => i18n.t(k, p);
	const projects = ctx.services.get('projects');
	root.classList.add('settings-page', 'project-page');
	const body = el('div', { class: 'settings-body' });
	root.append(body);

	/** @type {Map<string, { input: HTMLInputElement, error: HTMLElement, note: HTMLElement | null, field: any }>} */
	const inputs = new Map();
	const fileLine = el('p', { class: 'settings-note' });

	async function save(field, value) {
		const c = inputs.get(field.key);
		const problems = await projects.update((p) => set(p, field.key, value));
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
		const input = el('input', { type: 'text', class: 'settings-input settings-text', spellcheck: false, 'data-project-field': field.key });
		input.addEventListener('change', () => save(field, input.value.trim()));
		const error = el('div', { class: 'settings-problems', hidden: true });
		const note = field.switch ? el('div', { class: 'settings-note project-unsupported', hidden: true }) : null;
		inputs.set(field.key, { input, error, note, field });
		sectionEl(field.section).append(
			el('div', { class: 'settings-row settings-setting' },
				el('div', { class: 'settings-setting-text' }, el('div', { class: 'settings-label', text: t(field.label) }), error, note),
				el('div', { class: 'settings-setting-control' },
					input,
					field.browse && el('button', { class: 'settings-button', type: 'button', text: t('project.browse'), onclick: () => browse(field) })))
		);
	}
	const steam = sectionEl('steam');
	steam.append(el('p', { class: 'settings-note', text: t('project.steam.later') }));

	function render() {
		const cur = projects.current;
		if (!cur) return;
		fileLine.textContent = t('project.page.file', { file: cur.file });
		const supported = new Set(projects.supportedSwitches());
		for (const { input, note, field } of inputs.values()) {
			if (document.activeElement !== input) input.value = get(cur.project, field.key) ?? '';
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
	const offs = [
		projects.onDidChange(render),
		ctx.events.on('toolchain:changed', render),
		offI18n
	];
	return () => {
		for (const off of offs) off();
		root.replaceChildren();
	};
}

// Für Tests: welche Felder die Seite hat
export const PROJECT_FIELDS = FIELDS.map((f) => f.key);
