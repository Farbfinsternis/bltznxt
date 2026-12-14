import './help.css';
import messages from './messages.js';
import { mountHelp } from './page.js';
import { createHelpIndex } from './help-index.js';
export default {
	id: 'help',
	dependsOn: ['workbench'],
	messages,
	contributes(ctx) {
		// Keep history across language changes. The shell remounts translated views.
		const state = { entries: [{ id: '', query: '', top: 0 }], cursor: 0 };
		const index = ctx.services.provide('helpIndex', createHelpIndex(ctx.i18n));
		ctx.subscriptions.add(index.dispose);
		const open = (id, query) => {
			ctx.documents.open({ kind: 'page', page: 'help', label: 'help.title' });
			state.show?.(id, query);
		};
		return {
			commands: [
				{ id: 'help.open', title: 'help.open', run: open }
			],
			menus: [
				{ menu: 'help', command: 'help.open', group: '1_reference', order: 1 }
			],
			views: [{
				id: 'help.page', location: 'editor', when: "page.id == 'help'",
				remountOnLanguage: true, mount: el => mountHelp(el, ctx, state)
			}]
		};
	}
};
