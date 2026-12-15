import './help.css';
import messages from './messages.js';
import { mountHelp } from './page.js';
import { createHelpIndex } from './help-index.js';
import { createQuickHelp } from './quick.js';

export default {
	id: 'help',
	dependsOn: ['workbench'],
	messages,
	contributes(ctx) {
		// Keep history across language changes. The shell remounts translated views.
		const state = { entries: [{ id: '', query: '', top: 0 }], cursor: 0 };
		const index = ctx.services.provide('helpIndex', createHelpIndex(ctx.i18n));
		ctx.subscriptions.add(index.dispose);
		const open = (id = '', query = '') => {
			if (!state.show) state.pending = { id, query };
			ctx.documents.open({ kind: 'page', page: 'help', label: 'help.title' });
			state.show?.(id, query);
		};
		const quick = createQuickHelp(ctx, index, open);
		return {
			commands: [
				{ id: 'help.open', title: 'help.nav.welcome', run: open },
				{ id: 'help.quick', title: 'help.quick', run: quick },
				{ id: 'help.palette', title: 'help.palette', enabledWhen: 'document.active',
					run: () => ctx.services.get('editor').trigger('editor.action.quickCommand') }
			],
			keybindings: [
				{ command: 'help.quick', key: 'F1' },
				{ command: 'help.palette', key: 'Ctrl+Shift+P' }
			],
			statusItems: [{ id: 'help.quick', align: 'left', priority: 100 }],
			menus: [
				{ menu: 'help', command: 'help.open', group: '1_reference', order: 1 },
				{ menu: 'help', command: 'help.quick', group: '1_reference', order: 2 },
				{ menu: 'help', command: 'help.palette', group: '2_tools' }
			],
			views: [{
				id: 'help.page', location: 'editor', when: "page.id == 'help'",
				remountOnLanguage: true, mount: el => mountHelp(el, ctx, state)
			}]
		};
	}
};
