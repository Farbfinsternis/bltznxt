// Erweiterung "debugger": Haltepunkte, Schritte, Variablen, Aufrufliste, Debug-Log.
//
// Ein mit F5 gestartetes Programm läuft bei eingeschaltetem Debug unter dem
// Debugger (build-run fragt nach dem Dienst "debugger"). Der Ablauf steht in
// session.js, die Anzeige im Editor in editor.js, die Ansichten in views.js,
// das Protokoll in DEBUGGER.md.

import { createController } from './session.js';
import { attachEditor, expressionAtCursor } from './editor.js';
import { mountVariables, mountWatches, mountCalls, mountLog } from './views.js';
import { icons } from './icons.js';
import messages from './messages.js';

/** Controller je Aktivierung, damit `activate` an den der `contributes`-Funktion kommt. */
const controllers = new WeakMap();

export default {
	id: 'debugger',
	dependsOn: ['files', 'editor', 'build-run'],

	messages,

	contributes: (ctx) => {
		const controller = createController(ctx);
		controllers.set(ctx, controller);
		const canStep = 'debug.halted && !debug.failed';

		return {
			settings: {
				'program.debugFullscreen': { type: 'boolean', default: false, description: 'setting.program.debugFullscreen' }
			},

			commands: [
				{ id: 'debug.continue', title: 'debug.continue', icon: icons.continue, enabledWhen: 'debug.halted', run: () => controller.resume('continue') },
				{ id: 'debug.pause', title: 'debug.pause', icon: icons.pause, enabledWhen: 'debug.active && !debug.halted', run: () => controller.pause() },
				{ id: 'debug.stepOver', title: 'debug.stepOver', icon: icons.stepOver, enabledWhen: canStep, run: () => controller.resume('next') },
				{ id: 'debug.stepInto', title: 'debug.stepInto', icon: icons.stepInto, enabledWhen: canStep, run: () => controller.resume('stepIn') },
				{ id: 'debug.stepOut', title: 'debug.stepOut', icon: icons.stepOut, enabledWhen: canStep, run: () => controller.resume('stepOut') },
				{ id: 'debug.toggleBreakpoint', title: 'debug.toggleBreakpoint', enabledWhen: 'document.active', run: () => controller.toggleBreakpoint() },
				{ id: 'debug.clearBreakpoints', title: 'debug.clearBreakpoints', enabledWhen: 'debug.hasBreakpoints', run: () => controller.clearBreakpoints() },
				{
					id: 'debug.addWatch', title: 'debug.addWatch', enabledWhen: 'debug.shown && document.active',
					run: () => {
						const mounted = ctx.services.get('editor').monaco;
						return mounted ? controller.setWatch(expressionAtCursor(mounted.editor)) : undefined;
					}
				}
			],

			menubar: [{ id: 'debug', title: 'menu.debug', order: 40 }],

			menus: [
				{ menu: 'debug', command: 'debug.continue', group: '1_run', order: 1 },
				{ menu: 'debug', command: 'debug.pause', group: '1_run', order: 2 },
				{ menu: 'debug', command: 'program.stop', group: '1_run', order: 3 },
				{ menu: 'debug', command: 'debug.stepOver', group: '2_step', order: 1 },
				{ menu: 'debug', command: 'debug.stepInto', group: '2_step', order: 2 },
				{ menu: 'debug', command: 'debug.stepOut', group: '2_step', order: 3 },
				{ menu: 'debug', command: 'debug.toggleBreakpoint', group: '3_points', order: 1 },
				{ menu: 'debug', command: 'debug.clearBreakpoints', group: '3_points', order: 2 },
				{ menu: 'debug', command: 'debug.addWatch', group: '4_watch' },
				// Das Bearbeiten-Menü ist auch das Rechtsklickmenü des Editors
				{ menu: 'edit', command: 'debug.addWatch', group: '6_debug', when: 'debug.shown' }
			],

			keybindings: [
				// Sonst startet F5 das Programm (build-run)
				{ command: 'debug.continue', key: 'F5', when: 'debug.halted' },
				{ command: 'debug.toggleBreakpoint', key: 'F9' },
				{ command: 'debug.stepOver', key: 'F10' },
				{ command: 'debug.stepInto', key: 'F11' },
				{ command: 'debug.stepOut', key: 'Shift+F11' }
			],

			// Nur während einer Sitzung; sonst sieht die Leiste aus wie im Original
			toolbar: ['debug.continue', 'debug.pause', 'debug.stepOver', 'debug.stepInto', 'debug.stepOut', 'program.stop'].map((command, order) => ({
				command, group: '5_debug', order, when: 'debug.active'
			})),

			statusItems: [{ id: 'debug.status', align: 'left', priority: 9 }],

			// Ab dem ersten Halt: wer nie anhält, sieht keinen Unterschied
			views: [
				{ id: 'debug.variables', location: 'sidebar-right', order: 1, when: 'debug.shown', always: true, mount: (el) => mountVariables(el, ctx, controller) },
				{ id: 'debug.watches', location: 'sidebar-right', order: 2, when: 'debug.shown', always: true, mount: (el) => mountWatches(el, ctx, controller) },
				{ id: 'debug.calls', location: 'sidebar-right', order: 3, when: 'debug.shown', always: true, mount: (el) => mountCalls(el, ctx, controller) },
				{ id: 'debug.log', location: 'panel', title: 'debug.log', order: 30, when: 'debug.hasLog', mount: (el) => mountLog(el, ctx, controller) }
			]
		};
	},

	activate(ctx) {
		const controller = controllers.get(ctx);
		controller.start();
		ctx.services.provide('debugger', controller);
		let detach = () => {};
		ctx.subscriptions.add(ctx.services.get('editor').onDidMount((editor, monaco) => {
			detach();
			detach = attachEditor(editor, monaco, ctx, controller);
		}));
		ctx.subscriptions.add(() => detach());
	}
};
