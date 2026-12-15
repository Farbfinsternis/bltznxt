import { h } from '../../shell/dom.js';
import { formatKey } from '../../core/keybindings.js';
import { helpLocale } from './help-index.js';
import { groups } from './navigation.js';

export function welcome(ctx, open, searchBox) {
	const { t, language } = helpLocale(ctx.i18n, ctx.services.tryGet('helpIndex')?.language);
	const navText = key => t('help.nav.' + key);
	const button = (text, onclick, props = {}) => h('button', { type: 'button', text, onclick, ...props });
	if (!searchBox) {
		const label = t('help.search');
		searchBox = h('input', { type: 'search', placeholder: label, 'aria-label': label,
			onkeydown: event => {
				if (event.key === 'Enter' && searchBox.value.trim()) open('', searchBox.value.trim());
			} });
	}
	const columns = h('div', { class: 'welcome-columns' });
	for (const [group, ids] of Object.entries(groups)) {
		const column = h('section', {}, h('h2', { text: navText(group) }));
		for (const id of ids) {
			const action = button(navText(id), () => open(':' + id), { 'data-area': id });
			action.append(h('span', { text: navText(id + 'Info') }));
			column.append(action);
		}
		columns.append(column);
	}
	return h('div', { class: 'welcome-page', lang: language },
		h('div', { class: 'welcome-top' }, h('h1', { text: navText('welcome') }), searchBox),
		h('div', { class: 'welcome-start' },
			h('div', {}, h('strong', { text: navText('first') }), h('p', { text: navText('intro') })),
			button(navText('start') + '  →', () => open('@first'), { class: 'welcome-primary' })),
		columns,
		h('div', { class: 'welcome-files welcome-hint' },
			...['new','open'].map(key => button(t('file.' + key) + '  ' + formatKey(ctx.keybindings.keyFor('file.' + key) || '', t), () => ctx.commands.execute('file.' + key),
				{ disabled: key === 'open' && !ctx.platform.hasBackend }))));
}
