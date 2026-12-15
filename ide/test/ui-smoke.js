// Oberflächentest: die gebaute IDE in einem versteckten Electron-Fenster.
//
//   npm run test:ui        (baut zuerst mit Vite)
//
// Prüft das Kriterium von P0 (PLAN.md) durch die echte Oberfläche: eine
// Erweiterung trägt einen Menüpunkt bei, er erscheint, löst seinen Befehl aus;
// dazu Kürzel, Dialog, Editor, Tab-Leiste, Statuszeile und dass Einstellungen
// auf die Platte kommen und eine kaputte Datei gesichert statt überschrieben wird.
//
// Kein Test der Optik — nur der Struktur. Fehler auf der Konsole der Seite
// sind ein Testfehler.

'use strict';

const { app, BrowserWindow, ipcMain, clipboard } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');

const bridge = require('../electron/bridge');
const store = require('../electron/services/store');
const dialogService = require('../electron/services/dialog');
const hostService = require('../electron/services/host');
const windowService = require('../electron/services/window');
const filesService = require('../electron/services/files');
const shellService = require('../electron/services/shell');

// Die Prüfungen erwarten die englische Oberfläche; die Vorgabe "auto" folgt
// der Systemsprache — die legt der Test fest, damit er auf einem deutschen
// Windows dasselbe sieht.
app.commandLine.appendSwitch('lang', 'en-US');

// Die Datei-Dialoge des Systems würden blockieren: der Test beantwortet sie selbst.
const dialogStub = { openAnswers: [], saveAnswers: [], folderAnswers: [] };
dialogService.setImpl({
	open: async () => dialogStub.openAnswers.shift() ?? null,
	save: async () => dialogStub.saveAnswers.shift() ?? null,
	folder: async () => dialogStub.folderAnswers.shift() ?? null
});

const DIST = path.join(__dirname, '..', 'dist', 'index.html');

let failures = 0;
function check(label, ok, detail) {
	console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail !== undefined && detail !== '' ? '  -> ' + detail : ''}`);
	if (!ok) failures++;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitFor(win, expr, timeout = 15000) {
	const end = Date.now() + timeout;
	while (Date.now() < end) {
		try {
			if (await win.webContents.executeJavaScript(expr)) return true;
		} catch {
			/* Seite noch nicht bereit */
		}
		await sleep(50);
	}
	return false;
}

const js = (win, expr) => win.webContents.executeJavaScript(expr);

// offscreen: zeichnet ohne sichtbares Fenster weiter — für Bildschirmfotos (UI_SHOT=Ordner)
async function openWindow(userData, { offscreen = false } = {}) {
	store.setBaseDir(userData);
	const errors = [];
	const win = new BrowserWindow({
		show: false,
		width: 1100,
		height: 800,
		webPreferences: {
			nodeIntegration: false,
			contextIsolation: true,
			preload: path.join(__dirname, '..', 'electron', 'preload.js'),
			webSecurity: false,
			// Ein verstecktes Fenster würde sonst nicht mehr neu zeichnen (requestAnimationFrame ruht)
			backgroundThrottling: false,
			offscreen
		}
	});
	// wie electron-main.js: Schließen nur mit Zustimmung des Renderers
	windowService.installCloseGuard(win, bridge.send);
	win.webContents.on('console-message', (event, oldLevel, oldMessage) => {
		// Bis Electron 34 stehen Stufe und Text als Argumente da, danach im Ereignis
		const level = event.level ?? oldLevel;
		const message = event.message ?? oldMessage ?? '';
		// Monaco bricht überholte Anfragen mit CancellationError ab (Dateiwechsel beim Sprung): kein Fehler
		if (message === 'Uncaught (in promise) Canceled: Canceled') return;
		if (level === 'error' || level === 3) errors.push(message);
	});
	await win.loadFile(DIST);
	const started = await waitFor(win, 'Boolean(window.__ide && window.__ide.app.host.list().length)');
	return { win, errors, started };
}

const key = (win, spec) =>
	js(win, `window.dispatchEvent(new KeyboardEvent('keydown', Object.assign({ bubbles: true, cancelable: true }, ${JSON.stringify(spec)})))`);
const clickDialog = (win, id) => js(win, `document.querySelector('.dialog-button[data-id="${id}"]').click()`);
const dialogOpen = (win) => js(win, `document.querySelector('.dialog') !== null`);
const setEditorText = (win, text) =>
	js(win, `window.__ide.app.services.get('editor').monaco.editor.getModel().setValue(${JSON.stringify(text)})`);

async function scenarioQuickHelp() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt quick help '));
	const { win, errors } = await openWindow(dir, { offscreen: Boolean(process.env.UI_SHOT) });
	try {
		const app = 'window.__ide.app';
		const editor = app + ".services.get('editor').monaco.editor";
		const doc = await js(win, `${app}.documents.open({text:'mesh = LoadMesh("test.glb")\\nPrint missingName\\nGlobal Mine\\n; LoadMesh\\nSteamInit(480)'}).id`);
		const status = `document.querySelector('[data-status="help.quick"]')?.textContent || ''`;
		const move = (lineNumber, column) => js(win, `${editor}.focus(); ${editor}.setPosition({ lineNumber: ${lineNumber}, column: ${column} }); 0`);
		const f1 = () => js(win, `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {
			key: 'F1', code: 'F1', keyCode: 112, bubbles: true, cancelable: true
		}))`);
		const ready = await waitFor(win, `${app}.services.get('helpIndex').bySymbol('LoadMesh') && ${app}.services.has('blitzSymbols') && ${app}.services.get('toolchain').info`, 3500);
		check('F1: Index und Symbolauflösung bereit', ready, errors.join(' | '));
		if (!ready) return;
		await move(1, 10);
		const compiler = await js(win, `${app}.services.get('toolchain').info.available`);
		if (compiler) await waitFor(win, `${app}.services.get('blitzSymbols').atCursor().resolution.kind === 'command'`, 3000);
		await f1();
		const first = await js(win, status);
		check('F1: Kurztext statt Palette', first.includes('LoadMesh') && first.includes('single mesh') && (!compiler || first.includes('file$')), first);
		if (process.env.UI_SHOT) {
			await sleep(250);
			fs.writeFileSync(path.join(process.env.UI_SHOT, 'quick-help.png'), (await win.webContents.capturePage()).toPNG());
		}
		await js(win, `${editor}.trigger('test', 'editor.action.showHover', null); 0`);
		check('F1: Hover zeigt denselben Kurztext', await waitFor(win,
			`[...document.querySelectorAll('.monaco-hover')].some(h => h.textContent.includes('single mesh'))`, 2500));
		if (process.env.UI_SHOT) {
			await sleep(250);
			fs.writeFileSync(path.join(process.env.UI_SHOT, 'quick-hover.png'), (await win.webContents.capturePage()).toPNG());
		}
		await move(2, 8);
		check('F1: Cursorwechsel löscht den Hinweis', !(await js(win, status)));
		await move(1, 11);
		await f1();
		await move(1, 12);
		await f1();
		check('F1: zweiter Druck im gleichen Wort öffnet den Artikel', await waitFor(win,
			`${app}.documents.active.page === 'help' && document.querySelector('.help-view article #example')`, 2500));
		await js(win, `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
		check('F1: Esc kehrt in den Quelltext zurück', await waitFor(win, `${app}.documents.active.id === ${doc} && ${editor}.hasTextFocus()`, 1500));
		await move(5, 3);
		await f1();
		await f1();
		check('F1: SteamInit ist auch ohne Plugin dokumentiert', await waitFor(win,
			`${app}.documents.active.page === 'help' && document.querySelector('.help-view article')?.textContent.includes('SteamInit(480)')`, 1500));
		await js(win, `${app}.documents.activate(${doc})`);
		await move(2, 10);
		await f1();
		check('F1: unbekanntes Wort führt zur Suche', await waitFor(win, `document.querySelector('.help-view .help-search')?.value === 'missingName'`, 1500));
		await js(win, `${app}.documents.activate(${doc})`);
		await move(3, 10);
		await f1();
		await f1();
		check('F1: eigene Variable bleibt im Editor', await js(win, `${app}.documents.active.id === ${doc} && (${status}).includes('Mine')`));
		await move(4, 6);
		await f1();
		check('F1: Kommentar führt zur Startseite', await waitFor(win, `${app}.documents.active.page === 'help' && !!document.querySelector('.help-view .welcome-page')`, 1500));
		await js(win, `${app}.documents.activate(${doc})`);
		await move(1, 10);
		await f1();
		await js(win, `${app}.settings.set('workbench.language', 'de')`);
		await f1();
		check('F1: Sprachwechsel beginnt die Folge neu', await waitFor(win,
			`${app}.documents.active.id === ${doc} && (${status}).includes('F1 für Artikel')`, 1500));

		// Zwei Projektordner bei unverändertem Cursor. Die zweite Toolchain-Antwort
		// bleibt absichtlich aus, bis der Zustand dazwischen geprüft ist.
		await move(5, 3);
		await js(win, `(() => {
			const app = window.__ide.app;
			const a = ${JSON.stringify(path.join(dir, 'A', 'main.bb'))};
			const b = ${JSON.stringify(path.join(dir, 'B', 'main.bb'))};
			const projects = app.services.get('projects');
			const toolchain = app.services.get('toolchain');
			toolchain.context = file => file === a
				? Promise.resolve({
					status: 'ok', keywords: [],
					plugins: [{ name: 'bltzsteam', version: '0.6', trusted: true }, { name: 'demo', local: true, version: '1.2', trusted: false }],
					conflicts: [{ name: 'LoadMesh', plugin: 'demo', text: 'Built-in command' }],
					commands: [
						{ name: 'SteamInit', plugin: 'bltzsteam', signature: '[appid]', params: ['[appid]'], call: true },
						{ name: 'DemoAdd', plugin: 'demo', signature: 'a,b', params: ['a','b'], call: true, help: '<em>Demo</em>' }
					]
				})
				: new Promise(resolve => { window.finishSymbols = () => resolve({ commands: [], keywords: [] }); });
			projects.buildTarget = () => ({ file: a });
			app.services.get('sourceContext').refresh();
			window.switchProject = () => {
				projects.buildTarget = () => ({ file: b });
				app.services.get('sourceContext').refresh();
			};
		})()`);
		const symbol = app + ".services.get('blitzSymbols').atCursor().resolution";
		check('F1: Plugin in Projekt A', await waitFor(win, symbol + ".plugin === 'bltzsteam'", 1500));
		await js(win, "void window.__ide.app.run('help.open', '@plugin:demo'); 0");
		check('Plugins: Konflikt in A', await waitFor(win,
			`document.querySelector('.help-view [data-plugin-status="conflict"]') && document.querySelector('.help-view article').textContent.includes('Built-in command')`, 1500));
		await js(win, `document.querySelector('.help-view article [data-article="@symbol:demo:demoadd"]').click()`);
		check('Plugins: nicht freigegeben, Beschreibung als Text', await js(win,
			`!!document.querySelector('.help-view [data-plugin-status="blocked"]') && document.querySelector('.help-view article').textContent.includes('<em>Demo</em>') && !document.querySelector('.help-view article em')`));
		await js(win, `${app}.documents.activate(${doc})`);
		await move(5, 3);
		await f1();
		check('F1: Plugin-Signatur in A', (await js(win, status)).includes('[appid]'));
		await js(win, 'window.switchProject()');
		check('F1: beim Wechsel nach B sofort ohne Plugin aus A', await js(win, `!${symbol}.plugin && !(${status})`));
		check('Plugins: kein Eintrag aus A in B', await js(win, `!${app}.services.get('helpIndex').items.has('@plugin:demo')`));
		await js(win, 'window.finishSymbols()');
		await f1();
		check('F1: in B nur Dokumentation', await js(win, `(${status}).includes('Nur Dokumentation') && ${app}.documents.active.id === ${doc}`));
		await key(win, { key: 'P', ctrlKey: true, shiftKey: true });
		check('F1: Strg+Umschalt+P öffnet die Palette', await waitFor(win, `document.activeElement.matches('.quick-input-widget input[role="combobox"]') && document.activeElement.getClientRects().length > 0`, 2000));
		check('F1: keine Konsolenfehler', !errors.length, errors.join(' | '));
	} finally {
		win.destroy();
	}
}

async function scenarioHelp() {
	const { win, errors, started } = await openWindow(fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt help ')), { offscreen: Boolean(process.env.UI_SHOT) });
	try {
		check('Hilfe: IDE geladen', started);
		check('Willkommen: neun Ziele ohne leeres Dokument', await js(win, "document.querySelectorAll('.welcome [data-area]').length === 9 && !window.__ide.app.documents.active"));
		if (process.env.UI_SHOT) fs.writeFileSync(path.join(process.env.UI_SHOT, 'welcome.png'), (await win.webContents.capturePage()).toPNG());
		await js(win, "document.querySelector('.welcome .welcome-primary').click()");
		check('Willkommen: erste Lektion direkt aus dem leeren Editor', await waitFor(win, "document.querySelector('.help-view article')?.textContent.includes('Hello BLTZNXT!')"));
		const source = await js(win, "window.__ide.app.documents.open({text:'Print 42'}).id");
		await js(win, `document.querySelector('.menu-title[data-menu="help"]').click()`);
		await js(win, `document.querySelector('[data-command="help.open"]').click()`);
		const has = selector => waitFor(win, '!!document.querySelector(' + JSON.stringify('.help-view ' + selector) + ')', 3000);
		const click = selector => js(win, 'document.querySelector(' + JSON.stringify('.help-view ' + selector) + ').click()');
		const ready = await has('.welcome-page [data-area="commands"]');
		check('Hilfe: neun Bereiche', await js(win, "document.querySelectorAll('.help-view .welcome-page [data-area]').length === 9"));
		for (const area of ['start','tutorials','migration','examples','games','commands','language','plugins','ide']) {
			await click('[data-area="' + area + '"]');
			check('Hilfe: Bereich ' + area, await js(win, "document.querySelector('.help-view header select').value === " + JSON.stringify(area) + " && !!document.querySelector('.help-view article .help-summary')"));
			await click('header button:nth-child(3)');
		}
		await click('.welcome-primary');
		check('Hilfe: erste Lektion', await has('article .help-actions button:nth-child(2)'));
		check('Hilfe: Ausgabevorschau', await js(win, "document.querySelector('.lesson-output').textContent === 'Hello BLTZNXT!'"));
		await click('.lesson-steps button');
		check('Hilfe: zweite Lektion', await has('.lesson-steps button:nth-child(2)'));
		await click('.lesson-steps button:first-child');
		check('Hilfe: zurück zur ersten Lektion', await has('.lesson-steps button:only-child'));
		check('Hilfe: Syntaxfarben', await has('article pre code span'));
		const findLesson = value => js(win, `(() => {
			const field = document.querySelector('.help-view header input');
			field.value = ${JSON.stringify(value)};
			field.dispatchEvent(new Event('input'));
		})()`);
		await findLesson('Graphics 640');
		check('Hilfe: Suche über Token hinweg', await has('article pre code mark'));
		await findLesson('');
		check('Hilfe: Syntaxfarben nach Suche', await has('article pre code span'));
		await click('header button:nth-child(3)');
		await click('[data-area="commands"]');
		check('Hilfe: Kategorien anfangs geschlossen', await js(win, "!document.querySelector('.help-view details[open]')"));
		check('Hilfe: Offline-Index', ready, errors.join(' | '));
		if (!ready) return;
		const search = "document.querySelector('.help-view aside input')";
		const article = "document.querySelector('.help-view article')";
		const press = key => js(win, "document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: " + JSON.stringify(key) + " }))");
		await js(win, search + ".value = 'crate.glb pivot'; " + search + ".dispatchEvent(new Event('input'))");
		await click('header button:nth-child(3)');
		await click('header button[title="Back"]');
		check('Hilfe: Zurück stellt die Suche wieder her', await js(win, search + ".value === 'crate.glb pivot' && document.querySelector('.help-view nav button')?.dataset.article === 'command.loadmesh'"));
		await js(win, search + '.focus()');
		await press('Enter');
		check('Hilfe: LoadMesh mit Beispiel', await has('article #example'));
		if (process.env.UI_SHOT) {
			await sleep(250);
			fs.writeFileSync(path.join(process.env.UI_SHOT, 'help.png'), (await win.webContents.capturePage()).toPNG());
		}
		await js(win, `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true, bubbles: true }))`);
		check('Hilfe: Strg+F sucht im Artikel', await js(win, `document.activeElement.matches('.help-view header input')`));
		await js(win, `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
		await js(win, search + ".value = 'mesh'; " + search + ".dispatchEvent(new Event('input'))");
		await press('Escape');
		check('Hilfe: Esc leert erst die Suche', await js(win, search + ".value === '' && window.__ide.app.documents.active.page === 'help'"));
		const background = "getComputedStyle(document.querySelector('.help-view')).backgroundColor";
		const dark = await js(win, background);
		await js(win, "window.__ide.app.settings.set('workbench.theme', 'light')");
		check('Hilfe: helles Theme im offenen Reiter', await waitFor(win, background + ' !== ' + JSON.stringify(dark), 1500));
		await js(win, article + ".scrollTop = 180");
		await js(win, "void window.__ide.app.run('help.open', 'command.startnetgame'); 0");
		check('Hilfe: Netzwerk', await waitFor(win, `document.querySelector('.help-view article').textContent.includes('DirectPlay')`));
		await click('header button[title="Back"]');
		check('Hilfe: Zurück', await waitFor(win, `document.querySelector('.help-view article').textContent.includes('crate.glb')`));
		check('Hilfe: Scrollposition wiederhergestellt', await js(win, article + ".scrollTop === 180"));
		await click('header button[title="Forward"]');
		check('Hilfe: Vor', await has('article #returns'));
		await press('Escape');
		check('Hilfe: zurück zum unveränderten Quelltext', await js(win, 'window.__ide.app.documents.active.id === ' + source + " && window.__ide.app.documents.active.text === 'Print 42'"));
		await js(win, "void window.__ide.app.run('help.open', 'plugin.bltzsteam.steaminit'); 0");
		check('Hilfe: Steam ohne SDK', await waitFor(win, `document.querySelector('.help-view article').textContent.includes('SteamInit(480)')`));
		await js(win, `window.__ide.app.settings.set('workbench.language', 'de')`);
		check('Hilfe: Englischer Artikel bei deutscher Oberfläche', await has('header button[title="Back"]') &&
			await has('article[lang="en"] #example'));
		await click('article .help-actions button:nth-child(2)');
		check('Hilfe: Beispiel in neuem Reiter', await js(win, `window.__ide.app.documents.active.text.includes('SteamInit(480)') &&
			window.__ide.app.documents.list().filter(d => d.page === 'help').length === 1`));
		await js(win, "void window.__ide.app.run('help.open', ''); 0");
		check('Willkommen: englische Hilfe bei deutscher IDE', await js(win, "document.querySelector('.help-view .welcome-page').lang === 'en' && document.querySelector('.help-view .welcome-page').textContent.includes('My first program') && document.querySelector('.help-view .welcome-files').textContent.includes('New')"));
		await click('[data-area="games"]');
		check('Spiele: beide Beispielprojekte', await js(win, "Array.from(document.querySelectorAll('.help-view article [data-article]'), b => b.textContent).join(',') === 'BLTZCRFT,Friendly Fire'"));
		for (const game of ['bltzcrft', 'friendlyfire']) {
			await click('nav [data-article="@game:' + game + '"]');
			check('Spiele: Hauptdatei ' + game, await js(win, article + ".textContent.includes('samples/" + game + "/" + game + ".bb')"));
		}
		await click('header button:nth-child(3)');
		await click('[data-area="plugins"]');
		await click('nav button:first-child');
		await click('article [data-article="@plugin:bltzsteam"]');
		check('Plugins: Steam-Katalog und Konstanten', await has('article [data-plugin-status]') &&
			await waitFor(win, article + ".textContent.includes('SteamEventOverlay')"));
		await click('article [data-article="plugin.bltzsteam.steaminit"]');
		check('Plugins: vorhandener SteamInit-Artikel', await has('article #example'));
		await click('article [data-article="topic.plugins.migration"]');
		check('Plugins: Migration von UserLibs und CallDLL', await waitFor(win,
			article + ".textContent.includes('CallDLL') && " + article + ".textContent.includes('UserLibs')"));
		check('Hilfe: keine Konsolenfehler', !errors.length, errors.join(' | '));
	} finally {
		win.destroy();
	}
}

async function scenarioNormal() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-ui-'));
	const { win, errors, started } = await openWindow(dir);
	check('Start: IDE geladen', started);
	if (!started) return win.destroy();
	await waitFor(win, 'window.__ide.app.host.list().every((e) => e.state !== "pending")');
	await sleep(300); // Compilersuche und Befehlsliste laufen nebenher

	// --- Erweiterungen -----------------------------------------------------
	const exts = await js(win, 'window.__ide.app.host.list()');
	check('Erweiterungen: alle aktiv', exts.every((e) => e.state === 'active'),
		exts.map((e) => `${e.id}:${e.state}${e.error ? '(' + e.error + ')' : ''}`).join(' '));

	// --- Menüleiste --------------------------------------------------------
	const titles = await js(win, `[...document.querySelectorAll('.menu-title')].map((b) => b.textContent)`);
	check('Menüleiste: Menüs mit Einträgen sichtbar, leere nicht',
		JSON.stringify(titles) === JSON.stringify(['File', 'Edit', 'Program', 'Debug', 'Help']), titles.join(','));

	// Datei-Menü: Reihenfolge und Kürzel des Originals
	await js(win, `document.querySelector('.menu-title[data-menu="file"]').click()`);
	const fileMenu = await js(win, `[...document.querySelectorAll('.menu-dropdown > .menu-item, .menu-dropdown > .menu-separator')].map((el) =>
		el.classList.contains('menu-separator') ? '-' : el.querySelector('.menu-label').textContent + (el.querySelector('.menu-key').textContent ? ' [' + el.querySelector('.menu-key').textContent + ']' : '') + (el.classList.contains('disabled') ? ' (aus)' : ''))`);
	check('Datei-Menü wie im Original angeordnet, gesperrt was nichts tun kann',
		fileMenu.join('|') === 'New [Ctrl+N]|Open... [Ctrl+O]|Open Folder...|-|Close [Ctrl+F4] (aus)|Close All (aus)|-|Save [Ctrl+S] (aus)|Save As... (aus)|Save All (aus)|-|Next File [Ctrl+Tab] (aus)|Previous File [Ctrl+Shift+Tab] (aus)|-|New Project...|Open Project...|Project from Current File... (aus)|Project Settings... (aus)|Close Project (aus)|-|Settings... [Ctrl+,]|-|Exit',
		fileMenu.join('|'));
	await js(win, `document.body.click()`);

	// Edit-Menü und Kürzel aus P0
	await js(win, `document.querySelector('.menu-title[data-menu="edit"]').click()`);
	const item = await js(win, `(() => {
		const el = document.querySelector('.menu-item[data-command="workbench.toggleToolbars"]');
		return el && { label: el.querySelector('.menu-label').textContent, key: el.querySelector('.menu-key').textContent,
			check: el.querySelector('.menu-check').textContent, role: el.getAttribute('role') };
	})()`);
	check('Menü: Eintrag aus Erweiterung mit Text, Kürzel und Haken',
		Boolean(item) && item.label === 'Show Toolbars' && item.key === 'Shift+Escape' && item.check === '✓',
		JSON.stringify(item));
	const before = await js(win, `document.querySelector('.ide').dataset.toolbars === 'on' && !document.querySelector('.statusbar').hidden`);
	await js(win, `document.querySelector('.menu-item[data-command="workbench.toggleToolbars"]').click()`);
	await sleep(100);
	check('Menüpunkt löst Befehl aus (Leisten ausgeblendet)',
		before && await js(win, `document.querySelector('.ide').dataset.toolbars === 'off' && document.querySelector('.statusbar').hidden`));
	check('Menü schließt nach dem Klick', await js(win, `document.querySelector('.menu-list') === null`));
	await key(win, { key: 'Escape', shiftKey: true });
	await sleep(100);
	check('Kürzel Umschalt+Esc löst denselben Befehl aus (Leisten wieder da)',
		await js(win, `document.querySelector('.ide').dataset.toolbars === 'on' && !document.querySelector('.statusbar').hidden`));

	// --- Einstellungen kommen auf die Platte ------------------------------------
	await js(win, `window.__ide.app.settings.set('workbench.showToolbars', false)`);
	await sleep(700); // Sicherung ist verzögert (300 ms)
	let saved = null;
	try { saved = JSON.parse(fs.readFileSync(path.join(dir, 'settings.json'), 'utf8')); } catch { /* bleibt null */ }
	check('Einstellungen: settings.json geschrieben',
		Boolean(saved) && saved.version === 1 && saved.settings['workbench.showToolbars'] === false,
		saved ? JSON.stringify(saved.settings) : 'keine Datei');
	await js(win, `window.__ide.app.settings.set('workbench.showToolbars', true)`);

	// --- About-Dialog -------------------------------------------------------------
	// nicht abwarten: der Befehl endet erst, wenn der Dialog geschlossen ist
	await js(win, `void window.__ide.app.run('help.about'); 0`);
	await waitFor(win, `document.querySelector('.dialog') !== null`, 3000);
	const dlg = await js(win, `(() => { const d = document.querySelector('.dialog'); return d && { text: d.querySelector('.dialog-text').textContent }; })()`);
	check('About: Dialog mit Version und Compiler', Boolean(dlg) && /^BLTZNXT IDE v/.test(dlg.text) && /Compiler: /.test(dlg.text), dlg ? dlg.text.replace(/\n/g, ' | ') : 'kein Dialog');
	check('Dialog: Kontext dialog.open gesetzt', await js(win, `window.__ide.app.context.get('dialog.open') === true`));
	await key(win, { key: 'n', ctrlKey: true }); // Kürzel ruhen, solange ein Dialog offen ist
	await js(win, `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))`);
	await sleep(100);
	check('Dialog: Escape schließt, Kürzel hatten nichts ausgelöst',
		await js(win, `document.querySelector('.dialog') === null && window.__ide.app.context.get('dialog.open') === false && window.__ide.app.documents.list().length === 0`));

	// --- Ohne Datei: Willkommensansicht -------------------------------------------------
	check('Ohne offene Datei: keine Tab-Leiste, Willkommensansicht',
		await js(win, `document.querySelector('.tabs').hidden && !document.querySelector('.welcome').hidden && /Ctrl\\+N/.test(document.querySelector('.welcome-hint').textContent)`));
	check('Symbolleiste: Neu, Öffnen, Speichern, Schließen | Ausschneiden, Kopieren, Einfügen | Suchen | Starten — ohne Datei gesperrt',
		await js(win, `[...document.querySelectorAll('.toolbar-button')].map((b) => b.dataset.command + (b.disabled ? ':aus' : '')).join()`)
			=== 'file.new,file.open,file.save:aus,file.close:aus,edit.cut:aus,edit.copy:aus,edit.paste:aus,edit.find:aus,program.run:aus');

	// --- Neu (Ctrl+N), Editor, Tab-Leiste -----------------------------------------------------
	await key(win, { key: 'n', ctrlKey: true });
	await waitFor(win, `document.querySelectorAll('.tab').length === 1`, 3000);
	check('Ctrl+N: namenloses Dokument, Tab, Editor sichtbar',
		await js(win, `document.querySelector('.tab-title').textContent === '<untitled>' && document.querySelector('.welcome').hidden`));
	check('Editor: Monaco gemountet', await waitFor(win, `document.querySelector('.view[data-view="editor"] .monaco-editor') !== null`, 5000));
	check('Symbolleiste: mit Datei frei, nur Ausschneiden/Kopieren wollen eine Auswahl',
		await js(win, `[...document.querySelectorAll('.toolbar-button')].slice(0, 8).map((b) => b.dataset.command + (b.disabled ? ':aus' : '')).join()`)
			=== 'file.new,file.open,file.save,file.close,edit.cut:aus,edit.copy:aus,edit.paste,edit.find');

	// Eingabe im Editor -> Dokument -> Tab
	await setEditorText(win, 'Print "Größe → €"\n');
	await sleep(100);
	check('Eingabe im Editor erreicht das Dokument (dirty, Tab markiert, Titel)',
		await js(win, `window.__ide.app.documents.active.dirty && document.querySelector('.tab').classList.contains('dirty') && document.title.startsWith('* ')`));

	// --- Speichern: "→" kann Windows-1252 nicht -> Rückfrage; Abbrechen, dann UTF-8 --------------
	const target = path.join(dir, 'spiel.bb');
	dialogStub.saveAnswers.push(target, target);
	await js(win, `void window.__ide.app.run('file.save'); 0`);
	await waitFor(win, `document.querySelector('.dialog') !== null`, 3000);
	const warn = await js(win, `document.querySelector('.dialog-text').textContent`);
	check('Speichern: nicht darstellbares Zeichen wird gemeldet', /→/.test(warn), warn.replace(/\n/g, ' | '));
	await clickDialog(win, 'cancel');
	await sleep(150);
	check('Abbrechen schreibt nichts', !fs.existsSync(target));

	// Text ohne "→": als Windows-1252 mit CRLF, Umlaut ein Byte
	await setEditorText(win, 'Print "Größe €"\n');
	await js(win, `void window.__ide.app.run('file.save'); 0`);
	await waitFor(win, `window.__ide.app.documents.active.uri !== null`, 3000);
	const onDisk = [...fs.readFileSync(target)];
	check('Speichern: Windows-1252 und CRLF, Umlaut und Euro als einzelne Bytes',
		JSON.stringify(onDisk) === JSON.stringify([...Buffer.from([0x50,0x72,0x69,0x6e,0x74,0x20,0x22,0x47,0x72,0xf6,0xdf,0x65,0x20,0x80,0x22,0x0d,0x0a])]),
		Buffer.from(onDisk).toString('hex'));
	check('Nach dem Speichern: Tab heißt spiel.bb, nicht mehr geändert',
		await js(win, `document.querySelector('.tab-title').textContent === 'spiel.bb' && !document.querySelector('.tab').classList.contains('dirty')`));

	// zweites Speichern: Sicherungskopie
	await setEditorText(win, 'Print 2\n');
	await js(win, `void window.__ide.app.run('file.save'); 0`);
	await waitFor(win, `!window.__ide.app.documents.active.dirty`, 3000);
	check('Speichern legt datei.bb_bak1 mit dem alten Inhalt an',
		fs.existsSync(`${target}_bak1`) && fs.readFileSync(`${target}_bak1`).length === 17);

	// --- Öffnen -----------------------------------------------------------------------------
	const other = path.join(dir, 'umlaut.bb');
	fs.writeFileSync(other, Buffer.from([0x3b, 0x20, 0xe4, 0xf6, 0xfc, 0x0d, 0x0a, 0x50, 0x72, 0x69, 0x6e, 0x74, 0x20, 0x31, 0x0d, 0x0a]));
	dialogStub.openAnswers.push([other]);
	await key(win, { key: 'o', ctrlKey: true });
	await waitFor(win, `document.querySelectorAll('.tab').length === 2`, 3000);
	check('Ctrl+O: Datei geöffnet, ANSI-Umlaute gelesen',
		await js(win, `window.__ide.app.documents.active.text === '; äöü\\nPrint 1\\n' && window.__ide.app.documents.active.encoding === 'windows-1252'`));
	check('Editor zeigt die geöffnete Datei',
		await js(win, `window.__ide.app.services.get('editor').monaco.editor.getModel().getValue(1) === '; äöü\\nPrint 1\\n'`));

	// dieselbe Datei nochmal: kein zweiter Tab
	dialogStub.openAnswers.push([other.toUpperCase().replace('.BB', '.bb')]);
	await key(win, { key: 'o', ctrlKey: true });
	await sleep(300);
	check('Dieselbe Datei (andere Schreibweise) öffnet keinen zweiten Tab', await js(win, `document.querySelectorAll('.tab').length === 2`));

	// Zuletzt geöffnet: Untermenü
	await js(win, `document.querySelector('.menu-title[data-menu="file"]').click()`);
	const recent = await js(win, `[...document.querySelectorAll('.menu-sub .menu-label')].map((e) => e.textContent)`);
	check('Datei > Recent Files: neueste zuerst', recent.length === 2 && recent[0] === other && recent[1] === target, recent.join(' | '));
	await js(win, `document.body.click()`);

	// Tabs wechseln (Strg+Tab)
	await key(win, { key: 'Tab', ctrlKey: true });
	await sleep(100);
	check('Ctrl+Tab wechselt zum nächsten Tab', await js(win, `window.__ide.app.documents.active.title === 'spiel.bb'`));

	// --- Zustand kommt auf die Platte --------------------------------------------------------------
	await sleep(600);
	let state = null;
	try { state = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8')); } catch { /* null */ }
	check('Zustand: state.json mit zuletzt geöffneten Dateien',
		Boolean(state) && Array.isArray(state.state['files.recent']) && state.state['files.recent'][0] === other);

	// --- Schließen mit Rückfrage -----------------------------------------------------------------------
	await setEditorText(win, 'Print 3\n');
	await key(win, { key: 'F4', ctrlKey: true });
	await waitFor(win, `document.querySelector('.dialog') !== null`, 3000);
	check('Ctrl+F4 mit Änderungen: Rückfrage Ja/Nein/Abbrechen',
		await js(win, `[...document.querySelectorAll('.dialog-button')].map((b) => b.dataset.id).join()`) === 'yes,no,cancel');
	await clickDialog(win, 'cancel');
	await sleep(100);
	check('Abbrechen: Tab bleibt', await js(win, `document.querySelectorAll('.tab').length === 2`));

	// Fenster mit dem Kreuz schließen: gleiche Rückfrage, Abbrechen hält das Fenster
	win.close();
	await waitFor(win, `document.querySelector('.dialog') !== null`, 3000);
	check('Fenster schließen mit Änderungen: Rückfrage erscheint, Fenster bleibt', !win.isDestroyed() && await dialogOpen(win));
	await clickDialog(win, 'cancel');
	await sleep(150);
	check('Abbrechen: Fenster bleibt offen, der unveränderte Tab ist zu (von hinten nach vorn)',
		!win.isDestroyed() && await js(win, `document.querySelectorAll('.tab').length === 1`));

	// Schließen-Knopf im Tab, dann "Nein" verwirft
	await js(win, `document.querySelector('.tab.active .tab-close').click()`);
	await waitFor(win, `document.querySelector('.dialog') !== null`, 3000);
	await clickDialog(win, 'no');
	await sleep(150);
	check('Nein verwirft: Tab weg, Datei unverändert',
		await js(win, `document.querySelectorAll('.tab').length === 0`) && fs.readFileSync(target, 'utf8').startsWith('Print 2'));

	// Fenster schließen ohne Änderungen: schließt ohne Rückfrage
	const closed = new Promise((resolve) => win.once('closed', () => resolve(true)));
	win.close();
	const closedInTime = await Promise.race([closed, sleep(4000).then(() => false)]);
	check('Fenster schließen ohne Änderungen: schließt', closedInTime);

	check('Keine Fehler auf der Konsole der Seite', errors.length === 0, errors.slice(0, 3).join(' || '));
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

async function scenarioLaunchFilesAndAbschalten() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-ui-'));
	const start = path.join(dir, 'start.bb');
	fs.writeFileSync(start, 'Print "Start"\r\n');
	hostService.setLaunchArgs(['electron', 'app', start], false, dir);
	const { win, errors, started } = await openWindow(dir);
	check('Start mit Dateiname: IDE geladen', started);
	if (!started) return win.destroy();
	check('Start mit Dateiname: Datei ist geöffnet',
		await waitFor(win, `window.__ide.app.documents.list().length === 1 && window.__ide.app.documents.active.uri === ${JSON.stringify(start)}`, 5000));
	check('Start mit Dateiname: Editor zeigt sie',
		await waitFor(win, `window.__ide.app.services.get('editor').monaco.editor.getModel()?.getValue(1) === 'Print "Start"\\n'`, 5000));

	// Status: Compiler-Eintrag und Befehlsliste
	const status = await js(win, `document.querySelector('[data-status="toolchain"]')?.textContent ?? null`);
	check('Statuszeile: Compiler-Eintrag', typeof status === 'string' && /blitzcc/.test(status), String(status));
	const info = await js(win, `window.__ide.app.services.get('toolchain').info`);
	if (info && info.available) {
		check('Toolchain: Befehlsliste über die Brücke',
			await waitFor(win, `window.__ide.app.services.get('toolchain').listCommands().then((l) => l.length > 100)`, 10000));
	} else {
		console.log('SKIP  Toolchain: kein Compiler gefunden');
	}

	// Abschalten der Erweiterungen räumt alles weg
	await js(win, `window.__ide.app.host.deactivateAll()`);
	await sleep(100);
	check('Abschalten der Erweiterungen räumt Menüleiste und Ansichten weg',
		await js(win, `document.querySelectorAll('.menu-title').length === 0 && document.querySelector('.monaco-editor') === null`));

	check('Keine Fehler auf der Konsole der Seite', errors.length === 0, errors.slice(0, 3).join(' || '));
	win.destroy();
	hostService.setLaunchArgs(['electron', 'app'], false, dir);
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

const edApi = `window.__ide.app.services.get('editor').monaco`;
// Quelle 'keyboard': nur dann behandelt Monaco das Tippen wie echtes Tippen (Einrückung bei Enter u.a.)
const typeText = (win, text) => js(win, `${edApi}.editor.trigger('keyboard', 'type', { text: ${JSON.stringify(text)} })`);
const editorText = (win) => js(win, `${edApi}.editor.getModel().getValue(1)`);
const setSelection = (win, l1, c1, l2, c2) => js(win, `${edApi}.editor.setSelection({ startLineNumber: ${l1}, startColumn: ${c1}, endLineNumber: ${l2}, endColumn: ${c2} })`);
const cssColor = (hex) => {
	const n = parseInt(hex.slice(1), 16);
	return `rgb(${n >> 16}, ${(n >> 8) & 255}, ${n & 255})`;
};

async function scenarioEditor() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-ui-'));
	// Eine Datei mit kleingeschriebenen Schlüsselwörtern: sie darf sich durch bloßes Öffnen und Durchklicken nicht ändern
	const lower = path.join(dir, 'klein.bb');
	fs.writeFileSync(lower, 'graphics 800,600\r\nprint "hallo"\r\n');
	hostService.setLaunchArgs(['electron', 'app', lower], false, dir);
	const { win, errors, started } = await openWindow(dir);
	check('Editor: IDE gestartet', started);
	if (!started) return win.destroy();
	await waitFor(win, `window.__ide.app.documents.active !== null && ${edApi} !== null && ${edApi}.editor.getModel() !== null`, 8000);
	// Befehlsliste vom Compiler abwarten (Schlüsselwörter für Färbung und Schreibweise)
	const info = await js(win, `window.__ide.app.services.get('toolchain').info`);
	const haveCompiler = Boolean(info && info.available);
	if (haveCompiler) await waitFor(win, `window.__ide.app.services.get('toolchain').symbols().then((s) => s.keywords.length > 10)`, 10000);
	await sleep(500);

	// --- Theme "Blitz3D Classic": die sieben Farben der Original-IDE ----------------------
	const classic = { background: '#225588', keyword: '#aaffff', comment: '#ffee00', string: '#00ff66', number: '#33ffdd', identifier: '#ffffff' };
	check('Theme: Vorgabe ist Blitz3D Classic, Hintergrund #225588',
		await js(win, `getComputedStyle(document.querySelector('.monaco-editor-background')).backgroundColor`) === cssColor(classic.background));

	// Färben: Text mit allen Sorten setzen und die Farben aus dem DOM lesen
	await js(win, `${edApi}.editor.getModel().setValue('Graphics 800\\nMeinWert = 5 ; Kommentar\\nPrint "text"\\n')`);
	await waitFor(win, `document.querySelectorAll('.view-line span span').length >= 8`, 4000);
	await sleep(200);
	const colors = await js(win, `(() => {
		const out = {};
		for (const span of document.querySelectorAll('.view-line span span')) {
			// Monaco setzt geschützte Leerzeichen (U+00A0) in die Spans
			const t = span.textContent.split(String.fromCharCode(160)).join(' ').trim();
			if (t) out[t] = getComputedStyle(span).color;
		}
		return out;
	})()`);
	if (haveCompiler) {
		check('Färbung: Befehle und Schlüsselwörter in der Schlüsselwortfarbe (aaffff)',
			colors['Graphics'] === cssColor(classic.keyword) && colors['Print'] === cssColor(classic.keyword), JSON.stringify(colors));
	}
	check('Färbung: Bezeichner weiß, Zahl, Zeichenkette und Kommentar in ihren Farben',
		colors['MeinWert'] === cssColor(classic.identifier) && colors['5'] === cssColor(classic.number) &&
		colors['"text"'] === cssColor(classic.string) && colors['; Kommentar'] === cssColor(classic.comment), JSON.stringify(colors));

	// --- Theme wechseln ---------------------------------------------------------------------
	await js(win, `window.__ide.app.settings.set('workbench.theme', 'light')`);
	await sleep(300);
	check('Theme "Light": Editor und Oberfläche wechseln',
		await js(win, `getComputedStyle(document.querySelector('.monaco-editor-background')).backgroundColor`) === 'rgb(255, 255, 255)' &&
		await js(win, `getComputedStyle(document.documentElement).getPropertyValue('--bg-alt').trim()`) === '#f3f3f3');
	await js(win, `window.__ide.app.settings.set('workbench.theme', 'blitz-classic')`);
	await sleep(300);
	check('Theme zurück: Oberflächenfarben wieder die Vorgabe',
		await js(win, `getComputedStyle(document.documentElement).getPropertyValue('--bg-alt').trim()`) === '#252526');

	// --- Einstellungsseite (P8): Reiter, Kopie beim Ändern, Theme-Dateien ----------------------
	// Der Testordner ist zugleich der Benutzerordner: Themes liegen in dir/themes
	const themesDir = path.join(dir, 'themes');
	await js(win, `window.__ide.app.run('workbench.openSettings'); 0`);
	await waitFor(win, `window.__ide.app.documents.active && window.__ide.app.documents.active.kind === 'page' && document.querySelectorAll('.settings-color').length > 20`, 5000);
	check('Einstellungen: eigener Reiter, Speichern und Starten gesperrt',
		await js(win, `document.querySelector('.tab.active .tab-title').textContent === 'Settings' && !window.__ide.app.commands.isEnabled('file.save') && !window.__ide.app.commands.isEnabled('program.run')`));
	await waitFor(win, `document.querySelectorAll('.settings-preview .view-line').length > 5`, 5000);
	check('Einstellungen: Vorschau zeigt das Beispielprogramm im Theme',
		await js(win, `getComputedStyle(document.querySelector('.settings-preview .monaco-editor-background')).backgroundColor`) === cssColor(classic.background));
	await js(win, `(() => { const s = document.querySelector('[data-color="function"] .settings-swatch'); s.value = '#ff8800'; s.dispatchEvent(new Event('input')); return 0; })()`);
	const copyFile = path.join(themesDir, 'blitz3d-classic-copy.json');
	await waitFor(win, `window.__ide.app.services.get('themes').isUser('blitz3d-classic-copy') && window.__ide.app.services.get('themes').current().editor.function === '#ff8800'`, 5000);
	await sleep(800); // Speichern ist um 400 ms verzögert
	check('Einstellungen: erste Änderung am mitgelieferten Theme legt eine eigene Kopie an',
		await js(win, `window.__ide.app.settings.get('workbench.theme')`) === 'blitz3d-classic-copy' &&
		fs.existsSync(copyFile) && JSON.parse(fs.readFileSync(copyFile, 'utf8')).editor.function === '#ff8800',
		fs.existsSync(themesDir) ? fs.readdirSync(themesDir).join() : 'kein Ordner');
	// Schriftschnitt (P16): Schalter F/K/U je Textklasse, Vorschau und Datei folgen
	check('Schriftschnitt: Schalter nur bei Textklassen (Funktionen ja, Hintergrund/Oberfläche nein)',
		await js(win, `document.querySelectorAll('[data-color="function"] .settings-style').length === 3 &&
			document.querySelectorAll('[data-color="background"] .settings-style, [data-color="--bg"] .settings-style').length === 0`));
	await js(win, `document.querySelector('[data-color="function"] [data-style="bold"]').click(); 0`);
	await waitFor(win, `window.__ide.app.services.get('themes').current().styles?.function === 'bold'`, 5000);
	await js(win, `document.querySelector('[data-color="comment"] [data-style="italic"]').click(); 0`);
	await waitFor(win, `window.__ide.app.services.get('themes').current().styles?.comment === 'italic'`, 5000);
	// Vorschau: "Move" ist eine eigene Funktion (semantisches Token), der Kommentar Zeile 1
	const previewStyled = `(() => {
		const spans = [...document.querySelectorAll('.settings-preview .view-line span span')];
		const move = spans.find((s) => s.textContent === 'Move');
		const comment = spans.find((s) => s.textContent.startsWith(';'));
		return Boolean(move && comment && getComputedStyle(move).fontWeight >= 600 && getComputedStyle(comment).fontStyle === 'italic' &&
			getComputedStyle(spans.find((s) => s.textContent === 'Function')).fontWeight < 600);
	})()`;
	check('Schriftschnitt: Vorschau zeigt eigene Funktionen fett, Kommentare kursiv, den Rest normal',
		await waitFor(win, previewStyled, 5000),
		await js(win, `(() => { const spans = [...document.querySelectorAll('.settings-preview .view-line span span')];
			return ['Move', 'Function'].map((w) => spans.filter((s) => s.textContent === w).map((s) => w + ':' + getComputedStyle(s).fontWeight).join(',')).join(' | ')
				+ ' | ' + spans.filter((s) => s.textContent.startsWith(';')).map((s) => getComputedStyle(s).fontStyle).join(','); })()`));
	check('Schriftschnitt: Schalter gedrückt, Beschriftung zeigt den Schnitt',
		await js(win, `document.querySelector('[data-color="function"] [data-style="bold"]').getAttribute('aria-pressed') === 'true' &&
			document.querySelector('[data-color="function"] [data-style="italic"]').getAttribute('aria-pressed') === 'false' &&
			document.querySelector('[data-color="function"] .settings-color-label').classList.contains('is-bold')`));
	await sleep(800);
	check('Schriftschnitt: steht in der Theme-Datei',
		JSON.stringify(JSON.parse(fs.readFileSync(copyFile, 'utf8')).styles) === JSON.stringify({ comment: 'italic', function: 'bold' }),
		fs.readFileSync(copyFile, 'utf8'));
	await js(win, `document.querySelector('[data-color="comment"] [data-style="italic"]').click(); 0`);
	await waitFor(win, `!window.__ide.app.services.get('themes').current().styles?.comment`, 5000);
	check('Schriftschnitt: zweiter Klick schaltet aus, Kommentar wieder normal',
		await waitFor(win, `(() => { const c = [...document.querySelectorAll('.settings-preview .view-line span span')].find((s) => s.textContent.startsWith(';')); return c && getComputedStyle(c).fontStyle === 'normal'; })()`, 5000));

	// Eine von Hand angelegte Datei erscheint, ohne die IDE neu zu starten
	fs.writeFileSync(path.join(themesDir, 'handarbeit.json'), JSON.stringify({ label: 'Handarbeit', dark: false, editor: { ...classic, default: '#000000', background: '#ffffee' } }));
	check('Einstellungen: neue Theme-Datei im Ordner erscheint von selbst',
		await waitFor(win, `window.__ide.app.services.get('themes').all().some((t) => t.id === 'handarbeit') && [...document.querySelectorAll('.settings-theme-row option')].some((o) => o.textContent === 'Handarbeit')`, 5000));
	fs.writeFileSync(path.join(themesDir, 'kaputt.json'), '{ nicht json');
	check('Einstellungen: kaputte Theme-Datei wird gemeldet, nicht geladen',
		await waitFor(win, `window.__ide.app.services.get('themes').problems.some((p) => p.startsWith('kaputt.json')) && !document.querySelector('.settings-problems').hidden`, 5000));
	await js(win, `window.__ide.app.settings.set('workbench.theme', 'handarbeit')`);
	await sleep(300);
	check('Einstellungen: eigenes helles Theme färbt Editor und Oberfläche',
		await js(win, `getComputedStyle(document.querySelector('.settings-preview .monaco-editor-background')).backgroundColor`) === 'rgb(255, 255, 238)' &&
		await js(win, `getComputedStyle(document.documentElement).getPropertyValue('--bg-alt').trim()`) === '#f3f3f3');
	await scenarioThemeFiles(win, dir, themesDir);
	await js(win, `window.__ide.app.settings.set('workbench.theme', 'blitz-classic'); window.__ide.app.run('file.close'); 0`);
	await waitFor(win, `!window.__ide.app.documents.list().some((d) => d.kind === 'page')`, 3000);
	fs.rmSync(themesDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });

	// --- Geöffnete Datei bleibt, wie sie ist ------------------------------------------------------
	await js(win, `window.__ide.app.documents.close(window.__ide.app.documents.active.id)`);
	await js(win, `void window.__ide.app.services.get('files').openPath(${JSON.stringify(lower)}); 0`);
	await waitFor(win, `window.__ide.app.documents.active !== null && ${edApi}.editor.getModel() !== null`, 5000);
	await js(win, `${edApi}.editor.setPosition({ lineNumber: 2, column: 3 })`);
	await js(win, `${edApi}.editor.setPosition({ lineNumber: 1, column: 12 })`);
	await sleep(200);
	check('Nur durchklicken ändert eine geöffnete Datei nicht (Schreibweise bleibt, Datei nicht "geändert")',
		await editorText(win) === 'graphics 800,600\nprint "hallo"\n' && await js(win, `window.__ide.app.documents.active.dirty === false`));

	// --- Schreibweise beim Tippen ----------------------------------------------------------------------
	if (haveCompiler) {
		await js(win, `${edApi}.editor.getModel().setValue('')`);
		await js(win, `window.__ide.app.documents.active && 0`);
		await typeText(win, 'graphics');
		check('Schreibweise: das Wort am Cursor bleibt, solange man tippt', await editorText(win) === 'graphics');
		await typeText(win, ' ');
		check('Schreibweise: sobald der Cursor weiterrückt, wird es "Graphics"', await editorText(win) === 'Graphics ');
		await typeText(win, '800 ; print');
		check('Schreibweise: Kommentar bleibt unberührt', await editorText(win) === 'Graphics 800 ; print');

		await js(win, `${edApi}.editor.getModel().setValue('')`);
		await typeText(win, 'if x then print "if"\nendif ');
		check('Schreibweise: mehrere Wörter, Zeichenkette bleibt, Zeile davor wird abgeschlossen',
			await editorText(win) === 'If x Then Print "if"\nEndIf ', await editorText(win));

		// Rückgängig darf die Korrektur nicht endlos neu anwenden
		await js(win, `${edApi}.editor.getModel().setValue('')`);
		await typeText(win, 'print ');
		const afterType = await editorText(win);
		await js(win, `${edApi}.editor.trigger('test', 'undo', null)`);
		await sleep(150);
		const afterUndo = await editorText(win);
		check('Rückgängig: kein Endlos-Korrigieren (Text ist entweder leer oder klein, nicht wieder "Print ")',
			afterType === 'Print ' && afterUndo !== 'Print ', JSON.stringify({ afterType, afterUndo }));
	} else {
		console.log('SKIP  Schreibweise: kein Compiler gefunden');
	}

	// --- Einrücken -----------------------------------------------------------------------------------------
	await js(win, `${edApi}.editor.getModel().setValue('a\\nb\\nc\\n')`);
	await setSelection(win, 1, 1, 3, 2);
	await js(win, `${edApi}.editor.trigger('test', 'tab', null)`);
	check('Tab mit markierten Zeilen rückt ein (mit Tabulator)', await editorText(win) === '\ta\n\tb\n\tc\n');
	await js(win, `${edApi}.editor.trigger('test', 'outdent', null)`);
	check('Umschalt+Tab rückt aus', await editorText(win) === 'a\nb\nc\n');
	await js(win, `${edApi}.editor.getModel().setValue('\\t\\tx')`);
	await js(win, `${edApi}.editor.setPosition({ lineNumber: 1, column: 4 })`);
	await typeText(win, '\n');
	check('Enter übernimmt die Einrückung der Zeile', await editorText(win) === '\t\tx\n\t\t');

	// --- Statuszeile ------------------------------------------------------------------------------------------
	await js(win, `${edApi}.editor.getModel().setValue('eins\\nzwei drei')`);
	await js(win, `${edApi}.editor.setPosition({ lineNumber: 2, column: 6 })`);
	await sleep(150);
	const pos = await js(win, `document.querySelector('[data-status="editor.position"]')?.textContent ?? null`);
	check('Statuszeile: "Row:2 Col:6 *" (Stern = geändert)', pos === 'Row:2 Col:6 *', String(pos));

	// --- Bearbeiten-Menü ------------------------------------------------------------------------------------------
	await js(win, `document.querySelector('.menu-title[data-menu="edit"]').click()`);
	const editMenu = await js(win, `[...document.querySelectorAll('.menu-dropdown > .menu-item, .menu-dropdown > .menu-separator')].map((el) =>
		el.classList.contains('menu-separator') ? '-' : el.querySelector('.menu-label').textContent + (el.querySelector('.menu-key').textContent ? ' [' + el.querySelector('.menu-key').textContent + ']' : '') + (el.classList.contains('disabled') ? ' (aus)' : ''))`);
	check('Bearbeiten-Menü: Anordnung des Originals (Zwischenablage, Auswahl, Suchen, Leisten)',
		editMenu.join('|') === 'Undo [Ctrl+Z]|Redo [Ctrl+Y]|-|Cut [Ctrl+X] (aus)|Copy [Ctrl+C] (aus)|Paste [Ctrl+V]|-|Select All [Ctrl+A]|-|Find... [Ctrl+F]|Find Next [F3]|Replace... [Ctrl+R]|Find Previous [Shift+F3]|-|Go to Function/Type/Label... [Ctrl+Shift+O]|Go to Definition [F12]|-|Fold All|Unfold All|-|Show Toolbars [Shift+Escape]|Show Sidebar [Ctrl+B]|Show Jump List [Ctrl+Alt+B]',
		editMenu.join('|'));
	await js(win, `document.body.click()`);

	// --- Zwischenablage: Kopieren, Ausschneiden, Einfügen über die Befehle ----------------------------------------------
	await js(win, `${edApi}.editor.getModel().setValue('abc def')`);
	await setSelection(win, 1, 1, 1, 4);
	await sleep(100);
	check('Kopieren/Ausschneiden sind bei Auswahl frei, ohne gesperrt', await js(win, `window.__ide.app.commands.isEnabled('edit.copy') && window.__ide.app.commands.isEnabled('edit.cut')`));
	await js(win, `void window.__ide.app.run('edit.copy'); 0`);
	await sleep(200);
	check('Kopieren: Auswahl liegt in der Zwischenablage', clipboard.readText() === 'abc', clipboard.readText());
	await js(win, `void window.__ide.app.run('edit.cut'); 0`);
	await sleep(200);
	check('Ausschneiden: Text weg, in der Zwischenablage', await editorText(win) === ' def' && clipboard.readText() === 'abc');
	clipboard.writeText('XYZ');
	await js(win, `${edApi}.editor.setPosition({ lineNumber: 1, column: 5 })`);
	await js(win, `void window.__ide.app.run('edit.paste'); 0`);
	await sleep(300);
	check('Einfügen aus der Zwischenablage', await editorText(win) === ' defXYZ', await editorText(win));
	await js(win, `void window.__ide.app.run('edit.selectAll'); 0`);
	await sleep(100);
	check('Alles auswählen', await js(win, `${edApi}.editor.getSelection().equalsRange(${edApi}.editor.getModel().getFullModelRange())`));

	// --- Suchen -----------------------------------------------------------------------------------------------------------
	await js(win, `void window.__ide.app.run('edit.find'); 0`);
	await sleep(300);
	check('Suchen: Suchfeld erscheint', await js(win, `document.querySelector('.monaco-editor .find-widget.visible') !== null`));
	await key(win, { key: 'Escape' });
	await js(win, `void window.__ide.app.run('edit.replace'); 0`);
	await sleep(300);
	check('Ersetzen: Ersetzen-Feld erscheint', await js(win, `document.querySelector('.monaco-editor .find-widget.visible.replaceToggled') !== null`));
	await key(win, { key: 'Escape' });
	// Kürzel Ctrl+F über das Register der Shell, nicht über Monaco
	await js(win, `${edApi}.editor.focus()`);
	await key(win, { key: 'f', ctrlKey: true });
	await sleep(300);
	check('Ctrl+F öffnet das Suchfeld', await js(win, `document.querySelector('.monaco-editor .find-widget.visible') !== null`));
	await key(win, { key: 'Escape' });

	// --- Rechtsklickmenü = Bearbeiten-Menü ------------------------------------------------------------------------------------
	await js(win, `document.querySelector('.monaco-editor .view-lines').dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 300, clientY: 200, button: 2 }))`);
	await sleep(200);
	const ctxItems = await js(win, `[...document.querySelectorAll('.menu-dropdown .menu-label')].map((e) => e.textContent).join()`);
	check('Rechtsklick im Editor zeigt das Bearbeiten-Menü', /Cut,Copy,Paste,Select All,Find/.test(ctxItems), ctxItems);
	await js(win, `document.body.click()`);

	// --- Sprungliste (rechte Seitenleiste; ausführlich im Szenario JumpList) ---------------------------------------
	const source = ['Type Player', '\tField x', 'End Type', '', '.start', 'Function Main()', 'End Function', 'Function Helper()', 'End Function', ''].join('\n');
	await js(win, `${edApi}.editor.getModel().setValue(${JSON.stringify(source)})`);
	await sleep(500);
	const sections = await js(win, `[...document.querySelectorAll('.sidebar-right .outline-section')].map((b) => b.dataset.section + ':' + b.textContent.replace(/^\\S+ /, '')).join()`);
	check('Sprungliste: Abschnitte mit Anzahl', sections === 'functions:Functions (2),types:Types (1),labels:Labels (1)', sections);
	const funcs = await js(win, `[...document.querySelectorAll('.outline-item[data-section="functions"]')].map((e) => e.querySelector('.outline-name').textContent + ':' + e.dataset.line).join()`);
	check('Sprungliste: Functions mit Zeile', funcs === 'Main:6,Helper:8', funcs);
	await js(win, `document.querySelectorAll('.outline-item[data-section="functions"]')[1].click()`);
	await sleep(150);
	check('Klick auf einen Eintrag setzt den Cursor auf die Zeile', await js(win, `${edApi}.editor.getPosition().lineNumber === 8`));
	// die Sprungliste folgt Änderungen
	await js(win, `${edApi}.editor.getModel().setValue('Function Neu()\\nEnd Function\\n')`);
	await sleep(500);
	check('Sprungliste folgt dem Text', await js(win, `[...document.querySelectorAll('.sidebar-right .outline-section')].map((b) => b.dataset.section).join()`) === 'functions');

	check('Keine Fehler auf der Konsole der Seite', errors.length === 0, errors.slice(0, 3).join(' || '));
	win.destroy();
	hostService.setLaunchArgs(['electron', 'app'], false, dir);
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

// Theme-Import/-Export und blitzide.prefs über die Knöpfe der Einstellungsseite
// (P8). Die System-Dialoge beantwortet der Stub; geprüft wird auch, was die IDE
// ihnen mitgibt (Titel, Filter, vorgeschlagener Name). Erwartet die offene
// Einstellungsseite mit dem Theme "handarbeit".
async function scenarioThemeFiles(win, dir, themesDir) {
	const asked = [];
	dialogService.setImpl({
		open: async (o) => { asked.push(o); return dialogStub.openAnswers.shift() ?? null; },
		save: async (o) => { asked.push(o); return dialogStub.saveAnswers.shift() ?? null; },
		folder: async () => dialogStub.folderAnswers.shift() ?? null
	});
	const click = (action) => js(win, `document.querySelector('[data-action="${action}"]').click()`);
	const until = async (fn, timeout = 5000) => {
		const end = Date.now() + timeout;
		while (Date.now() < end) { if (fn()) return true; await sleep(50); }
		return false;
	};
	const themeNow = () => js(win, `window.__ide.app.settings.get('workbench.theme')`);
	const dialogOpen = () => waitFor(win, `document.querySelector('.dialog') !== null`, 3000);
	const filterOf = (o) => (o && o.filters ? o.filters.map((f) => f.extensions.join('+')).join() : '');
	const outDir = path.join(dir, 'weitergeben');
	fs.mkdirSync(outDir, { recursive: true });

	// Export des eigenen Themes
	const exported = path.join(outDir, 'handarbeit.json');
	dialogStub.saveAnswers.push(exported);
	await click('themes.export');
	const exportOk = await until(() => fs.existsSync(exported));
	const ex = exportOk ? JSON.parse(fs.readFileSync(exported, 'utf8')) : {};
	const exOpts = asked.at(-1) || {};
	check('Theme-Export: Dialog mit Titel, JSON-Filter und Vorschlag "handarbeit.json", Datei geschrieben',
		exOpts.title === 'Export theme' && exOpts.defaultPath === 'handarbeit.json' && filterOf(exOpts) === 'json' &&
		ex.label === 'Handarbeit' && ex.editor && ex.editor.background === '#ffffee',
		`${exOpts.title} | ${exOpts.defaultPath} | ${filterOf(exOpts)} | ${ex.label}`);

	// Export eines mitgelieferten Themes: Name ausgeschrieben, nicht der Textschlüssel
	const exportedBuiltin = path.join(outDir, 'classic.json');
	dialogStub.saveAnswers.push(exportedBuiltin);
	await js(win, `void window.__ide.app.commands.execute('themes.export', 'blitz-classic'); 0`);
	await until(() => fs.existsSync(exportedBuiltin));
	const exB = fs.existsSync(exportedBuiltin) ? JSON.parse(fs.readFileSync(exportedBuiltin, 'utf8')) : {};
	check('Theme-Export: mitgeliefertes Theme trägt seinen Namen, nicht den Textschlüssel',
		asked.at(-1).defaultPath === 'blitz-classic.json' && exB.label === 'Blitz3D Classic', `${asked.at(-1).defaultPath} | ${exB.label}`);

	// Import einer weitergegebenen Datei
	const shared = path.join(outDir, 'geteilt.json');
	fs.writeFileSync(shared, JSON.stringify({ ...ex, id: 'geteilt', label: 'Geteilt', editor: { ...ex.editor, background: '#eeffee' } }));
	dialogStub.openAnswers.push([shared]);
	await click('themes.import');
	const imported = await waitFor(win, `window.__ide.app.services.get('themes').isUser('geteilt') && window.__ide.app.settings.get('workbench.theme') === 'geteilt'`, 5000);
	const imOpts = asked.at(-1) || {};
	check('Theme-Import: Dialog mit Titel und JSON-Filter; Theme landet im Ordner und wird aktiv',
		imported && imOpts.title === 'Import theme' && filterOf(imOpts) === 'json' && fs.existsSync(path.join(themesDir, 'geteilt.json')),
		`${imported} | ${imOpts.title} | ${filterOf(imOpts)} | ${fs.existsSync(themesDir) ? fs.readdirSync(themesDir).join() : ''}`);

	// Gleiche id noch einmal: Rückfrage; Nein lässt alles, Ja ersetzt
	fs.writeFileSync(shared, JSON.stringify({ ...ex, id: 'geteilt', label: 'Geteilt', editor: { ...ex.editor, background: '#ddffdd' } }));
	dialogStub.openAnswers.push([shared]);
	await click('themes.import');
	const askedReplace = await dialogOpen();
	await clickDialog(win, 'no');
	await sleep(300);
	const afterNo = await js(win, `window.__ide.app.services.get('themes').current().editor.background`);
	dialogStub.openAnswers.push([shared]);
	await click('themes.import');
	await dialogOpen();
	await clickDialog(win, 'yes');
	const replaced = await waitFor(win, `window.__ide.app.services.get('themes').current().editor.background === '#ddffdd'`, 5000);
	check('Theme-Import: vorhandene id fragt nach; Nein behält, Ja ersetzt', askedReplace && afterNo === '#eeffee' && replaced, `${askedReplace} | ${afterNo} | ${replaced}`);

	// Kaputte Datei: Meldung, nichts ändert sich; Abbrechen im Dialog: gar nichts
	const broken = path.join(outDir, 'kaputt.json');
	fs.writeFileSync(broken, '{ kein json');
	dialogStub.openAnswers.push([broken]);
	await click('themes.import');
	const brokenMsg = await dialogOpen();
	await clickDialog(win, 'ok');
	await click('themes.import'); // Stub ohne Antwort = Abbrechen
	await sleep(300);
	check('Theme-Import: kaputte Datei meldet sich, Abbrechen tut nichts; Theme bleibt',
		brokenMsg && await themeNow() === 'geteilt' && await js(win, `document.querySelector('.dialog') === null`));

	// blitzide.prefs der Original-IDE (Windows-1252, CRLF, Hexfarben ohne führende Nullen)
	const before = await js(win, `JSON.stringify(['editor.tabSize', 'editor.blockCursor', 'editor.fontFamily', 'editor.fontSize'].map((k) => window.__ide.app.settings.get(k)))`);
	const prefs = path.join(outDir, 'blitzide.prefs');
	fs.writeFileSync(prefs, Buffer.from(['prg_debug\t1', 'win_maximized\t1', 'font_editor\tCourier New 11', 'font_tabs\tverdana 8',
		'rgb_bkgrnd\t225588', 'rgb_string\tff66', 'rgb_ident\tffffff', 'rgb_keyword\taaffff', 'rgb_comment\tffee00',
		'rgb_digit\t33ffdd', 'rgb_default\teeeeee', 'edit_tabs\t3', 'edit_blkcursor\t1', 'cmd_line\t', 'file_recent\tC:\\Spiele\\Größe.bb', ''].join('\r\n'), 'latin1'));
	dialogStub.openAnswers.push([prefs]);
	await click('importPrefs');
	const prefsOk = await waitFor(win, `window.__ide.app.services.get('themes').current().label === 'Blitz3D (imported)'`, 5000);
	const prOpts = asked.at(-1) || {};
	const got = await js(win, `(() => { const s = window.__ide.app.settings, th = window.__ide.app.services.get('themes').current();
		return [th.editor.background, th.editor.string, s.get('editor.tabSize'), s.get('editor.blockCursor'), s.get('editor.fontFamily'), s.get('editor.fontSize')].join('|'); })()`);
	check('blitzide.prefs: Dialog mit Titel und .prefs-Filter; Farben, Tabbreite, Blockcursor und Schrift übernommen',
		prefsOk && prOpts.title === 'Import Blitz3D colours' && filterOf(prOpts) === 'prefs' &&
		got === `#225588|#00ff66|3|true|'Courier New', Consolas, monospace|15`,
		`${prOpts.title} | ${filterOf(prOpts)} | ${got}`);

	const partial = path.join(outDir, 'halb.prefs');
	fs.writeFileSync(partial, 'rgb_bkgrnd\t225588\r\n');
	const themeBefore = await themeNow();
	dialogStub.openAnswers.push([partial]);
	await click('importPrefs');
	const partialMsg = await dialogOpen();
	await clickDialog(win, 'ok');
	await sleep(200);
	check('blitzide.prefs: unvollständige Datei meldet sich, kein neues Theme',
		partialMsg && await themeNow() === themeBefore &&
		await js(win, `window.__ide.app.services.get('themes').all().filter((t) => t.label === 'Blitz3D (imported)').length`) === 1);

	// Editor-Einstellungen zurück, die weiteren Prüfungen erwarten die Vorgaben
	await js(win, `(() => { const v = ${before}; ['editor.tabSize', 'editor.blockCursor', 'editor.fontFamily', 'editor.fontSize'].forEach((k, i) => window.__ide.app.settings.set(k, v[i])); return 0; })()`);
	dialogService.setImpl({
		open: async () => dialogStub.openAnswers.shift() ?? null,
		save: async () => dialogStub.saveAnswers.shift() ?? null,
		folder: async () => dialogStub.folderAnswers.shift() ?? null
	});
}

async function scenarioBuild() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-ui-'));
	const good = path.join(dir, 'hallo.bb');
	const bad = path.join(dir, 'kaputt.bb');
	const slow = path.join(dir, 'lang.bb');
	fs.writeFileSync(good, '; beendet sich sofort\r\nEnd\r\n');
	fs.writeFileSync(bad, 'For i = 1 To 3\r\nPrint i\r\n');
	fs.writeFileSync(slow, '; wartet, bis man es stoppt\r\nDelay 60000\r\nEnd\r\n');
	hostService.setLaunchArgs(['electron', 'app', good], false, dir);
	const { win, errors, started } = await openWindow(dir);
	check('Bauen: IDE gestartet', started);
	if (!started) return win.destroy();
	await waitFor(win, `window.__ide.app.documents.active !== null && window.__ide.app.services.get('toolchain').info?.available === true`, 10000);
	const info = await js(win, `window.__ide.app.services.get('toolchain').info`);
	if (!info || !info.available) {
		console.log('SKIP  Bauen: kein Compiler gefunden');
		win.destroy();
		return;
	}
	const outputLines = () => js(win, `[...document.querySelectorAll('.output-line')].map((e) => e.textContent)`);
	const statusText = () => js(win, `document.querySelector('[data-status="build.status"]')?.textContent ?? null`);

	// --- Programm-Menü -----------------------------------------------------------------------
	await js(win, `document.querySelector('.menu-title[data-menu="program"]').click()`);
	const menu = await js(win, `[...document.querySelectorAll('.menu-dropdown > .menu-item, .menu-dropdown > .menu-separator')].map((el) =>
		el.classList.contains('menu-separator') ? '-' : el.querySelector('.menu-label').textContent + (el.querySelector('.menu-key').textContent ? ' [' + el.querySelector('.menu-key').textContent + ']' : '') + (el.classList.contains('disabled') ? ' (aus)' : '') + (el.querySelector('.menu-check').textContent ? ' ✓' : ''))`);
	check('Programm-Menü wie im Original (dazu Spielordner, Stop und Steam), Debug ist an',
		menu.join('|') === 'Run program [F5]|Run program again [F6] (aus)|Check for errors [F7]|Create Executable...|Create Game Folder... (aus)|-|Stop program [Shift+F5] (aus)|-|Program Command Line...|Debug Enabled? ✓|-|Set Up Steam (experimental)...|Upload to Steam (experimental)... (aus)',
		menu.join('|'));
	await js(win, `document.body.click()`);
	check('Symbolleiste hat Ausschneiden, Kopieren, Einfügen, Suchen, Starten',
		await js(win, `[...document.querySelectorAll('.toolbar-button')].map((b) => b.dataset.command).join()`) ===
		'file.new,file.open,file.save,file.close,edit.cut,edit.copy,edit.paste,edit.find,program.run');

	// --- F5 auf einer benannten Datei ------------------------------------------------------------
	await js(win, `${edApi}.editor.focus()`);
	await key(win, { key: 'F5' });
	check('F5: der Ausgabe-Reiter füllt sich mit "Compiling..." und "Executing..."',
		await waitFor(win, `[...document.querySelectorAll('.output-line')].some((e) => e.textContent === 'Executing...')`, 60000));
	check('F5: Programm beendet, nichts mehr in Arbeit',
		await waitFor(win, `window.__ide.app.context.get('program.running') === false && window.__ide.app.context.get('build.compiling') === false`, 20000));
	const lines = await outputLines();
	check('Ausgabe: Building, die Phasen des Compilers, Built in ... s, Executing',
		lines[0] === 'Building hallo.bb' && lines.includes('Compiling C++...') && lines.some((l) => /^Built in \d+\.\d s\.$/.test(l)) && lines.at(-1) === 'Executing...',
		lines.join(' | '));
	check('Der Ausgabe-Reiter war beim Bauen vorn', await js(win, `document.querySelector('.panel-tab.active').textContent === 'Output'`));
	check('Auto-Scroll: die letzte Zeile ist ganz sichtbar (nicht unter dem Panelrand)',
		await js(win, `(() => {
			const last = document.querySelector('.output-list').lastElementChild.getBoundingClientRect();
			const panel = document.querySelector('.panel-body').getBoundingClientRect();
			return last.bottom <= panel.bottom + 1 && last.top >= panel.top;
		})()`));
	// Der Testordner ist zugleich der Benutzerordner: themes/ und packages/ gehören der IDE
	check('Neben der Quelle bleibt nichts liegen', !fs.existsSync(path.join(dir, 'hallo.exe')) && fs.readdirSync(dir).filter((n) => !n.endsWith('.json') && n !== 'themes' && n !== 'packages').sort().join() === 'hallo.bb,kaputt.bb,lang.bb', fs.readdirSync(dir).sort().join());
	check('F6 ist jetzt frei (es gibt etwas Gebautes)', await js(win, `window.__ide.app.commands.isEnabled('program.rerun')`));

	// --- F7 auf einer Datei mit Fehler: Marker, Cursor, Dialog, Ausgabe ----------------------------------
	dialogStub.openAnswers.push([bad]);
	await key(win, { key: 'o', ctrlKey: true });
	await waitFor(win, `window.__ide.app.documents.active?.title === 'kaputt.bb'`, 5000);
	await js(win, `void window.__ide.app.run('program.check'); 0`);
	await waitFor(win, `document.querySelector('.dialog') !== null`, 60000);
	const errText = await js(win, `document.querySelector('.dialog-text').textContent`);
	check('Fehler: Meldungsdialog wie im Original', /NEXT/i.test(errText), errText);
	await clickDialog(win, 'ok');
	await sleep(200);
	const markers = await js(win, `${edApi}.api.editor.getModelMarkers({ owner: 'blitzcc' }).map((m) => [m.startLineNumber, m.startColumn, m.severity === 8])`);
	check('Fehler: roter Marker im Editor an der Stelle des Compilers', markers.length === 1 && markers[0][2] === true, JSON.stringify(markers));
	check('Fehler: Cursor steht an der Fehlerstelle',
		await js(win, `${edApi}.editor.getPosition().lineNumber === ${markers[0]?.[0] ?? 0}`));
	const errLines = await outputLines();
	check('Fehler: Zeile "datei:z:s: Meldung" im Ausgabe-Reiter, angeklickt springt sie',
		errLines.some((l) => /^kaputt\.bb:\d+:\d+: /.test(l)) &&
		await js(win, `document.querySelector('.panel-tab.active').textContent === 'Output' && document.querySelector('.output-line.link') !== null`), errLines.join(' | '));
	await waitFor(win, `window.__ide.app.context.get('build.compiling') === false`, 20000);

	// --- Fehler-Marker verschwinden beim nächsten Bau --------------------------------------------------------
	await js(win, `window.__ide.app.documents.activate(window.__ide.app.documents.find(${JSON.stringify(good)}).id)`);
	await js(win, `void window.__ide.app.run('program.check'); 0`);
	await waitFor(win, `window.__ide.app.context.get('build.compiling') === false && [...document.querySelectorAll('.output-line')].some((e) => e.textContent === 'No errors found.')`, 60000);
	check('Prüfen ohne Fehler: "No errors found.", Marker weg',
		await js(win, `${edApi}.api.editor.getModelMarkers({ owner: 'blitzcc' }).length === 0`));

	// --- Namenloser Tab: läuft aus dem Temp-Ordner, bleibt namenlos ----------------------------------------------------
	await key(win, { key: 'n', ctrlKey: true });
	await waitFor(win, `window.__ide.app.documents.active?.kind === 'scratch'`, 3000);
	await setEditorText(win, '; namenlos\nEnd\n');
	await key(win, { key: 'F5' });
	check('Namenloser Tab: F5 baut und startet ihn',
		await waitFor(win, `[...document.querySelectorAll('.output-line')].some((e) => e.textContent === 'Executing...')`, 60000));
	await waitFor(win, `window.__ide.app.context.get('program.running') === false`, 20000);
	check('Namenloser Tab: bleibt namenlos und ungespeichert', await js(win, `window.__ide.app.documents.active.uri === null && window.__ide.app.documents.active.dirty`));
	// und Fehler im namenlosen Tab landen im Tab
	await setEditorText(win, 'For i = 1 To 3\n');
	await js(win, `void window.__ide.app.run('program.check'); 0`);
	await waitFor(win, `document.querySelector('.dialog') !== null`, 60000);
	await clickDialog(win, 'ok');
	await sleep(200);
	check('Namenloser Tab: der Fehler steht im Tab, es entsteht kein zweiter',
		await js(win, `${edApi}.api.editor.getModelMarkers({ owner: 'blitzcc' }).length === 1`) &&
		await js(win, `window.__ide.app.documents.list().every((d) => !/untitled\\.bb$/.test(d.uri || ''))`));
	await waitFor(win, `window.__ide.app.context.get('build.compiling') === false`, 20000);

	// --- Kommandozeile über den Dialog ---------------------------------------------------------------------------------------
	await js(win, `void window.__ide.app.run('program.commandLine'); 0`);
	await waitFor(win, `document.querySelector('.dialog-input') !== null`, 3000);
	check('Kommandozeile: Dialog mit Eingabefeld und Beschriftung',
		await js(win, `document.querySelector('.dialog-label').textContent === 'Program command line:' && document.activeElement === document.querySelector('.dialog-input')`));
	await js(win, `(() => { const i = document.querySelector('.dialog-input'); i.value = '-w level1'; })()`);
	// der Dialog hört am document, nicht am window
	await js(win, `document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))`);
	await sleep(200);
	check('Kommandozeile: Enter übernimmt den Text', await js(win, `window.__ide.app.settings.get('program.commandLine') === '-w level1'`));
	await js(win, `window.__ide.app.settings.set('program.commandLine', '')`);

	// --- Stop: ein Programm, das nicht von allein endet ---------------------------------------------------------------------------
	dialogStub.openAnswers.push([slow]);
	await key(win, { key: 'o', ctrlKey: true });
	await waitFor(win, `window.__ide.app.documents.active?.title === 'lang.bb'`, 5000);
	await key(win, { key: 'F5' });
	check('Stop: das lange Programm läuft', await waitFor(win, `window.__ide.app.context.get('program.running') === true`, 60000));
	check('Stop: Statuszeile "Program running", Stop-Befehl frei',
		await statusText() === 'Program running' && await js(win, `window.__ide.app.commands.isEnabled('program.stop')`));
	await key(win, { key: 'F5', shiftKey: true });
	check('Umschalt+F5 beendet es', await waitFor(win, `window.__ide.app.context.get('program.running') === false`, 15000));
	const afterStop = await outputLines();
	check('Stop: "Program stopped.", kein Fehler in der Ausgabe',
		afterStop.at(-1) === 'Program stopped.' && await js(win, `document.querySelectorAll('.output-error').length === 0`), afterStop.join(' | '));

	// --- F6 ----------------------------------------------------------------------------------------------------------------------------
	await js(win, `window.__ide.app.documents.close(window.__ide.app.documents.find(${JSON.stringify(slow)}).id)`);
	await key(win, { key: 'F6' });
	check('F6: baut die zuletzt gebaute Datei noch einmal (öffnet sie wieder)',
		await waitFor(win, `window.__ide.app.documents.find(${JSON.stringify(slow)}) !== undefined && window.__ide.app.context.get('program.running') === true`, 60000));
	await js(win, `void window.__ide.app.run('program.stop'); 0`);
	await waitFor(win, `window.__ide.app.context.get('program.running') === false`, 15000);

	// --- Programm erstellen ----------------------------------------------------------------------------------------------------------------
	const exe = path.join(dir, 'fertig');
	await js(win, `window.__ide.app.documents.activate(window.__ide.app.documents.find(${JSON.stringify(good)}).id)`);
	dialogStub.saveAnswers.push(exe);
	await js(win, `void window.__ide.app.run('program.publish'); 0`);
	await waitFor(win, `[...document.querySelectorAll('.output-line')].some((e) => /^Creating executable/.test(e.textContent)) && window.__ide.app.context.get('build.compiling') === false`, 60000);
	// Unter Windows ergänzt der Dialog ".exe"; unter Linux heißt das Programm wie gewählt
	const built = process.platform === 'win32' ? `${exe}.exe` : exe;
	check(`Programm erstellen: ${path.basename(built)} entsteht${process.platform === 'win32' ? ' (Endung ergänzt)' : ''}`,
		fs.existsSync(built), fs.readdirSync(dir).join());

	check('Keine Fehler auf der Konsole der Seite', errors.length === 0, errors.slice(0, 3).join(' || '));
	win.destroy();
	hostService.setLaunchArgs(['electron', 'app'], false, dir);
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

// DB5 (DEBUGGER.md): ein echtes Programm anhalten, hineinschauen, ändern, weiterlaufen lassen
async function scenarioDebugger() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-ui-'));
	const game = path.join(dir, 'spiel.bb');
	const loop = path.join(dir, 'schleife.bb');
	fs.writeFileSync(game, [
		'Global punkte = 40', 'Type Gegner', '  Field leben, name$', 'End Type', '', 'Dim welt(250)',
		'g.Gegner = New Gegner', 'g\\name = "Bob"', '', 'Zaehle(2)',
		'DebugLog "punkte " + punkte', 'Print punkte', 'h.Gegner = Null', 'Print h\\leben',
		'Function Zaehle(n)', '  For i = 1 To n', '    punkte = punkte + i', '  Next', 'End Function', ''
	].join('\r\n'));
	fs.writeFileSync(loop, 'Repeat\r\n  i = i + 1\r\n  Delay 5\r\nForever\r\n');
	hostService.setLaunchArgs(['electron', 'app', game], false, dir);
	const { win, errors, started } = await openWindow(dir, { offscreen: Boolean(process.env.UI_SHOT) });
	check('Debugger: IDE gestartet', started);
	if (!started) return win.destroy();
	await waitFor(win, `window.__ide.app.documents.active !== null && window.__ide.app.services.get('toolchain').info?.available === true`, 10000);
	if (!(await js(win, `Boolean(window.__ide.app.services.get('toolchain').info?.available)`))) {
		console.log('SKIP  Debugger: kein Compiler gefunden');
		win.destroy();
		return;
	}
	const shot = async (name) => {
		if (process.env.UI_SHOT) fs.writeFileSync(path.join(process.env.UI_SHOT, `${name}.png`), (await win.webContents.capturePage()).toPNG());
	};
	const ctxKey = (k) => js(win, `window.__ide.app.context.get('${k}')`);
	const lineOf = (cls) => js(win, `(() => { const m = ${edApi}.editor.getModel(); return m.getAllDecorations().filter((d) => (d.options.className || '') === '${cls}').map((d) => d.range.startLineNumber).join(); })()`);
	const points = () => js(win, `${edApi}.editor.getModel().getAllDecorations().filter((d) => /debug-point/.test(d.options.glyphMarginClassName || '') && !/hint/.test(d.options.glyphMarginClassName)).map((d) => d.range.startLineNumber).join()`);
	const rows = () => js(win, `[...document.querySelectorAll('.debug-row')].map((r) => r.querySelector('.debug-name').textContent + (r.querySelector('.debug-value') ? ' = ' + r.querySelector('.debug-value').textContent : ''))`);
	const calls = () => js(win, `[...document.querySelectorAll('.debug-call')].map((r) => r.textContent).join('|')`);
	const haltedAt = (line, cls = 'debug-line') =>
		waitFor(win, `window.__ide.app.context.get('debug.halted') && ${edApi}.editor.getModel().getAllDecorations().some((d) => d.options.className === '${cls}' && d.range.startLineNumber === ${line})`, 60000);
	const twisty = (dataPath) => js(win, `document.querySelector('.debug-row[data-path=' + JSON.stringify(${JSON.stringify(dataPath)}) + ']').click()`);

	// --- Haltepunkte: Rand und F9 ------------------------------------------------------------
	await js(win, `${edApi}.editor.focus(); ${edApi}.editor.setPosition({ lineNumber: 9, column: 1 }); 0`);
	await key(win, { key: 'F9' });
	check('Haltepunkt: F9 setzt ihn auf die Zeile des Cursors', await points() === '9', await points());
	const margin = await js(win, `(() => {
		const ed = ${edApi}.editor; const box = ed.getDomNode().getBoundingClientRect(); const info = ed.getLayoutInfo();
		return { x: Math.round(box.left + info.glyphMarginLeft + info.glyphMarginWidth / 2), y: Math.round(box.top + ed.getTopForLineNumber(13) - ed.getScrollTop() + 8) };
	})()`);
	// Ein verstecktes Fenster zeichnet verzögert: erst klicken, wenn der Rand da ist
	check('Haltepunkt: der Editor hat einen Rand dafür',
		await waitFor(win, `Boolean(document.elementFromPoint(${margin.x}, ${margin.y})?.closest('.margin'))`, 5000),
		await js(win, `document.elementFromPoint(${margin.x}, ${margin.y})?.className`));
	const click = async () => {
		win.webContents.sendInputEvent({ type: 'mouseMove', x: margin.x, y: margin.y });
		win.webContents.sendInputEvent({ type: 'mouseDown', x: margin.x, y: margin.y, button: 'left', clickCount: 1 });
		win.webContents.sendInputEvent({ type: 'mouseUp', x: margin.x, y: margin.y, button: 'left', clickCount: 1 });
		await sleep(200);
	};
	await click();
	check('Haltepunkt: Klick an den Rand setzt ihn', await points() === '9,13', await points());
	await js(win, `${edApi}.editor.executeEdits('t', [{ range: { startLineNumber: 10, startColumn: 1, endLineNumber: 10, endColumn: 1 }, text: '; neu\\n' }]); 0`);
	check('Haltepunkt: wandert beim Bearbeiten mit', await points() === '9,14', await points());
	await js(win, `${edApi}.editor.trigger('t', 'undo', null); 0`);
	check('Haltepunkt: und beim Rückgängigmachen zurück', await points() === '9,13', await points());
	await click();
	check('Haltepunkt: zweiter Klick entfernt ihn', await points() === '9', await points());

	// --- Starten, anhalten ---------------------------------------------------------------------
	check('Vor dem Start: keine Knöpfe, keine Ansichten des Debuggers',
		await js(win, `!document.querySelector('.toolbar-button[data-command^="debug."]') && [...document.querySelectorAll('.debug-view')].every((v) => v.hidden)`));
	await js(win, `window.__ide.app.settings.set('workbench.showRightSidebar', false)`);
	await key(win, { key: 'F5' });
	check('Halt: auf der nächsten Anweisung nach der leeren Zeile', await haltedAt(10), await lineOf('debug-line'));
	check('Haltepunkt: ist auf diese Zeile gerückt', await points() === '10', await points());
	await sleep(100);
	check('Halt: Knöpfe in der Symbolleiste, Ansichten rechts, auch bei ausgeblendeter Leiste',
		await js(win, `[...document.querySelectorAll('.toolbar-button')].slice(-6).map((b) => b.dataset.command + (b.disabled ? '-' : '')).join()`) ===
			'debug.continue,debug.pause-,debug.stepOver,debug.stepInto,debug.stepOut,program.stop' &&
		await js(win, `!document.querySelector('.sidebar-right').hidden && document.querySelector('.view[data-view="outline"]').hidden && !document.querySelector('.view[data-view="debug.variables"]').hidden`));
	let list = await rows();
	check('Variablen: Lokal aufgeklappt, Global zu',
		list[0] === 'Local' && list.includes('g.Gegner = {leben = 0, name$ = "Bob"}') && list.includes('Global') && !list.some((l) => l.startsWith('punkte')), list.join(' | '));
	await twisty('Global');
	await waitFor(win, `document.querySelector('.debug-row[data-path="Global/welt"]') !== null`, 5000);
	await twisty('Global/welt');
	await waitFor(win, `[...document.querySelectorAll('.debug-name')].some((e) => e.textContent === '200 … 250')`, 5000);
	list = await rows();
	check('Variablen: großes Feld in Blöcken', list.includes('punkte = 40') && list.includes('welt = (250)') && list.includes('0 … 99') && list.includes('200 … 250'), list.join(' | '));
	await twisty('Global/welt');

	// --- Schritte ---------------------------------------------------------------------------------
	await key(win, { key: 'F11' });
	check('F11: hinein in die Funktion', await haltedAt(16), await lineOf('debug-line'));
	check('Aufrufliste: Funktion und Hauptprogramm', await calls() === 'Zaehlespiel.bb:16|main programspiel.bb:10', await calls());
	await key(win, { key: 'F10' });
	check('F10: eine Anweisung weiter', await haltedAt(17));
	await key(win, { key: 'F10' });
	await waitFor(win, `[...document.querySelectorAll('.debug-row')].some((r) => r.textContent.includes('punkte=41'))`, 5000);
	check('Variablen: geänderter Wert ist hervorgehoben',
		await js(win, `document.querySelector('.debug-row[data-path="Global/punkte"] .debug-value').classList.contains('changed') && document.querySelectorAll('.debug-value.changed').length <= 2`));
	await js(win, `document.querySelectorAll('.debug-call')[1].click()`);
	check('Aufrufliste: Klick zeigt den Aufrufer', await haltedAt(10, 'debug-line caller') && (await rows()).some((l) => l.startsWith('g.Gegner')));

	// --- Überwachen und Mauszeiger ------------------------------------------------------------------
	await js(win, `(() => { const i = document.querySelector('.debug-add'); i.value = 'g'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })()`);
	await js(win, `${edApi}.editor.setPosition({ lineNumber: 11, column: 25 }); window.__ide.app.run('debug.addWatch'); 0`);
	await waitFor(win, `document.querySelectorAll('.debug-watches .debug-row').length === 2`, 5000);
	const watches = () => js(win, `[...document.querySelectorAll('.debug-watches .debug-row')].map((r) => r.querySelector('.debug-name').textContent + ' = ' + r.querySelector('.debug-value').textContent).join('|')`);
	check('Überwachen: Eingabefeld und Befehl am Cursor', await watches() === 'g = {leben = 0, name$ = "Bob"}|punkte = 41', await watches());
	await js(win, `document.querySelector('.debug-watches .debug-row').click()`);
	await waitFor(win, `document.querySelectorAll('.debug-watches .debug-row').length === 4`, 5000);
	check('Überwachen: ein Objekt lässt sich aufklappen', await js(win, `document.querySelectorAll('.debug-watches .debug-row').length === 4`));
	await js(win, `document.querySelector('.debug-watches .debug-row').click()`);
	await js(win, `${edApi}.editor.setPosition({ lineNumber: 8, column: 4 }); ${edApi}.editor.focus(); ${edApi}.editor.trigger('t', 'editor.action.showHover', null); 0`);
	check('Mauszeiger: zeigt den Wert des Ausdrucks',
		await waitFor(win, `[...document.querySelectorAll('.monaco-hover')].some((e) => e.textContent.replace(/\\u00a0/g, ' ').includes('g\\\\name = "Bob"'))`, 5000),
		await js(win, `[...document.querySelectorAll('.monaco-hover')].map((e) => e.textContent).join('|')`));
	await shot('debugger-hover');
	await js(win, `${edApi}.editor.setPosition({ lineNumber: 1, column: 1 }); 0`);

	// --- Werte ändern ---------------------------------------------------------------------------------
	const edit = async (value) => {
		await js(win, `document.querySelector('.debug-row[data-path="Global/punkte"] .debug-value').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))`);
		await js(win, `(() => { const i = document.querySelector('.debug-input'); i.value = ${JSON.stringify(value)}; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })()`);
		await sleep(300);
	};
	await edit('viel');
	check('Ändern: Unsinn wird mit Grund abgelehnt', await js(win, `document.querySelector('.debug-input.bad') !== null && /whole number/.test(document.querySelector('.debug-note').textContent)`));
	await js(win, `document.querySelector('.debug-input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
	await edit('1000');
	check('Ändern: Doppelklick, Zahl, Enter', (await rows()).includes('punkte = 1000'), (await rows()).join(' | '));
	check('Überwachen: folgt der Änderung', /punkte = 1000$/.test(await watches()), await watches());
	await js(win, `document.querySelector('.debug-watches .debug-remove').click()`);
	await sleep(200);
	check('Überwachen: entfernen', await watches() === 'punkte = 1000', await watches());
	await shot('debugger-halt');
	await key(win, { key: 'F11', shiftKey: true });
	check('Umschalt+F11: zurück beim Aufrufer', await haltedAt(11) || await haltedAt(10), await lineOf('debug-line'));

	// --- Weiter bis zum Laufzeitfehler -------------------------------------------------------------------
	await key(win, { key: 'F5' });
	check('F5 im Halt: weiter, bis zum Laufzeitfehler', await haltedAt(14, 'debug-line failed'), await lineOf('debug-line failed'));
	await sleep(200);
	check('Laufzeitfehler: Meldung über der Zeile, kein Dialog',
		/Object does not exist/.test(await js(win, `document.querySelector('.debug-error')?.textContent ?? ''`)) && !(await dialogOpen(win)),
		await js(win, `document.querySelector('.debug-error')?.textContent ?? ''`));
	check('Laufzeitfehler: nur noch ansehen, keine Schritte',
		await ctxKey('debug.failed') && await js(win, `!window.__ide.app.commands.isEnabled('debug.stepOver') && window.__ide.app.commands.isEnabled('debug.continue')`));
	const logged = await js(win, `[...document.querySelectorAll('.debug-log .output-line')].map((e) => e.textContent).join('|')`);
	check('Debug-Log: eigener Reiter mit der Zeile des Programms',
		/^punkte 10\d\d$/.test(logged) && await js(win, `[...document.querySelectorAll('.panel-tab')].some((b) => b.textContent === 'Debug log')`), logged);
	check('Ausgabe: was das Programm bis zum Halt geschrieben hat, ist schon da',
		await js(win, `[...document.querySelectorAll('.view[data-view="output"] .output-line')].at(-1).textContent`) === '1002');
	await shot('debugger-error');
	await key(win, { key: 'F5' });
	check('Danach endet das Programm, der Debugger räumt auf',
		await waitFor(win, `!window.__ide.app.context.get('debug.active') && !window.__ide.app.context.get('program.running')`, 15000));
	await sleep(200);
	check('Nach dem Ende: Leiste wieder wie vorher, keine Zeile markiert, Log bleibt',
		await js(win, `document.querySelector('.sidebar-right').hidden && !document.querySelector('.toolbar-button[data-command^="debug."]') && document.querySelectorAll('.debug-log .output-line').length === 1 && !document.querySelector('.debug-error')`) &&
		await lineOf('debug-line failed') === '');
	const out = await js(win, `[...document.querySelectorAll('.view[data-view="output"] .output-line')].map((e) => e.textContent).join(' | ')`);
	check('Ausgabe: der geänderte Wert und der Fehler mit Datei und Zeile', /\| 10\d\d \|/.test(out) && /Object does not exist.*spiel\.bb.*14/.test(out), out);
	await js(win, `window.__ide.app.settings.set('workbench.showRightSidebar', true)`);

	// --- Anhalten, Quelltext ändern, beenden ---------------------------------------------------------------
	dialogStub.openAnswers.push([loop]);
	await key(win, { key: 'o', ctrlKey: true });
	await waitFor(win, `window.__ide.app.documents.active?.title === 'schleife.bb'`, 5000);
	await key(win, { key: 'F5' });
	check('Endlosschleife: läuft', await waitFor(win, `window.__ide.app.context.get('debug.active') && window.__ide.app.context.get('program.running')`, 60000));
	await sleep(300);
	await js(win, `document.querySelector('.toolbar-button[data-command="debug.pause"]').click()`);
	check('Anhalten: hält mitten in der Schleife', await waitFor(win, `window.__ide.app.context.get('debug.halted')`, 5000) && Number(await js(win, `${edApi}.editor.getPosition().lineNumber`)) <= 4);
	await sleep(200);
	check('Anhalten: Statuszeile sagt es, die Sprungliste steht darunter',
		await js(win, `document.querySelector('[data-status="debug.status"]')?.textContent === 'Paused' && !document.querySelector('.view[data-view="outline"]').hidden`));
	const before = Number(await lineOf('debug-line'));
	await js(win, `${edApi}.editor.executeEdits('t', [{ range: { startLineNumber: 1, startColumn: 1, endLineNumber: 1, endColumn: 1 }, text: '; neu\\n' }]); 0`);
	await sleep(100);
	check('Quelltext geändert: Hinweis, die Markierung wandert mit',
		await js(win, `!document.querySelector('.debug-note').hidden && /has changed/.test(document.querySelector('.debug-note').textContent)`) && Number(await lineOf('debug-line')) === before + 1);
	await key(win, { key: 'F5', shiftKey: true });
	check('Umschalt+F5: beendet auch ein angehaltenes Programm',
		await waitFor(win, `!window.__ide.app.context.get('debug.active') && !window.__ide.app.context.get('program.running')`, 15000));

	// --- Gemerkt, und nie in der Quelle ------------------------------------------------------------------------
	await sleep(500);
	const state = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'));
	check('Haltepunkte: in state.json gemerkt, nicht in der .bb',
		JSON.stringify(state.state['debug.breakpoints']?.map((b) => [path.basename(b.file), b.lines])) === '[["spiel.bb",[10]]]' && !/10/.test(fs.readFileSync(game, 'latin1')),
		JSON.stringify(state.state['debug.breakpoints']));
	check('Überwachen: in state.json gemerkt', JSON.stringify(state.state['debug.watches']) === '["punkte"]');
	check('Debugger: keine Fehler auf der Konsole', errors.length === 0, errors.slice(0, 3).join(' || '));
	win.destroy();
	hostService.setLaunchArgs(['electron', 'app'], false, dir);
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

async function scenarioSidebar() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-ui-'));
	const game = path.join(dir, 'spiel');
	const other = path.join(dir, 'anders');
	fs.mkdirSync(path.join(game, 'daten'), { recursive: true });
	fs.mkdirSync(other);
	fs.writeFileSync(path.join(game, 'haupt.bb'), 'Print 1\r\n');
	fs.writeFileSync(path.join(game, 'karte.bb'), 'Print 2\r\n');
	fs.writeFileSync(path.join(game, 'spiel.exe'), 'MZ');
	fs.writeFileSync(path.join(game, 'SDL3.dll'), 'MZ');
	fs.writeFileSync(path.join(game, 'haupt.bb_bak1'), 'alt');
	fs.writeFileSync(path.join(game, 'daten', 'level.bb'), 'Print 3\r\n');
	fs.writeFileSync(path.join(other, 'fremd.bb'), 'Print 4\r\n');
	hostService.setLaunchArgs(['electron', 'app', path.join(game, 'haupt.bb')], false, dir);
	const { win, errors, started } = await openWindow(dir);
	check('Seitenleiste: IDE gestartet', started);
	if (!started) return win.destroy();
	await waitFor(win, `document.querySelector('.explorer-row') !== null`, 8000);

	const rows = () => js(win, `[...document.querySelectorAll('.explorer-row')].map((r) => (r.classList.contains('dir') ? '/' : '') + r.querySelector('.explorer-name').textContent + (r.classList.contains('active') ? '*' : ''))`);
	check('Seitenleiste sichtbar, zeigt den Ordner der geöffneten Datei',
		await js(win, `!document.querySelector('.sidebar').hidden && document.querySelector('.explorer-title').textContent === 'spiel'`));
	const first = await rows();
	check('Liste: Ordner zuerst, Programme/DLLs/Sicherungskopien ausgeblendet, die aktive Datei markiert',
		first.join() === '/daten,haupt.bb*,karte.bb', first.join());

	// Klick auf eine Datei öffnet sie
	await js(win, `[...document.querySelectorAll('.explorer-row')].find((r) => r.querySelector('.explorer-name').textContent === 'karte.bb').click()`);
	await waitFor(win, `window.__ide.app.documents.active?.title === 'karte.bb'`, 3000);
	check('Klick auf eine Datei öffnet sie in einem Tab und markiert sie',
		await js(win, `document.querySelectorAll('.tab').length === 2`) && (await rows()).includes('karte.bb*'));

	// Klick auf einen Ordner klappt ihn auf und zu
	await js(win, `document.querySelector('.explorer-row.dir').click()`);
	await waitFor(win, `document.querySelectorAll('.explorer-row').length === 4`, 3000);
	const opened = await rows();
	check('Klick auf einen Ordner klappt ihn auf (Inhalt eingerückt)', opened.join() === '/daten,level.bb,haupt.bb,karte.bb*', opened.join());
	check('aufgeklappt: Pfeil nach unten, Level-Datei tiefer eingerückt',
		await js(win, `document.querySelector('.explorer-row.dir').getAttribute('aria-expanded') === 'true' && document.querySelectorAll('.explorer-row')[1].getAttribute('aria-level') === '2'`));
	await js(win, `document.querySelector('.explorer-row.dir').click()`);
	check('zweiter Klick klappt zu', (await rows()).join() === '/daten,haupt.bb,karte.bb*');

	// Eine Datei aus einem Unterordner öffnen: die Liste bleibt im Ordner
	await js(win, `document.querySelector('.explorer-row.dir').click()`);
	await waitFor(win, `document.querySelectorAll('.explorer-row').length === 4`, 3000);
	await js(win, `[...document.querySelectorAll('.explorer-row')].find((r) => r.querySelector('.explorer-name').textContent === 'level.bb').click()`);
	await waitFor(win, `window.__ide.app.documents.active?.title === 'level.bb'`, 3000);
	check('Datei im Unterordner: die Liste bleibt beim Ordner spiel', await js(win, `document.querySelector('.explorer-title').textContent === 'spiel'`));

	// Tastatur: Pfeile und Enter
	await js(win, `document.querySelectorAll('.explorer-row')[2].focus()`);
	await js(win, `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))`);
	check('Pfeil nach unten bewegt den Fokus', await js(win, `document.activeElement.querySelector('.explorer-name').textContent === 'karte.bb'`));
	await js(win, `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))`);
	await waitFor(win, `window.__ide.app.documents.active?.title === 'karte.bb'`, 3000);
	check('Enter öffnet die Datei', await js(win, `window.__ide.app.documents.active.title === 'karte.bb'`));

	// Ordner fest wählen
	dialogStub.folderAnswers.push(other);
	await js(win, `void window.__ide.app.run('explorer.openFolder'); 0`);
	await waitFor(win, `document.querySelector('.explorer-title').textContent === 'anders'`, 3000);
	check('Open Folder…: die Liste zeigt den gewählten Ordner, ein Pin-Knopf erscheint',
		(await rows()).join() === 'fremd.bb' && await js(win, `document.querySelector('.explorer-button[data-command="explorer.followActive"]') !== null`));
	await js(win, `document.querySelector('.explorer-button[data-command="explorer.followActive"]').click()`);
	await waitFor(win, `document.querySelector('.explorer-title').textContent !== 'anders'`, 3000);
	check('Pin lösen: die Liste folgt wieder der aktiven Datei', await js(win, `document.querySelector('.explorer-title').textContent === 'spiel'`));

	// Neue Datei im Ordner erscheint nach dem Speichern
	fs.writeFileSync(path.join(game, 'neu.bb'), 'Print 5\r\n');
	await js(win, `window.__ide.app.documents.markSaved(window.__ide.app.documents.active.id)`);
	check('Nach dem Speichern liest die Liste neu (neue Datei erscheint)',
		await waitFor(win, `[...document.querySelectorAll('.explorer-name')].some((n) => n.textContent === 'neu.bb')`, 3000));

	// Seitenleiste aus/an (Strg+B), Breite ziehen und merken
	await js(win, `${edApi}.editor.focus()`);
	await key(win, { key: 'b', ctrlKey: true });
	await sleep(150);
	check('Strg+B blendet die Seitenleiste aus', await js(win, `document.querySelector('.sidebar').hidden && document.querySelector('.ide').dataset.sidebar === 'off'`));
	await key(win, { key: 'b', ctrlKey: true });
	await sleep(150);
	check('Strg+B blendet sie wieder ein', await js(win, `!document.querySelector('.sidebar').hidden`));

	const before = await js(win, `document.querySelector('.sidebar').getBoundingClientRect().width`);
	await js(win, `(() => {
		const sash = document.querySelector('.sash');
		const x = sash.getBoundingClientRect().left + 2;
		sash.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, clientX: x, button: 0 }));
		document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x + 60 }));
		document.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, clientX: x + 60 }));
	})()`);
	await sleep(150);
	const after = await js(win, `document.querySelector('.sidebar').getBoundingClientRect().width`);
	check('Trenner ziehen ändert die Breite (und merkt sie sich)', Math.abs(after - before - 60) <= 2 && await js(win, `window.__ide.app.state.get('workbench.sidebarWidth') === ${Math.round(after)}`), `${before} -> ${after}`);

	check('Keine Fehler auf der Konsole der Seite', errors.length === 0, errors.slice(0, 3).join(' || '));
	win.destroy();
	hostService.setLaunchArgs(['electron', 'app'], false, dir);
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

// --- Projekte (P9): anlegen, Einstellungen, bauen mit Icon und Version, wieder öffnen --------
/**
 * Spielordner (STEAM.md, ST5), im offenen Projekt von scenarioProject: Liste
 * eintragen, Vorschau, erstellen, das Programm daraus ohne BLTZNXT starten.
 */
async function gameFolderChecks({ win, projDir, projFile, mainFile, setField }) {
	const windows = process.platform === 'win32';
	const shown = [];
	const shot = async (name) => {
		if (!process.env.UI_SHOT) return;
		await sleep(400);
		fs.writeFileSync(path.join(process.env.UI_SHOT, name + '.png'), (await win.webContents.capturePage()).toPNG());
	};
	const dialog = () => js(win, `document.querySelector('.dialog-text')?.textContent || ''`);
	for (const f of ['daten/text.txt', 'daten/roh/alt.txt', 'steam_appid.txt']) {
		fs.mkdirSync(path.dirname(path.join(projDir, f)), { recursive: true });
		fs.writeFileSync(path.join(projDir, f), 'aus der Datei\r\n');
	}
	// Ein Textprogramm: es öffnet kein Fenster
	fs.writeFileSync(mainFile, 'f = ReadFile("daten\\text.txt")\r\nIf f Then Print "gelesen: " + ReadLine(f)\r\nEnd\r\n');

	await js(win, `void window.__ide.app.run('project.settings'); 0`);
	await waitFor(win, `window.__ide.app.context.get('page.id') === 'project'`, 3000);
	await setField('game.files', '../fremd');
	await sleep(300);
	check('Spielordner: ein Eintrag außerhalb wird abgelehnt und nicht gespeichert',
		await js(win, `/not inside the folder/.test(document.querySelector('[data-project-field="game.files"]').closest('.settings-setting').querySelector('.settings-problems').textContent)`) &&
		!('game' in JSON.parse(fs.readFileSync(projFile, 'utf8'))));
	await setField('game.files', 'daten\n!daten/roh\nsteam_appid.txt\n');
	check('Spielordner: die Projektseite zeigt, was die Liste findet und was nicht',
		await waitFor(win, `(() => { const r = document.querySelector('[data-game-preview]'); return !r.hidden && r.querySelector('summary').textContent.startsWith('Files: 1 ') && r.querySelector('pre').textContent === 'daten/text.txt' && r.querySelector('.settings-problems').textContent.includes('steam_appid.txt'); })()`, 5000),
		await js(win, `document.querySelector('[data-game-preview]').textContent`));
	check('Spielordner: die Liste steht in der Projektdatei',
		JSON.stringify(JSON.parse(fs.readFileSync(projFile, 'utf8')).game) === '{"dir":"","files":["daten","!daten/roh","steam_appid.txt"]}');
	await js(win, `document.querySelector('[data-game-preview] details').open = true; document.querySelector('.project-page [data-section="game"]').scrollIntoView({ block: 'start' }); 0`);
	await shot('project-game');

	shellService.setImpl({ openPath: async () => '', showItemInFolder: (p) => shown.push(p), writeText: () => {} });
	const target = path.join(projDir, 'release', `Mein Spiel-${windows ? 'windows' : 'linux'}`);
	const create = async () => {
		await js(win, `void window.__ide.app.run('program.gameFolder'); 0`);
		await waitFor(win, `document.querySelector('.dialog') !== null`, 5000);
	};
	const ready = () => waitFor(win, `/is ready/.test(document.querySelector('.dialog-text')?.textContent || '')`, 90000);
	await create();
	const before = await dialog();
	check('Spielordner: der Dialog nennt Ziel, Dateien und was fehlt',
		before.includes(target) && before.includes('project settings: 1 (') && /Nothing was found for:\s+steam_appid\.txt/.test(before), before);
	await shot('game-folder-ask');
	await clickDialog(win, 'create');
	const done = await ready();
	await shot('game-folder-done');
	check('Spielordner: erstellt', done, await dialog() + ' | ' + await js(win, `window.__ide.app.services.get('build').lines.map((l) => l.text).join(' | ')`));
	if (!done) return;
	await clickDialog(win, 'show');
	await sleep(200);
	check('Spielordner: "Im Dateimanager zeigen" zeigt ihn', shown.join() === target, shown.join());
	const exe = windows ? 'Mein Spiel.exe' : 'Mein Spiel';
	const libs = windows ? ['SDL3.dll', 'SDL3_ttf.dll'] : ['libSDL3.so.0', 'libSDL3_ttf.so.0'];
	const top = fs.readdirSync(target).sort();
	check('Spielordner: nur Programm, SDL, Medien und Lizenzen; daneben die Markierung',
		top.join() === [exe, ...libs, 'daten', 'licenses'].sort().join() && fs.readdirSync(path.join(target, 'daten')).join() === 'text.txt' &&
		fs.existsSync(path.join(target, 'licenses', 'SDL3.txt')) && fs.existsSync(path.join(target, 'licenses', 'README.txt')) &&
		fs.readdirSync(path.dirname(target)).sort().join() === [path.basename(target), path.basename(target) + '.bltzgame'].join(),
		top.join() + ' | ' + fs.readdirSync(path.dirname(target)).join());

	// Wie auf einem Rechner ohne BLTZNXT: an einem anderen Ort, nur mit dem, was das System mitbringt
	const away = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-fremd-')), 'Spiel');
	fs.cpSync(target, away, { recursive: true });
	const sys = process.env.SystemRoot || 'C:\\Windows';
	const run = require('child_process').spawnSync(path.join(away, exe), [], {
		cwd: away, encoding: 'latin1', timeout: 20000, windowsHide: true,
		env: windows ? { SystemRoot: sys, PATH: `${sys}\\System32;${sys}` } : { PATH: '/usr/bin:/bin' }
	});
	check('Spielordner: das Programm läuft an einem anderen Ort ohne BLTZNXT und findet seine Dateien',
		/gelesen: aus der Datei/.test(run.stdout || ''), JSON.stringify({ status: run.status, out: run.stdout, err: run.stderr, error: String(run.error || '') }));
	fs.rmSync(path.dirname(away), { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });

	// Noch einmal, mit einem Spielstand im alten Ordner
	fs.writeFileSync(path.join(target, 'stand.dat'), 'Level 9');
	const trash = path.join(projDir, '..', 'papierkorb');
	filesService.setTrashImpl(async (full) => fs.renameSync(full, trash));
	await create();
	const again = await dialog();
	await shot('game-folder-extra');
	await clickDialog(win, 'create');
	check('Spielordner: was seitdem dazukam, steht im Dialog und geht mit dem alten Ordner in den Papierkorb',
		/stand\.dat/.test(again) && /trash/.test(again) && (await ready()) && fs.existsSync(path.join(trash, 'stand.dat')) && !fs.existsSync(path.join(target, 'stand.dat')), again);
	await clickDialog(win, 'cancel');
	filesService.setTrashImpl(null);
	shellService.setImpl(null);
	// der Rest des Szenarios erwartet eine Datei vorn
	await js(win, `window.__ide.app.documents.activate(window.__ide.app.documents.list().find((d) => d.title === 'hilfe.bb').id); 0`);
}

/**
 * Upload zu Steam (STEAM.md, ST6), im Projekt von scenarioProject nach den
 * Spielordnern: Prüfung mit App 480, dann mit einer anderen App-ID bis zum
 * Start von steamcmd. Das SDK ist nachgebaut, gestartet wird nichts.
 */
async function steamUploadChecks({ win, projDir }) {
	const windows = process.platform === 'win32';
	const steamUpload = require('../electron/services/steam-upload');
	const launched = [];
	steamUpload.setLauncher((script, env) => {
		launched.push({ script, account: env.BLTZNXT_STEAM_ACCOUNT });
		return { ok: true };
	});
	const sdk = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-sdk-'));
	for (const f of ['public/steam/steam_api_flat.h', windows ? 'tools/ContentBuilder/builder/steamcmd.exe' : 'tools/ContentBuilder/builder_linux/steamcmd.sh']) {
		fs.mkdirSync(path.dirname(path.join(sdk, f)), { recursive: true });
		fs.writeFileSync(path.join(sdk, f), '');
	}
	const dialog = () => js(win, `document.querySelector('.dialog-text')?.textContent || ''`);
	const opened = () => waitFor(win, `document.querySelector('.dialog') !== null`, 5000);
	const setSteam = (appId) => js(win, `window.__ide.app.services.get('projects').update((p) => ({ ...p, steam: { ...p.steam, appId: '${appId}' } })).then(() => 0)`);
	await js(win, `window.__ide.app.settings.set('steam.sdkPath', ${JSON.stringify(sdk)}); window.__ide.app.settings.set('steam.account', 'tester_1'); 0`);

	await js(win, `document.querySelector('.menu-title[data-menu="program"]').click()`);
	check('Upload: Eintrag im Menü Programm, mit Projekt aktiv',
		await js(win, `(() => { const e = document.querySelector('.menu-item[data-command="steam.upload"]'); return e && e.querySelector('.menu-label').textContent === 'Upload to Steam (experimental)...' && !e.classList.contains('disabled'); })()`));
	await js(win, `document.body.click()`);

	// App 480 aus dem Projekt: nichts wird gebaut
	const builds = await js(win, `window.__ide.app.services.get('build').lines.length`);
	await js(win, `void window.__ide.app.run('steam.upload'); 0`);
	await opened();
	const refused = await dialog();
	check('Upload: App 480 blockiert, ohne zu bauen',
		/✗ App ID 480 is Valve's test app/.test(refused) && /points marked ✗/.test(refused) &&
		(await js(win, `window.__ide.app.services.get('build').lines.length`)) === builds, refused);
	await clickDialog(win, 'cancel');

	await setSteam('1234560');
	await js(win, `void window.__ide.app.run('steam.upload'); 0`);
	await opened();
	check('Upload: als experimentell gekennzeichnet', /^Uploading is experimental/.test(refused), refused);
	check('Upload: zuerst der Spielordner', /The folder to pass on is created here/.test(await dialog()), await dialog());
	await clickDialog(win, 'create');
	const checked = await waitFor(win, `/trial run/.test(document.querySelector('.dialog-text')?.textContent || '')`, 90000);
	const text = await dialog();
	check('Upload: Prüfung nach dem Bauen, jede Zeile mit Grund',
		checked && /✓ App ID 1234560/.test(text) && /✓ Windows: game folder from .*built without debugger|✓ Linux: game folder from .*built without debugger/.test(text) &&
		/does not use the Steam commands/.test(text) && /steamcmd: /.test(text), text);
	await clickDialog(win, 'preview');
	await waitFor(win, `/runs in its own window/.test(document.querySelector('.dialog-text')?.textContent || '')`, 10000);
	const pipe = path.join(projDir, 'release', 'steampipe');
	check('Upload: Probelauf gestartet, Skripte neben den Spielordnern',
		launched.length === 1 && launched[0].script === path.join(pipe, windows ? 'preview.bat' : 'preview.sh') && launched[0].account === 'tester_1' &&
		fs.existsSync(path.join(pipe, 'app_build_1234560_preview.vdf')) && fs.existsSync(path.join(pipe, 'app_build_1234560_upload.vdf')),
		JSON.stringify(launched) + ' | ' + (fs.existsSync(pipe) ? fs.readdirSync(pipe).join() : 'fehlt'));
	const vdf = fs.readFileSync(path.join(pipe, 'app_build_1234560_preview.vdf'), 'utf8');
	check('Upload: das Skript nennt den Spielordner dieses Systems',
		vdf.includes('"Preview" "1"') && vdf.includes(`"481"`) && vdf.includes(`"LocalPath" "Mein Spiel-${windows ? 'windows' : 'linux'}${path.sep}*"`), vdf);
	await clickDialog(win, 'cancel');

	await setSteam('480');
	await js(win, `window.__ide.app.settings.set('steam.sdkPath', ''); window.__ide.app.settings.set('steam.account', ''); 0`);
	steamUpload.setLauncher(null);
	fs.rmSync(sdk, { recursive: true, force: true });
	await js(win, `window.__ide.app.documents.activate(window.__ide.app.documents.list().find((d) => d.title === 'hilfe.bb').id); 0`);
}

async function scenarioProject() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-ui-'));
	hostService.setLaunchArgs(['electron', 'app'], false, dir);
	const { win, errors, started } = await openWindow(dir, { offscreen: Boolean(process.env.UI_SHOT) });
	check('Projekt: IDE gestartet', started);
	if (!started) return win.destroy();
	await waitFor(win, `window.__ide.app.services.get('toolchain').info !== null`, 10000);
	const info = await js(win, `window.__ide.app.services.get('toolchain').info`);
	const haveCompiler = Boolean(info && info.available);
	if (haveCompiler) {
		check('Projekt: der Compiler meldet -icon und -version (blitzcc -h)',
			info.switches.includes('-icon') && info.switches.includes('-version'), (info.switches || []).join(' '));
	}
	const prompt = async (text) => {
		await waitFor(win, `document.querySelector('.dialog-input') !== null`, 3000);
		await js(win, `(() => { document.querySelector('.dialog-input').value = ${JSON.stringify(text)}; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); return 0; })()`);
	};

	// Neues Projekt: Name, dann Ordner — es entsteht <Ordner>/<Name>/ mit Projektdatei und Hauptdatei
	dialogStub.folderAnswers.push(dir);
	await js(win, `void window.__ide.app.run('project.new'); 0`);
	await prompt('Mein Spiel');
	const projDir = path.join(dir, 'Mein Spiel');
	const projFile = path.join(projDir, 'Mein Spiel.bltzprj');
	const mainFile = path.join(projDir, 'Mein Spiel.bb');
	await waitFor(win, `window.__ide.app.context.get('project.open') === true && window.__ide.app.documents.active?.title === 'Mein Spiel.bb'`, 8000);
	check('Projekt: Neues Projekt legt Ordner, .bltzprj und Hauptdatei an und öffnet sie',
		fs.existsSync(projFile) && fs.existsSync(mainFile) &&
		JSON.parse(fs.readFileSync(projFile, 'utf8')).main === 'Mein Spiel.bb' &&
		await js(win, `window.__ide.app.documents.active?.title`) === 'Mein Spiel.bb');
	check('Projekt: Fenstertitel und Seitenleiste zeigen das Projekt',
		await js(win, `document.title`) === `${mainFile} - Mein Spiel - BLTZNXT IDE` &&
		await waitFor(win, `window.__ide.app.services.get('explorer').root?.toLowerCase() === ${JSON.stringify(projDir.toLowerCase())}`, 3000),
		await js(win, `document.title + ' | ' + window.__ide.app.services.get('explorer').root`));

	// Eine zweite Datei vorne: F5 baut trotzdem die Hauptdatei
	const helper = path.join(projDir, 'hilfe.bb');
	fs.writeFileSync(helper, 'Function Hilfe()\r\nEnd Function\r\n');
	fs.writeFileSync(mainFile, '; endet sofort\r\nEnd\r\n');
	await js(win, `void window.__ide.app.services.get('files').openPath(${JSON.stringify(helper)}); 0`);
	await waitFor(win, `window.__ide.app.documents.active?.title === 'hilfe.bb'`, 3000);

	// Projekteinstellungen: Icon und Version
	fs.copyFileSync(path.join(__dirname, '..', '..', 'tests', 'assets', 'app_icon.png'), path.join(projDir, 'icon.png'));
	await js(win, `void window.__ide.app.run('project.settings'); 0`);
	await waitFor(win, `document.querySelector('[data-project-field="icon"]') !== null && window.__ide.app.context.get('page.id') === 'project'`, 3000);
	check('Projekt: Einstellungen als Reiter, Name und Hauptdatei eingetragen',
		await js(win, `document.querySelector('[data-project-field="name"]').value === 'Mein Spiel' && document.querySelector('[data-project-field="main"]').value === 'Mein Spiel.bb'`));
	const setField = (key, value) => js(win, `(() => { const i = document.querySelector('[data-project-field="${key}"]'); i.value = ${JSON.stringify(value)}; i.dispatchEvent(new Event('change')); return 0; })()`);
	await setField('icon', 'icon.png');
	await setField('version.version', '2.1.0');
	await setField('version.product', 'Mein Spiel');
	await setField('version.version', 'zwei'); // ungültig: nicht gespeichert, Meldung am Feld
	await sleep(500);
	const saved = JSON.parse(fs.readFileSync(projFile, 'utf8'));
	check('Projekt: Felder werden in die .bltzprj geschrieben, Ungültiges nicht',
		saved.icon === 'icon.png' && saved.version.version === '2.1.0' && saved.version.product === 'Mein Spiel' &&
		await js(win, `!document.querySelector('[data-project-field="version.version"]').closest('.settings-setting').querySelector('.settings-problems').hidden`),
		JSON.stringify(saved));
	await setField('version.version', '2.1.0');

	// Steam (STEAM.md, ST4): der Abschnitt entsteht mit dem ersten Wert
	check('Projekt: ohne Steam-Angaben bleibt "steam": null', saved.steam === null);
	await setField('steam.appId', '480');
	await setField('steam.depots.windows', '481');
	await setField('steam.branch', 'default'); // geht nur auf Valves Webseite
	await sleep(500);
	const withSteam = JSON.parse(fs.readFileSync(projFile, 'utf8')).steam;
	check('Projekt: Steam-Angaben in der .bltzprj, der Zweig "default" wird abgelehnt',
		JSON.stringify(withSteam) === '{"appId":"480","depots":{"windows":"481","linux":""},"description":"","branch":""}' &&
		await js(win, `!document.querySelector('[data-project-field="steam.branch"]').closest('.settings-setting').querySelector('.settings-problems').hidden`),
		JSON.stringify(withSteam));
	await setField('steam.branch', '');
	if (haveCompiler) {
		check('Projekt: die Seite sagt, ob das Steam-Plugin eingerichtet ist',
			await waitFor(win, `['ready', 'missing'].includes(document.querySelector('[data-steam-state]')?.dataset.steamState) && !document.querySelector('[data-steam-state]').hidden`, 8000),
			await js(win, `document.querySelector('[data-steam-state]')?.outerHTML`) + ' ' + await js(win, `window.__ide.app.services.get('steam').info(window.__ide.app.services.get('projects').buildTarget().file).then((i) => 'info ' + i.available + ' ' + i.version, (e) => 'error ' + e.message)`));
	}
	if (process.env.UI_SHOT) {
		await js(win, `document.querySelector('.project-page [data-section="steam"]').scrollIntoView({ block: 'start' }); 0`);
		await sleep(400);
		fs.writeFileSync(path.join(process.env.UI_SHOT, 'project-steam.png'), (await win.webContents.capturePage()).toPNG());
	}
	fs.writeFileSync(mainFile, 'Print "steam app " + GetEnv("BLTZNXT_STEAM_APPID")\r\nEnd\r\n');

	if (haveCompiler) {
		// F5 auf der Einstellungsseite: baut die Hauptdatei des Projekts
		await key(win, { key: 'F5' });
		check('Projekt: F5 baut die Hauptdatei, auch wenn eine andere Datei oder Seite vorne ist',
			await waitFor(win, `[...document.querySelectorAll('.output-line')].some((e) => e.textContent.startsWith('Building Mein Spiel (Mein Spiel.bb)'))`, 5000) &&
			await waitFor(win, `[...document.querySelectorAll('.output-line')].some((e) => e.textContent === 'Executing...')`, 90000));
		await waitFor(win, `window.__ide.app.context.get('program.running') === false && window.__ide.app.context.get('build.compiling') === false`, 20000);
		check('Projekt: das Programm bekommt bei F5 die App-ID des Projekts',
			await js(win, `window.__ide.app.services.get('build').lines.some((l) => l.text === 'steam app 480')`),
			await js(win, `window.__ide.app.services.get('build').lines.map((l) => l.text).join(' | ')`));

		// Programm erstellen: Vorschlag aus dem Projekt, Icon und Version in der EXE
		const exe = path.join(projDir, process.platform === 'win32' ? 'Mein Spiel.exe' : 'Mein Spiel');
		let suggested = null;
		dialogService.setImpl({
			open: async () => dialogStub.openAnswers.shift() ?? null,
			save: async (opts) => { suggested = opts.defaultPath; return exe; },
			folder: async () => dialogStub.folderAnswers.shift() ?? null
		});
		await js(win, `void window.__ide.app.run('program.publish'); 0`);
		await waitFor(win, `window.__ide.app.context.get('build.compiling') === true`, 5000);
		await waitFor(win, `window.__ide.app.context.get('build.compiling') === false`, 90000);
		dialogService.setImpl({
			open: async () => dialogStub.openAnswers.shift() ?? null,
			save: async () => dialogStub.saveAnswers.shift() ?? null,
			folder: async () => dialogStub.folderAnswers.shift() ?? null
		});
		let resInfo = '';
		if (fs.existsSync(exe) && process.platform === 'win32') {
			resInfo = require('child_process').execFileSync('powershell.exe',
				['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, '..', '..', 'tests', 'res_info.ps1'), exe],
				{ encoding: 'utf8' }).trim();
		}
		check('Projekt: Programm erstellen schlägt Namen aus dem Projekt vor, die EXE trägt Icon und Version',
			suggested === exe && fs.existsSync(exe) && (process.platform !== 'win32' || resInfo === '2.1.0|Mein Spiel|||1'),
			`${suggested} | ${resInfo}`);

		await gameFolderChecks({ win, projDir, projFile, mainFile, setField });
		await steamUploadChecks({ win, projDir });
	}

	// Schließen und wieder öffnen: dieselben Reiter
	await js(win, `void window.__ide.app.run('project.close'); 0`);
	await waitFor(win, `window.__ide.app.context.get('project.open') === false`, 5000);
	check('Projekt: Schließen schließt seine Reiter, Titel ohne Projekt',
		await js(win, `window.__ide.app.documents.list().length === 0 && document.title === 'BLTZNXT IDE'`),
		await js(win, `window.__ide.app.documents.list().map((d) => d.title).join() + ' | ' + document.title`));
	await js(win, `void window.__ide.app.services.get('files').openPath(${JSON.stringify(projFile)}); 0`);
	await waitFor(win, `window.__ide.app.context.get('project.open') === true && window.__ide.app.documents.list().length >= 2`, 5000);
	check('Projekt: Öffnen (auch über eine .bltzprj als Datei) bringt die Reiter von vorher zurück',
		await js(win, `window.__ide.app.documents.list().filter((d) => d.kind === 'file').map((d) => d.title).sort().join()`) === 'Mein Spiel.bb,hilfe.bb' &&
		await js(win, `window.__ide.app.documents.active?.title`) === 'hilfe.bb',
		await js(win, `window.__ide.app.documents.list().map((d) => d.title).join() + ' | ' + window.__ide.app.documents.active?.title`));
	await js(win, `void window.__ide.app.run('project.close'); 0`);
	await waitFor(win, `window.__ide.app.context.get('project.open') === false`, 5000);
	check('Projekt: zuletzt geöffnete Projekte merkt sich die IDE',
		(await js(win, `window.__ide.app.state.get('projects.recent')`))[0].toLowerCase() === projFile.toLowerCase());

	// Projekt aus der aktuellen Datei: die .bltzprj entsteht daneben
	const loose = path.join(dir, 'altes', 'alt.bb');
	fs.mkdirSync(path.dirname(loose), { recursive: true });
	fs.writeFileSync(loose, 'Print 1\r\n');
	await js(win, `void window.__ide.app.services.get('files').openPath(${JSON.stringify(loose)}); 0`);
	await waitFor(win, `window.__ide.app.documents.active?.title === 'alt.bb'`, 3000);
	await js(win, `void window.__ide.app.run('project.fromFile'); 0`);
	await waitFor(win, `window.__ide.app.context.get('project.open') === true`, 5000);
	const fromFile = path.join(dir, 'altes', 'alt.bltzprj');
	check('Projekt: aus aktueller Datei entsteht alt.bltzprj mit alt.bb als Hauptdatei',
		fs.existsSync(fromFile) && JSON.parse(fs.readFileSync(fromFile, 'utf8')).main === 'alt.bb' &&
		await js(win, `window.__ide.app.context.get('project.name')`) === 'alt');

	check('Projekt: keine Fehler auf der Konsole', errors.length === 0, errors.join(' | '));
	win.destroy();
}

// Zweitsprache: Umschalten in den Einstellungen wirkt sofort auf Menü, Reiter,
// Statuszeile und die offene Einstellungsseite und bleibt nach dem Neustart.
async function scenarioLanguage() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-ui-'));
	const file = path.join(dir, 'sprache.bb');
	fs.writeFileSync(file, 'Print "hallo"\r\n');
	hostService.setLaunchArgs(['electron', 'app', file], false, dir);
	let { win, errors, started } = await openWindow(dir);
	check('Sprache: IDE gestartet', started);
	if (!started) return win.destroy();
	await waitFor(win, `window.__ide.app.documents.active !== null && document.querySelector('[data-status="editor.position"]') !== null`, 8000);
	const menus = () => js(win, `[...document.querySelectorAll('.menu-title')].map((b) => b.textContent).join(',')`);
	check('Sprache: Vorgabe "auto" bei englischem System = Englisch',
		await js(win, `window.__ide.app.settings.get('workbench.language') === 'auto' && window.__ide.app.i18n.language === 'en'`) &&
		await menus() === 'File,Edit,Program,Debug,Help');

	await js(win, `window.__ide.app.run('workbench.openSettings'); 0`);
	await waitFor(win, `document.querySelector('select[data-setting="workbench.language"]') !== null`, 5000);
	const options = await js(win, `[...document.querySelectorAll('select[data-setting="workbench.language"] option')].map((o) => o.value + '=' + o.textContent).join('|')`);
	check('Sprache: Auswahl auf der Einstellungsseite (Sprachnamen in ihrer Sprache)',
		options === 'auto=System language|en=English|de=Deutsch', options);
	await js(win, `(() => { const s = document.querySelector('select[data-setting="workbench.language"]'); s.value = 'de'; s.dispatchEvent(new Event('change')); return 0; })()`);
	await sleep(300);
	check('Sprache: Deutsch wirkt sofort auf die Menüleiste', await menus() === 'Datei,Bearbeiten,Programm,Debuggen,Hilfe', await menus());
	check('Sprache: Reiter und Einstellungsseite neu aufgebaut',
		await js(win, `document.querySelector('.tab.active .tab-title').textContent`) === 'Einstellungen' &&
		await js(win, `document.querySelector('select[data-setting="workbench.language"]').value`) === 'de' &&
		await js(win, `document.querySelector('select[data-setting="workbench.language"] option[value="auto"]').textContent`) === 'Systemsprache' &&
		await js(win, `[...document.querySelectorAll('.settings-label')].some((e) => e.textContent === 'Breite eines Tabulators in Leerzeichen.')`) &&
		await js(win, `document.querySelectorAll('.settings-color').length > 20 && document.querySelector('[data-color="keyword"] .settings-color-label').textContent === 'Schlüsselwörter'`));
	check('Sprache: html lang="de"', await js(win, `document.documentElement.lang`) === 'de');

	// Datei-Menü auf Deutsch
	await js(win, `document.querySelector('.menu-title[data-menu="file"]').click()`);
	const fileMenu = await js(win, `[...document.querySelectorAll('.menu-dropdown > .menu-item .menu-label')].map((e) => e.textContent).join('|')`);
	await js(win, `document.body.click()`);
	check('Sprache: Datei-Menü übersetzt', fileMenu.startsWith('Neu|Öffnen...|Ordner öffnen...|Schließen|') && fileMenu.endsWith('|Einstellungen...|Beenden'), fileMenu);

	// Zurück zur Datei: Statuszeile auf Deutsch
	await js(win, `window.__ide.app.run('file.close'); 0`);
	await waitFor(win, `window.__ide.app.documents.active && window.__ide.app.documents.active.kind === 'file'`, 3000);
	await sleep(200);
	const pos = await js(win, `document.querySelector('[data-status="editor.position"]')?.textContent ?? null`);
	check('Sprache: Statuszeile "Zeile:1 Spalte:1"', pos === 'Zeile:1 Spalte:1  ', JSON.stringify(pos));

	await sleep(600); // Einstellungen werden verzögert geschrieben
	let saved = null;
	try { saved = JSON.parse(fs.readFileSync(path.join(dir, 'settings.json'), 'utf8')); } catch { /* bleibt null */ }
	check('Sprache: in settings.json gemerkt', saved && saved.settings && saved.settings['workbench.language'] === 'de', JSON.stringify(saved));
	check('Sprache: keine Fehler auf der Konsole', errors.length === 0, errors.slice(0, 3).join(' || '));
	win.destroy();

	// Neustart: gleich auf Deutsch, auch mit englischem System
	({ win, errors, started } = await openWindow(dir));
	check('Sprache: nach Neustart gestartet', started);
	if (!started) return win.destroy();
	await waitFor(win, `window.__ide.app.host.list().every((e) => e.state !== "pending")`);
	await sleep(200);
	check('Sprache: nach Neustart Deutsch', await menus() === 'Datei,Bearbeiten,Programm,Debuggen,Hilfe', await menus());
	await js(win, `window.__ide.app.settings.set('workbench.language', 'en'); 0`);
	await sleep(200);
	check('Sprache: zurück auf Englisch', await menus() === 'File,Edit,Program,Debug,Help', await menus());
	check('Sprache: keine Fehler auf der Konsole (Neustart)', errors.length === 0, errors.slice(0, 3).join(' || '));
	win.destroy();
	hostService.setLaunchArgs(['electron', 'app'], false, dir);
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

// Community-Pakete (P11): Installieren per "Öffnen mit..." und per Ziehen (Befehl
// file.openPaths), Rückfrage mit Inhalt, Sprache und Theme verwenden, Verwalten,
// Entfernen, Übersetzungsvorlage und Theme als Paket exportieren.
async function scenarioPackages() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-ui-'));
	const downloads = path.join(dir, 'downloads');
	fs.mkdirSync(downloads);
	const esFile = path.join(downloads, 'espanol.bltzpkg');
	fs.writeFileSync(esFile, JSON.stringify({
		bltzpkg: 1, id: 'es-latam', name: 'Español (LatAm)', version: '1.0.0', author: 'Joao', license: 'CC-BY-4.0',
		languages: [{ code: 'es', name: 'Español', messages: { 'menu.file': 'Archivo', 'menu.edit': 'Editar', 'file.new': 'Nuevo', 'file.save': '', 'file.error.read': 'Error al leer "{archivo}"' } }]
	}));
	const themeFile = path.join(downloads, 'mar.bltzpkg');
	fs.writeFileSync(themeFile, JSON.stringify({
		bltzpkg: 1, id: 'theme-mar', name: 'Mar', version: '2.0.0', author: 'Ana',
		themes: [{ id: 'mar', label: 'Mar', dark: true, editor: { background: '#003366', default: '#eeeeee', identifier: '#ffffff', keyword: '#66ccff', comment: '#88aa88', string: '#ffcc66', number: '#ff99cc' } }]
	}));
	hostService.setLaunchArgs(['electron', 'app', esFile], false, dir);
	const { win, errors, started } = await openWindow(dir);
	check('Pakete: IDE gestartet', started);
	if (!started) return win.destroy();
	const dialogText = () => js(win, `document.querySelector('.dialog-text')?.textContent ?? ''`);
	const menus = () => js(win, `[...document.querySelectorAll('.menu-title')].map((b) => b.textContent).join(',')`);

	// "Öffnen mit...": die IDE startet mit dem Paket und fragt nach
	check('Pakete: Paket von der Kommandozeile führt zur Rückfrage', await waitFor(win, `document.querySelector('.dialog-button[data-id="install"]') !== null`, 8000));
	const confirm = await dialogText();
	check('Pakete: Rückfrage zeigt Name, Version, Autor, Lizenz, Sprache mit Vollständigkeit und Hinweis',
		confirm.includes('Español (LatAm) 1.0.0 by Joao') && confirm.includes('Licence: CC-BY-4.0') &&
		/Language: Español \(\d+ %\)/.test(confirm) && confirm.includes('wrong placeholders'), confirm);
	await clickDialog(win, 'install');
	check('Pakete: nach dem Installieren Angebot, die Sprache zu verwenden',
		await waitFor(win, `document.querySelector('.dialog-button[data-id="language"]') !== null`, 5000));
	await clickDialog(win, 'language');
	await sleep(300);
	check('Pakete: Sprache aus dem Paket wirkt (fehlende Texte englisch)', (await menus()).startsWith('Archivo,Editar,'), await menus());
	check('Pakete: Datei liegt unverändert im Paketordner', fs.readFileSync(path.join(dir, 'packages', 'es-latam.bltzpkg'), 'utf8') === fs.readFileSync(esFile, 'utf8'));
	await js(win, `window.__ide.app.settings.set('workbench.language', 'en'); 0`);
	await sleep(200);

	// Ziehen ins Fenster: dieselbe Route über file.openPaths
	await js(win, `void window.__ide.app.run('file.openPaths', [${JSON.stringify(themeFile)}]); 0`);
	check('Pakete: gezogenes Theme-Paket führt zur Rückfrage', await waitFor(win, `document.querySelector('.dialog-button[data-id="install"]') !== null`, 5000));
	check('Pakete: Rückfrage nennt das Theme', (await dialogText()).includes('Theme: Mar'), await dialogText());
	await clickDialog(win, 'install');
	await waitFor(win, `document.querySelector('.dialog-button[data-id="theme"]') !== null`, 5000);
	await clickDialog(win, 'theme');
	await sleep(300);
	check('Pakete: Theme aus dem Paket verwendet',
		await js(win, `window.__ide.app.settings.get('workbench.theme')`) === 'mar' &&
		await js(win, `window.__ide.app.services.get('themes').packageOf('mar')`) === 'theme-mar');

	// Verwalten auf der Einstellungsseite
	await js(win, `window.__ide.app.run('workbench.openSettings'); 0`);
	await waitFor(win, `document.querySelectorAll('.settings-package').length === 2`, 5000);
	const listed = await js(win, `[...document.querySelectorAll('.settings-package')].map((p) => p.dataset.package + ':' + p.querySelector('.settings-package-name').textContent).join('|')`);
	check('Pakete: Einstellungsseite listet beide Pakete', listed === 'es-latam:Español (LatAm)|theme-mar:Mar', listed);
	check('Pakete: Sprache mit fehlenden Texten und Warnung angezeigt',
		await js(win, `(() => { const p = document.querySelector('[data-package="es-latam"]'); return /Español \\(\\d+ %\\)/.test(p.textContent) && p.textContent.includes('texts not translated') && p.querySelector('.settings-problem') !== null; })()`));
	check('Pakete: kein "null" im Abschnitt', !(await js(win, `document.querySelector('[data-section="packages"]').textContent`)).includes('null'));
	check('Pakete: Theme-Hinweis nennt das Paket', (await js(win, `document.querySelector('.settings-note').textContent`)).includes('From the package "Mar"'));
	const choices = await js(win, `[...document.querySelectorAll('select[data-setting="workbench.language"] option')].map((o) => o.value + '=' + o.textContent).join('|')`);
	check('Pakete: Sprachauswahl enthält die Sprache aus dem Paket', choices === 'auto=System language|en=English|de=Deutsch|es=Español', choices);

	// Entfernen: das gewählte Theme fällt auf die Vorgabe zurück
	await js(win, `document.querySelector('[data-package="theme-mar"] .settings-package-remove').click()`);
	await waitFor(win, `document.querySelector('.dialog-button[data-id="yes"]') !== null`, 3000);
	await clickDialog(win, 'yes');
	check('Pakete: entfernt, Datei weg, Theme zurück auf die Vorgabe',
		await waitFor(win, `document.querySelectorAll('.settings-package').length === 1 && window.__ide.app.settings.get('workbench.theme') === 'blitz-classic'`, 5000) &&
		!fs.existsSync(path.join(dir, 'packages', 'theme-mar.bltzpkg')));

	// Übersetzungsvorlage: vorhandene Übersetzung kommt mit, Englisch steht in "source"
	const tplFile = path.join(downloads, 'vorlage.bltzpkg');
	dialogStub.saveAnswers.push(tplFile);
	await js(win, `document.querySelector('[data-action="packages.exportTemplate"]').click()`);
	await waitFor(win, `document.querySelector('.dialog-input[data-field="code"]') !== null`, 3000);
	await js(win, `(() => { const set = (id, v) => { document.querySelector('.dialog-input[data-field="' + id + '"]').value = v; }; set('code', 'es'); set('name', 'Español'); set('author', 'Joao'); return 0; })()`);
	await clickDialog(win, 'ok');
	await waitFor(win, `true`, 100);
	let tpl = null;
	for (let i = 0; i < 40 && !tpl; i++) {
		await sleep(100);
		try { tpl = JSON.parse(fs.readFileSync(tplFile, 'utf8')); } catch { /* noch nicht da */ }
	}
	const lang = tpl && tpl.languages && tpl.languages[0];
	check('Pakete: Vorlage mit allen Schlüsseln, Übersetzung übernommen, Rest leer, Englisch in source',
		Boolean(lang) && tpl.bltzpkg === 1 && tpl.author === 'Joao' && lang.code === 'es' && lang.messages['menu.file'] === 'Archivo' &&
		lang.messages['file.save'] === '' && lang.source['file.save'] === 'Save' && Object.keys(lang.source).length > 300,
		lang ? `${Object.keys(lang.source).length} Schlüssel` : 'keine Datei');

	// Theme als Paket exportieren
	const outFile = path.join(downloads, 'classic.bltzpkg');
	dialogStub.saveAnswers.push(outFile);
	await js(win, `document.querySelector('[data-action="packages.exportTheme"]').click()`);
	await waitFor(win, `document.querySelector('.dialog-input[data-field="author"]') !== null`, 3000);
	check('Pakete: Autor aus der Vorlage gemerkt', await js(win, `document.querySelector('.dialog-input[data-field="author"]').value`) === 'Joao');
	await js(win, `document.querySelector('.dialog-input[data-field="license"]').value = 'CC0-1.0'; 0`);
	await clickDialog(win, 'ok');
	let out = null;
	for (let i = 0; i < 40 && !out; i++) {
		await sleep(100);
		try { out = JSON.parse(fs.readFileSync(outFile, 'utf8')); } catch { /* noch nicht da */ }
	}
	check('Pakete: Theme als Paket mit Autor, Version, Lizenz und ausgeschriebenem Namen',
		Boolean(out) && out.author === 'Joao' && out.version === '1.0.0' && out.license === 'CC0-1.0' &&
		out.themes.length === 1 && out.themes[0].id === 'blitz-classic' && out.themes[0].label === 'Blitz3D Classic', JSON.stringify(out).slice(0, 200));

	// Deutsch: Kürzel übersetzt
	await js(win, `window.__ide.app.settings.set('workbench.language', 'de'); 0`);
	await sleep(200);
	await js(win, `document.querySelector('.menu-title[data-menu="file"]').click()`);
	const keyNew = await js(win, `document.querySelector('.menu-item[data-command="file.new"] .menu-key').textContent`);
	await js(win, `document.body.click()`);
	check('Pakete: auf Deutsch zeigt das Menü "Strg+N"', keyNew === 'Strg+N', keyNew);

	check('Pakete: keine Fehler auf der Konsole', errors.length === 0, errors.slice(0, 3).join(' || '));
	win.destroy();
	hostService.setLaunchArgs(['electron', 'app'], false, dir);
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

// P12: Das × am Reiter "Einstellungen" schließt die Seite, nie die IDE — mit
// echten Mausereignissen (sendInputEvent), nicht mit element.click().
async function scenarioSettingsClose() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-ui-'));
	const { win, errors, started } = await openWindow(dir);
	check('Reiter-×: IDE gestartet', started);
	if (!started) return win.destroy();
	await waitFor(win, 'window.__ide.app.host.list().every((e) => e.state !== "pending")');
	let closeEvents = 0;
	win.on('close', () => closeEvents++);
	const realClick = async (selector) => {
		const r = await js(win, `(() => { const b = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return b ? { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) } : null; })()`);
		if (!r) return false;
		win.webContents.sendInputEvent({ type: 'mouseMove', x: r.x, y: r.y });
		win.webContents.sendInputEvent({ type: 'mouseDown', x: r.x, y: r.y, button: 'left', clickCount: 1 });
		win.webContents.sendInputEvent({ type: 'mouseUp', x: r.x, y: r.y, button: 'left', clickCount: 1 });
		await sleep(400);
		return true;
	};
	for (const round of ['ohne Änderung', 'nach Theme-Wahl', 'nach Theme-Kopie']) {
		await js(win, `window.__ide.app.run('workbench.openSettings'); 0`);
		await waitFor(win, `document.querySelector('.settings-theme-row select') !== null`, 5000);
		if (round === 'nach Theme-Wahl') {
			await js(win, `(() => { const s = document.querySelector('.settings-theme-row select'); s.value = 'dark'; s.dispatchEvent(new Event('change')); return 0; })()`);
			await sleep(300);
		}
		if (round === 'nach Theme-Kopie') {
			await realClick('[data-action="settings.theme.copy"]');
			await waitFor(win, `document.querySelector('.dialog-button[data-id="ok"]') !== null`, 3000);
			await realClick('.dialog-button[data-id="ok"]');
			await sleep(600);
		}
		const clicked = await realClick('.tab.active .tab-close');
		await sleep(500);
		check(`Reiter-× (${round}): Seite zu, IDE offen`,
			clicked && !win.isDestroyed() && closeEvents === 0 && await js(win, `!window.__ide.app.documents.list().some((d) => d.kind === 'page')`));
	}
	const logFile = path.join(dir, 'ide.log');
	check('Reiter-×: kein Schließen im Sitzungsprotokoll', !fs.existsSync(logFile) || !/window:/.test(fs.readFileSync(logFile, 'utf8')));
	check('Reiter-×: keine Fehler auf der Konsole', errors.length === 0, errors.slice(0, 3).join(' || '));
	// Gegenprobe: Datei > Beenden steht mit Grund im Protokoll
	await js(win, `void window.__ide.app.run('file.exit'); 0`);
	for (let i = 0; i < 40 && !win.isDestroyed(); i++) await sleep(50);
	check('Beenden: Fenster zu, Grund "menu" im Sitzungsprotokoll',
		win.isDestroyed() && fs.existsSync(logFile) && /window: closed by the IDE \(menu\)/.test(fs.readFileSync(logFile, 'utf8')),
		fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8').trim() : 'kein ide.log');
	if (!win.isDestroyed()) win.destroy();
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

// P13: IntelliSense mit echtem Compiler — Befehle aus `blitzcc +k`, eigene
// Deklarationen, eine Include-Datei, die nicht offen ist, Felder, Parameterhilfe.
async function scenarioIntelliSense() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-ui-'));
	fs.mkdirSync(path.join(dir, 'lib'));
	fs.writeFileSync(path.join(dir, 'lib', 'vektor.bb'), 'Type Vec\r\n  Field x#, y#\r\nEnd Type\r\nFunction VecLaenge#(v.Vec)\r\n  Return Sqr(v\\x * v\\x + v\\y * v\\y)\r\nEnd Function\r\n');
	const main = path.join(dir, 'spiel.bb');
	fs.writeFileSync(main, 'Include "lib/vektor.bb"\r\nGlobal spieler.Vec = New Vec\r\n');
	hostService.setLaunchArgs(['electron', 'app', main], false, dir);
	const { win, errors, started } = await openWindow(dir, { offscreen: Boolean(process.env.UI_SHOT) });
	check('IntelliSense: IDE gestartet', started);
	if (!started) return win.destroy();
	await waitFor(win, `window.__ide.app.documents.active !== null && ${edApi} !== null && ${edApi}.editor.getModel() !== null`, 8000);
	const info = await js(win, `window.__ide.app.services.get('toolchain').info`);
	const haveCompiler = Boolean(info && info.available);
	if (haveCompiler) await waitFor(win, `window.__ide.app.services.get('toolchain').symbols().then((s) => s.commands.length > 100)`, 15000);
	await sleep(1200); // Includes werden gebündelt gelesen

	const suggest = async (text) => {
		await js(win, `(() => { const ed = ${edApi}.editor; const m = ed.getModel(); m.setValue('Include "lib/vektor.bb"\\nGlobal spieler.Vec = New Vec\\n' + ${JSON.stringify(text)}); ed.focus(); ed.setPosition({ lineNumber: 3, column: ${text.length + 1} }); ed.trigger('t', 'hideSuggestWidget', {}); ed.trigger('t', 'editor.action.triggerSuggest', {}); return 0; })()`);
		await waitFor(win, `document.querySelectorAll('.suggest-widget.visible .monaco-list-row').length > 0`, 3000);
		await sleep(200);
		return js(win, `[...document.querySelectorAll('.suggest-widget .monaco-list-row')].map((r) => r.getAttribute('aria-label'))`);
	};
	if (haveCompiler) {
		const gra = await suggest('Gra');
		check('IntelliSense: Befehle aus blitzcc +k ("Gra" -> Graphics)', gra.includes('Graphics') && gra.includes('Graphics3D'), gra.slice(0, 6).join(','));
		// Einfügen: Befehl am Anweisungsanfang ohne Klammern, Funktion mit Klammern
		await suggest('Graphics3');
		await js(win, `${edApi}.editor.trigger('t', 'acceptSelectedSuggestion', {}); 0`);
		await sleep(200);
		const inserted = await js(win, `${edApi}.editor.getModel().getLineContent(3)`);
		check('IntelliSense: Befehl als Anweisung eingefügt ("Graphics3D w, h", optionale weggelassen)', inserted === 'Graphics3D w, h', inserted);
		await suggest('img = LoadIma');
		await js(win, `${edApi}.editor.trigger('t', 'acceptSelectedSuggestion', {}); 0`);
		await sleep(200);
		const call = await js(win, `${edApi}.editor.getModel().getLineContent(3)`);
		check('IntelliSense: Funktion mit Rückgabe mit Klammern ("LoadImage(file$)")', call === 'img = LoadImage(file$)', call);
	}
	const vec = await suggest('l = VecL');
	check('IntelliSense: Funktion aus einer nicht geöffneten Include-Datei', vec.includes('VecLaenge'), vec.slice(0, 5).join(','));
	const fields = await suggest('spieler\\');
	check('IntelliSense: Felder eines Types aus der Include-Datei', fields.join(',') === 'x#,y#', fields.join(','));
	// Der Text steht sichtbar neben dem Symbol: die Klassen der Shell (.main,
	// .body, ...) dürfen nicht in Monacos Widgets hineinwirken (0.8.0-Paket)
	const row = await js(win, `(() => {
		const r = document.querySelector('.suggest-widget .monaco-list-row');
		const box = (s) => { const b = r.querySelector(s).getBoundingClientRect(); return { l: Math.round(b.left), t: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) }; };
		const rb = r.getBoundingClientRect();
		return { row: { t: Math.round(rb.top), h: Math.round(rb.height) }, icon: box('.suggest-icon'), label: box('.label-name') };
	})()`);
	check('IntelliSense: Vorschlagstext neben dem Symbol sichtbar',
		row.icon.w <= 24 && row.label.w > 0 && row.label.l > row.icon.l && row.label.t >= row.row.t && row.label.t + row.label.h <= row.row.t + row.row.h + 1,
		JSON.stringify(row));
	if (process.env.UI_SHOT) {
		fs.writeFileSync(path.join(process.env.UI_SHOT, 'intellisense.png'), (await win.webContents.capturePage()).toPNG());
	}

	// Parameterhilfe
	const hint = async (text) => {
		await js(win, `(() => { const ed = ${edApi}.editor; ed.trigger('t', 'hideSuggestWidget', {}); ed.getModel().setValue('Include "lib/vektor.bb"\\n' + ${JSON.stringify(text)}); ed.setPosition({ lineNumber: 2, column: ${text.length + 1} }); ed.trigger('t', 'editor.action.triggerParameterHints', {}); return 0; })()`);
		await waitFor(win, `document.querySelector('.parameter-hints-widget.visible .signature') !== null`, 3000);
		await sleep(150);
		return js(win, `({ sig: document.querySelector('.parameter-hints-widget .signature')?.textContent ?? null, active: document.querySelector('.parameter-hints-widget .parameter.active')?.textContent ?? null })`);
	};
	if (haveCompiler) {
		const text = await hint('Text 10, ');
		check('IntelliSense: Parameterhilfe für einen Befehl, zweiter Parameter hervorgehoben', /^Text x, y, s\$/.test(text.sig || '') && text.active === 'y', JSON.stringify(text));
	}
	const own = await hint('l# = VecLaenge(');
	check('IntelliSense: Parameterhilfe für eine eigene Funktion aus der Include', own.sig === 'VecLaenge#(v.Vec)' && own.active === 'v.Vec', JSON.stringify(own));

	check('IntelliSense: keine Fehler auf der Konsole', errors.length === 0, errors.slice(0, 3).join(' || '));
	win.destroy();
	hostService.setLaunchArgs(['electron', 'app'], false, dir);
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

// P14/P15: Sprungliste rechts (Abschnitte, Filter, Sprung, Hervorhebung, ein-/ausblenden),
// Einklappen von Blöcken und Kommentarblöcken, Gehe zu Symbol.
async function scenarioJumpList() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-ui-'));
	const file = path.join(dir, 'sprung.bb');
	fs.writeFileSync(file, [
		'; Kopf', '; zweite Zeile', 'Const SPEED = 2', 'Global score', 'Type Ball', '  Field x', 'End Type',
		'Function Move(b.Ball)', '  If b\\x > 1 Then', '    b\\x = 0', '  EndIf', 'End Function',
		'Function Draw()', 'End Function', '.mainloop', 'Goto mainloop'
	].join('\r\n'));
	hostService.setLaunchArgs(['electron', 'app', file], false, dir);
	const { win, errors, started } = await openWindow(dir);
	check('Sprungliste: IDE gestartet', started);
	if (!started) return win.destroy();
	await waitFor(win, `document.querySelectorAll('.sidebar-right .outline-item').length >= 6`, 8000);
	const items = await js(win, `[...document.querySelectorAll('.sidebar-right .outline-item')].map((e) => e.dataset.section + ':' + e.querySelector('.outline-name').textContent).join('|')`);
	check('Sprungliste: rechts, mit Functions, Types, Labels, Konstanten, Globals',
		items === 'functions:Move|functions:Draw|types:Ball|labels:mainloop|constants:SPEED|globals:score', items);
	check('Sprungliste: unteres Panel ohne alte "Outline"', await js(win, `![...document.querySelectorAll('.panel-tab')].some((b) => /Outline|Übersicht/.test(b.textContent))`));

	await js(win, `document.querySelector('.outline-item[data-section="labels"]').click(); 0`);
	await sleep(200);
	check('Sprungliste: Klick springt zur Zeile', await js(win, `${edApi}.editor.getPosition().lineNumber`) === 15);
	await js(win, `${edApi}.editor.setPosition({ lineNumber: 10, column: 3 }); 0`);
	await sleep(200);
	check('Sprungliste: Function mit dem Cursor hervorgehoben', await js(win, `document.querySelector('.outline-item.active .outline-name')?.textContent`) === 'Move');
	await js(win, `(() => { const f = document.querySelector('.outline-filter'); f.value = 'dra'; f.dispatchEvent(new Event('input')); return 0; })()`);
	check('Sprungliste: Filter', await js(win, `[...document.querySelectorAll('.outline-item')].map((e) => e.querySelector('.outline-name').textContent).join()`) === 'Draw');
	await js(win, `(() => { const f = document.querySelector('.outline-filter'); f.value = ''; f.dispatchEvent(new Event('input')); return 0; })()`);
	await js(win, `document.querySelector('.outline-section[data-section="types"]').click(); 0`);
	check('Sprungliste: Abschnitt zuklappen', await js(win, `!document.querySelector('.outline-item[data-section="types"]') && document.querySelector('.outline-section[data-section="types"]').getAttribute('aria-expanded') === 'false'`));
	await js(win, `document.querySelector('.outline-section[data-section="types"]').click(); 0`);

	await js(win, `window.__ide.app.run('workbench.toggleRightSidebar'); 0`);
	await sleep(150);
	check('Sprungliste: über Bearbeiten > Sprungliste anzeigen ausblendbar', await js(win, `document.querySelector('.sidebar-right').hidden && window.__ide.app.settings.get('workbench.showRightSidebar') === false`));
	await js(win, `window.__ide.app.run('workbench.toggleRightSidebar'); 0`);
	await sleep(150);
	check('Sprungliste: wieder da', await js(win, `!document.querySelector('.sidebar-right').hidden`));

	// Einklappen
	// Über Monacos Modell, nicht das DOM: ein verstecktes Fenster zeichnet Zeilen verzögert
	const visibleLines = () => js(win, `(() => { const ed = ${edApi}.editor; const m = ed.getModel(); const out = []; for (const r of ed.getVisibleRanges()) for (let n = r.startLineNumber; n <= r.endLineNumber; n++) out.push(m.getLineContent(n).trim()); return out.filter(Boolean); })()`);
	await waitFor(win, `${edApi}.editor.getContribution('editor.contrib.folding').getFoldingModel().then((fm) => fm && fm.regions.length > 0)`, 3000);
	const regions = await js(win, `${edApi}.editor.getContribution('editor.contrib.folding').getFoldingModel().then((fm) => { const out = []; for (let i = 0; i < fm.regions.length; i++) out.push(fm.regions.getStartLineNumber(i) + '-' + fm.regions.getEndLineNumber(i)); return out.join(','); })`);
	check('Einklappen: Bereiche für Kommentarblock, Type, Functions, If', regions === '1-2,5-7,8-12,9-11,13-14', regions);
	await js(win, `window.__ide.app.run('edit.foldAll'); 0`);
	await sleep(300);
	await js(win, `${edApi}.editor.setScrollTop(0); 0`); // nach dem Sprung zum Label steht die Ansicht weiter unten
	await sleep(200);
	const folded = await visibleLines();
	check('Einklappen: Alles einklappen lässt die Kopfzeilen stehen',
		folded.join('|') === '; Kopf|Const SPEED = 2|Global score|Type Ball|Function Move(b.Ball)|Function Draw()|.mainloop|Goto mainloop', folded.join('|'));
	await js(win, `window.__ide.app.run('edit.unfoldAll'); 0`);
	await sleep(300);
	check('Einklappen: Alles ausklappen', (await visibleLines()).length === 16);

	// Gehe zu Function/Type/Label
	await js(win, `${edApi}.editor.focus(); window.__ide.app.run('edit.gotoSymbol'); 0`);
	check('Gehe zu Symbol: Liste öffnet sich mit den Einträgen',
		await waitFor(win, `[...document.querySelectorAll('.quick-input-widget .monaco-list-row')].some((r) => /Move/.test(r.textContent))`, 3000));
	await js(win, `document.activeElement && document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true })); 0`);

	check('Sprungliste: keine Fehler auf der Konsole', errors.length === 0, errors.slice(0, 3).join(' || '));
	win.destroy();
	hostService.setLaunchArgs(['electron', 'app'], false, dir);
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

// DB6: Gehe zur Definition, auch in Dateien, die nicht offen sind
async function scenarioDefinition() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-ui-'));
	const file = path.join(dir, 'haupt.bb');
	fs.mkdirSync(path.join(dir, 'teile'));
	fs.writeFileSync(file, ['Include "teile/gegner.bb"', 'Global held.Gegner', 'held = Neu(3)', 'Print held\\leben', 'Print Unbekannt(1)'].join('\r\n'));
	fs.writeFileSync(path.join(dir, 'teile', 'gegner.bb'), ['; Gegner', 'Include "teile/mehr.bb"', 'Type Gegner', '  Field name$, leben', 'End Type', 'Function Neu.Gegner(n)', 'End Function'].join('\r\n'));
	fs.writeFileSync(path.join(dir, 'teile', 'mehr.bb'), 'Const VIEL = 3\r\n');
	hostService.setLaunchArgs(['electron', 'app', file], false, dir);
	const { win, errors, started } = await openWindow(dir);
	check('Definition: IDE gestartet', started);
	if (!started) return win.destroy();
	await waitFor(win, `window.__ide.app.documents.active?.title === 'haupt.bb' && ${edApi} && ${edApi}.editor.getModel()`, 8000);
	await sleep(900); // Includes werden kurz verzögert gelesen
	const here = () => js(win, `(() => { const p = ${edApi}.editor.getPosition(); return window.__ide.app.documents.active.title + ':' + p.lineNumber + ':' + p.column; })()`);
	const back = () => js(win, `window.__ide.app.documents.activate(window.__ide.app.documents.find(${JSON.stringify(file)}).id); 0`);
	const f12 = async (line, column) => {
		await js(win, `${edApi}.editor.setPosition({ lineNumber: ${line}, column: ${column} }); 0`);
		await key(win, { key: 'F12' });
		await sleep(400);
		return here();
	};
	let got = await f12(3, 9);
	check('F12: Funktion in einer Include-Datei, die nicht offen war', got === 'gegner.bb:6:10', got);
	got = await f12(2, 15);
	check('F12: Include in einer Teildatei, relativ zur Hauptdatei', got.startsWith('mehr.bb:'), got);
	await back();
	got = await f12(4, 14);
	check('F12: Feld eines Type', got === 'gegner.bb:4:16', got);
	await back();
	got = await f12(5, 10);
	check('F12: nichts gefunden, die Statuszeile sagt es', got === 'haupt.bb:5:10' && /Unbekannt/.test(await js(win, `document.querySelector('[data-status="language.note"]')?.textContent ?? ''`)), got);

	// Strg+Klick mit echter Maus
	const spot = await js(win, `(() => { const ed = ${edApi}.editor; const b = ed.getDomNode().getBoundingClientRect(); const p = ed.getScrolledVisiblePosition({ lineNumber: 4, column: 8 }); return { x: Math.round(b.left + p.left + 3), y: Math.round(b.top + p.top + 8) }; })()`);
	await waitFor(win, `Boolean(document.elementFromPoint(${spot.x}, ${spot.y})?.closest('.view-line'))`, 5000);
	win.webContents.sendInputEvent({ type: 'mouseMove', ...spot, modifiers: ['control'] });
	await waitFor(win, `document.querySelector('.goto-link') !== null`, 3000);
	check('Strg: der Name ist unterstrichen', await js(win, `document.querySelector('.goto-link')?.textContent`) === 'held');
	win.webContents.sendInputEvent({ type: 'mouseDown', ...spot, button: 'left', clickCount: 1, modifiers: ['control'] });
	win.webContents.sendInputEvent({ type: 'mouseUp', ...spot, button: 'left', clickCount: 1, modifiers: ['control'] });
	await sleep(400);
	check('Strg+Klick: springt zur Deklaration', await here() === 'haupt.bb:2:8', await here());
	check('Definition: keine Fehler auf der Konsole', errors.length === 0, errors.slice(0, 3).join(' || '));
	win.destroy();
	hostService.setLaunchArgs(['electron', 'app'], false, dir);
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

// P17: Rechtsklickmenü der Dateiliste — echte Maus (sendInputEvent), echte Dateien.
// Papierkorb und Dateimanager sind ersetzt: sonst landeten Testdateien im
// Papierkorb des Rechners und gingen Explorer-Fenster auf.
async function scenarioFileContextMenu() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-ui-'));
	const game = path.join(dir, 'spiel');
	fs.mkdirSync(path.join(game, 'daten'), { recursive: true });
	fs.writeFileSync(path.join(game, 'haupt.bb'), 'Print 1\r\n');
	fs.writeFileSync(path.join(game, 'karte.bb'), 'Print 2\r\n');
	fs.writeFileSync(path.join(game, 'daten', 'level.bb'), 'Print 3\r\n');
	const trashed = [];
	filesService.setTrashImpl(async (p) => {
		trashed.push(p);
		fs.rmSync(p, { recursive: true, force: true });
	});
	const shown = [];
	const copied = [];
	shellService.setImpl({ openPath: async () => '', showItemInFolder: (p) => shown.push(p), writeText: (t) => copied.push(t) });
	hostService.setLaunchArgs(['electron', 'app', path.join(game, 'haupt.bb')], false, dir);
	const { win, errors, started } = await openWindow(dir, { offscreen: Boolean(process.env.UI_SHOT) });
	check('Dateiliste-Menü: IDE gestartet', started);
	if (!started) return win.destroy();
	await waitFor(win, `document.querySelector('.explorer-row') !== null`, 8000);

	const center = (selector) => js(win, `(() => { const b = document.querySelector(${JSON.stringify(selector)})?.getBoundingClientRect(); return b ? { x: Math.round(b.left + b.width / 2), y: Math.round(b.top + b.height / 2) } : null; })()`);
	const bin = process.platform === 'win32' ? 'Recycle Bin' : 'Trash';
	const rowSel = (name) => `.explorer-row[data-path$=${JSON.stringify(path.sep + name)}]`;
	const mouse = async (r, button) => {
		win.webContents.sendInputEvent({ type: 'mouseMove', x: r.x, y: r.y });
		win.webContents.sendInputEvent({ type: 'mouseDown', x: r.x, y: r.y, button, clickCount: 1 });
		win.webContents.sendInputEvent({ type: 'mouseUp', x: r.x, y: r.y, button, clickCount: 1 });
		await sleep(250);
	};
	const rightClick = async (selector) => {
		const r = await center(selector);
		if (!r) return false;
		await mouse(r, 'right');
		return waitFor(win, `document.querySelector('.menu-dropdown') !== null`, 2000);
	};
	const menuItems = () => js(win, `[...document.querySelectorAll('.menu-dropdown .menu-item')].map((e) => e.querySelector('.menu-label').textContent + (e.querySelector('.menu-key').textContent ? ' [' + e.querySelector('.menu-key').textContent + ']' : ''))`);
	const pick = async (command) => {
		const r = await center(`.menu-dropdown .menu-item[data-command="${command}"]`);
		if (r) await mouse(r, 'left');
		return Boolean(r);
	};
	const answer = async (value) => {
		if (!await waitFor(win, `document.querySelector('.dialog-input') !== null`, 3000)) return null;
		const before = await js(win, `document.querySelector('.dialog-input').value`);
		await js(win, `(() => { document.querySelector('.dialog-input').value = ${JSON.stringify(value)}; return 0; })()`);
		await clickDialog(win, 'ok');
		await sleep(400);
		return before;
	};
	const rows = () => js(win, `[...document.querySelectorAll('.explorer-row')].map((r) => (r.classList.contains('dir') ? '/' : '') + r.querySelector('.explorer-name').textContent)`);

	// Geöffnete, geänderte Datei, die gleich umbenannt wird
	await js(win, `document.querySelector(${JSON.stringify(rowSel('karte.bb'))}).click()`);
	await waitFor(win, `window.__ide.app.documents.active?.title === 'karte.bb'`, 3000);
	await setEditorText(win, 'Print 22');

	// Rechtsklick auf eine Datei
	check('Rechtsklick auf eine Datei öffnet das Menü', await rightClick(rowSel('karte.bb')));
	const items = await menuItems();
	check('Menü: Neue Datei, Neuer Ordner, Umbenennen (F2), Löschen (Entf), Im Dateimanager zeigen, Pfad kopieren',
		items.join('|') === 'New File...|New Folder...|Rename... [F2]|Delete [Delete]|Show in File Manager|Copy Path', items.join('|'));
	if (process.env.UI_SHOT) {
		fs.writeFileSync(path.join(process.env.UI_SHOT, 'p17-menu.png'), (await win.webContents.capturePage()).toPNG());
	}
	await pick('explorer.rename');
	const offered = await answer('welt.bb');
	check('Umbenennen: Vorschlag ist der alte Name; Datei heißt danach welt.bb',
		offered === 'karte.bb' && fs.existsSync(path.join(game, 'welt.bb')) && !fs.existsSync(path.join(game, 'karte.bb')), `${offered} | ${fs.readdirSync(game).join()}`);
	check('Umbenennen: der offene Reiter folgt und bleibt ungespeichert',
		await waitFor(win, `window.__ide.app.documents.active?.title === 'welt.bb' && window.__ide.app.documents.active.dirty && document.querySelector('.tab.active .tab-title').textContent.includes('welt.bb')`, 3000));

	// Rechtsklick auf die leere Fläche: der Ordner selbst, ohne Umbenennen/Löschen
	const tree = await js(win, `(() => { const t = document.querySelector('.explorer-tree').getBoundingClientRect(); return { x: Math.round(t.left + t.width / 2), y: Math.round(t.bottom - 20) }; })()`);
	await mouse(tree, 'right');
	await waitFor(win, `document.querySelector('.menu-dropdown') !== null`, 2000);
	const emptyItems = await menuItems();
	check('Leere Fläche: Menü ohne Umbenennen und Löschen', emptyItems.join('|') === 'New File...|New Folder...|Show in File Manager|Copy Path', emptyItems.join('|'));
	await pick('explorer.newFolder');
	await answer('grafik');
	check('Neuer Ordner: angelegt und in der Liste',
		fs.statSync(path.join(game, 'grafik'), { throwIfNoEntry: false })?.isDirectory() === true && (await rows()).includes('/grafik'), (await rows()).join());

	// Rechtsklick auf einen Ordner: neue Datei darin
	await rightClick(rowSel('daten'));
	await pick('explorer.newFile');
	await answer('boss.bb');
	check('Neue Datei im Ordner: angelegt, Ordner aufgeklappt, Datei im Editor offen',
		fs.existsSync(path.join(game, 'daten', 'boss.bb')) && (await rows()).includes('boss.bb') &&
		await waitFor(win, `window.__ide.app.documents.active?.title === 'boss.bb'`, 3000), (await rows()).join());

	// Ungültiger Name: Meldung, dann neue Frage
	await rightClick(rowSel('grafik'));
	await pick('explorer.newFolder');
	await answer('..');
	const badName = await waitFor(win, `/must not be/.test(document.querySelector('.dialog-text')?.textContent || '')`, 2000);
	await clickDialog(win, 'ok');
	await sleep(200);
	check('Ungültiger Name: Meldung, danach wird noch einmal gefragt', badName && await waitFor(win, `document.querySelector('.dialog-input') !== null`, 2000));
	await clickDialog(win, 'cancel');
	await sleep(200);

	// Tastatur: F2 und Entf auf der Zeile mit dem Fokus
	await js(win, `document.querySelector(${JSON.stringify(rowSel('haupt.bb'))}).focus()`);
	await js(win, `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'F2', bubbles: true, cancelable: true }))`);
	const f2 = await waitFor(win, `document.querySelector('.dialog-input')?.value === 'haupt.bb'`, 2000);
	await clickDialog(win, 'cancel');
	await sleep(200);
	check('F2 auf einer Zeile fragt nach dem neuen Namen', f2);
	await js(win, `document.querySelector(${JSON.stringify(rowSel('haupt.bb'))}).focus()`);
	await js(win, `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }))`);
	const asked = await waitFor(win, `/Move "haupt.bb" to the ${bin}\\?/.test(document.querySelector('.dialog-text')?.textContent || '')`, 2000);
	await clickDialog(win, 'no');
	await sleep(300);
	check('Entf fragt nach; Abbrechen lässt die Datei', asked && fs.existsSync(path.join(game, 'haupt.bb')) && trashed.length === 0);
	await js(win, `document.querySelector(${JSON.stringify(rowSel('haupt.bb'))}).focus()`);
	await js(win, `document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true, cancelable: true }))`);
	await waitFor(win, `document.querySelector('.dialog-button[data-id="yes"]') !== null`, 2000);
	const yesLabel = await js(win, `document.querySelector('.dialog-button[data-id="yes"]').textContent`);
	await clickDialog(win, 'yes');
	await sleep(500);
	check('Löschen: in den Papierkorb, Reiter ohne Änderungen geht mit, Zeile weg',
		yesLabel === `Move to ${bin}` && trashed.length === 1 && trashed[0] === path.join(game, 'haupt.bb') &&
		await js(win, `!window.__ide.app.documents.list().some((d) => d.title === 'haupt.bb')`) && !(await rows()).includes('haupt.bb'),
		`${yesLabel} | ${trashed.join()} | ${(await rows()).join()}`);

	// Geänderte Datei: die Rückfrage sagt es, der Reiter bleibt
	await rightClick(rowSel('welt.bb'));
	await pick('explorer.delete');
	const warned = await waitFor(win, `/Unsaved changes in welt\\.bb/.test(document.querySelector('.dialog-text')?.textContent || '')`, 2000);
	if (process.env.UI_SHOT) fs.writeFileSync(path.join(process.env.UI_SHOT, 'p17-delete.png'), (await win.webContents.capturePage()).toPNG());
	await clickDialog(win, 'yes');
	await sleep(500);
	check('Geänderte Datei löschen: Rückfrage nennt die Änderungen, Reiter bleibt offen und geändert',
		warned && !fs.existsSync(path.join(game, 'welt.bb')) && await js(win, `window.__ide.app.documents.list().some((d) => d.title === 'welt.bb' && d.dirty)`));

	// Im Dateimanager zeigen, Pfad kopieren
	await rightClick(rowSel('daten'));
	await pick('explorer.reveal');
	await rightClick(rowSel('daten'));
	await pick('explorer.copyPath');
	await sleep(200);
	check('Im Dateimanager zeigen und Pfad kopieren treffen den Ordner',
		shown.join() === path.join(game, 'daten') && copied.join() === path.join(game, 'daten'), `${shown.join()} | ${copied.join()}`);

	// Entf im Editor bleibt Entf
	await js(win, `${edApi}.editor.focus()`);
	await key(win, { key: 'Delete' });
	await sleep(300);
	check('Entf mit Fokus im Editor löscht keine Datei', !(await dialogOpen(win)) && trashed.length === 2);

	check('Dateiliste-Menü: keine Fehler auf der Konsole', errors.length === 0, errors.slice(0, 3).join(' || '));
	win.destroy();
	filesService.setTrashImpl(null);
	shellService.setImpl(null);
	hostService.setLaunchArgs(['electron', 'app'], false, dir);
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

// Steam einrichten (STEAM.md, ST3), der ganze Weg: ein Paket von BLTZNXT, das
// Steamworks-SDK des Nutzers, ein Programm mit Steam-Befehlen. Nur geprüft (F7),
// nicht gestartet: es spräche mit dem Steam-Konto. Baut in plugins/ des Pakets,
// deshalb nie gegen das Repository.
//
//   STEAMWORKS_SDK=... UI_PACKAGE=dist/bltznxt-v...  UI_ONLY=Steam
async function scenarioSteam() {
	const sdk = process.env.STEAMWORKS_SDK;
	const pkg = process.env.UI_PACKAGE && path.resolve(process.env.UI_PACKAGE);
	if (!sdk || !pkg) {
		console.log('SKIP  Steam einrichten (STEAMWORKS_SDK und UI_PACKAGE nicht gesetzt)');
		return;
	}
	const plugin = path.join(pkg, 'plugins', 'bltzsteam');
	fs.rmSync(plugin, { recursive: true, force: true });
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-ui-'));
	const source = path.join(dir, 'spiel.bb');
	fs.copyFileSync(path.join(pkg, 'samples', 'steam', 'steam480.bb'), source);
	const exe = path.join(pkg, 'bin', process.platform === 'win32' ? 'blitzcc.exe' : 'blitzcc');
	fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ version: 1, settings: { 'toolchain.compilerPath': exe } }));
	const pages = [];
	shellService.setImpl({ openPath: async () => '', showItemInFolder: () => {}, writeText: () => {}, openUrl: async (url) => pages.push(url) });
	hostService.setLaunchArgs(['electron', 'app', source], false, dir);
	const { win, errors, started } = await openWindow(dir, { offscreen: Boolean(process.env.UI_SHOT) });
	check('Steam: IDE gestartet', started);
	if (!started) return win.destroy();
	const shot = async (name) => {
		if (!process.env.UI_SHOT) return;
		await sleep(400);
		fs.writeFileSync(path.join(process.env.UI_SHOT, name + '.png'), (await win.webContents.capturePage()).toPNG());
	};
	const dialog = () => js(win, `(() => { const d = document.querySelector('.dialog'); return d ? { title: d.querySelector('.dialog-title').textContent, text: d.querySelector('.dialog-text').textContent, buttons: [...d.querySelectorAll('.dialog-button')].map((b) => b.dataset.id).join() } : null; })()`);
	const output = () => js(win, `window.__ide.app.services.get('build').lines.map((l) => l.text).join('\\n')`);
	await waitFor(win, `window.__ide.app.context.get('toolchain.available') && window.__ide.app.documents.active !== null`);

	// Das Menü
	await js(win, `document.querySelector('.menu-title[data-menu="program"]').click()`);
	check('Steam: Eintrag im Menü Programm', await js(win, `document.querySelector('.menu-item[data-command="steam.setup"] .menu-label')?.textContent === 'Set Up Steam (experimental)...'`));
	await js(win, `document.body.click()`);

	// F7 ohne Plugin: der Hinweis statt der Fehlermeldung
	await key(win, { key: 'F7' });
	await waitFor(win, `document.querySelector('.dialog') !== null`);
	let d = await dialog();
	check('Steam: Befehl unbekannt, Einrichten angeboten', Boolean(d) && d.title === 'Set up Steam' && d.text.startsWith('SteamInit is a command of the Steam plugin') && d.buttons === 'choose,page,cancel', JSON.stringify(d));
	await shot('steam-hint');
	await clickDialog(win, 'page');
	await sleep(200);
	check('Steam: Download-Seite von Valve, Dialog bleibt', pages.join() === 'https://partner.steamgames.com/downloads/list' && (await dialogOpen(win)), pages.join());

	// Falscher Ordner, dann der richtige
	dialogStub.folderAnswers.push(dir);
	await clickDialog(win, 'choose');
	await waitFor(win, `/not the folder/.test(document.querySelector('.dialog-text')?.textContent || '')`, 5000);
	d = await dialog();
	check('Steam: falscher Ordner wird erklärt', Boolean(d) && d.text.includes(dir), JSON.stringify(d));
	await clickDialog(win, 'ok');
	await sleep(200);
	await key(win, { key: 'F7' });
	await waitFor(win, `document.querySelector('.dialog') !== null`);
	dialogStub.folderAnswers.push(sdk);
	await clickDialog(win, 'choose');
	const built = await waitFor(win, `window.__ide.app.services.get('build').lines.some((l) => l.text === 'No errors found.')`, 120000);
	check('Steam: Plugin gebaut, danach von selbst neu geprüft, ohne Fehler', built && !(await dialogOpen(win)), (await output()).replace(/\n/g, ' | '));
	check('Steam: Plugin liegt in plugins/ von BLTZNXT', fs.existsSync(path.join(plugin, 'bltzsteam.bltzplug')), fs.existsSync(plugin) ? fs.readdirSync(plugin).join() : 'fehlt');
	check('Steam: SDK gemerkt', (await js(win, `window.__ide.app.settings.get('steam.sdkPath')`)) === sdk);
	check('Steam: Befehle in der Vervollständigung', await js(win, `window.__ide.app.services.get('toolchain').symbols().then((s) => s.commands.some((c) => c.name === 'SteamSetAchievement' && c.plugin === 'bltzsteam'))`));

	// Noch einmal über das Menü: ein Knopf genügt
	await js(win, `void window.__ide.app.run('steam.setup'); 0`);
	await waitFor(win, `document.querySelector('.dialog') !== null`, 5000);
	d = await dialog();
	check('Steam: eingerichtet, erneut bauen mit demselben SDK', Boolean(d) && /^The Steam plugin \d+\.\d+\.\d+ is set up\./.test(d.text) && d.text.includes(sdk) && d.buttons === 'build,choose,page,cancel', JSON.stringify(d));
	await shot('steam-again');
	await clickDialog(win, 'build');
	await waitFor(win, `/is ready/.test(document.querySelector('.dialog-text')?.textContent || '')`, 120000);
	d = await dialog();
	check('Steam: Erfolgsmeldung', Boolean(d) && d.buttons === 'ok' && d.text.includes('samples/steam'), JSON.stringify(d));
	await shot('steam-ready');
	await clickDialog(win, 'ok');

	check('Steam: keine Fehler auf der Konsole', errors.length === 0, errors.slice(0, 3).join(' || '));
	win.destroy();
	shellService.setImpl(null);
	hostService.setLaunchArgs(['electron', 'app'], false, dir);
	fs.rmSync(plugin, { recursive: true, force: true });
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

async function scenarioCorruptSettings() {
	const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bltznxt-ui-'));
	fs.writeFileSync(path.join(dir, 'settings.json'), '{ das ist kein json', 'utf8');
	const { win, errors, started } = await openWindow(dir);
	check('Kaputte Einstellungen: IDE startet trotzdem', started);
	if (!started) return win.destroy();

	const shown = await waitFor(win, `document.querySelector('.dialog') !== null`, 5000);
	check('Kaputte Einstellungen: Dialog erscheint', shown);
	const bad = path.join(dir, 'settings.json.bad');
	check('Kaputte Einstellungen: Original als settings.json.bad gesichert',
		fs.existsSync(bad) && fs.readFileSync(bad, 'utf8') === '{ das ist kein json');
	check('Kaputte Einstellungen: es gelten die Vorgaben', await js(win, `window.__ide.app.settings.get('editor.tabSize') === 4`));
	check('Kaputte Einstellungen: keine Fehler auf der Konsole', errors.length === 0, errors.slice(0, 3).join(' || '));
	win.destroy();
	fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
}

// Ohne diesen Hörer beendet Electron die App, sobald das erste Testfenster zugeht.
app.on('window-all-closed', () => {});

app.whenReady().then(async () => {
	if (!fs.existsSync(DIST)) {
		console.log('FAIL  dist/index.html fehlt — erst "npm run build" (oder "npm run test:ui")');
		app.exit(1);
		return;
	}
	bridge.register(ipcMain);
	// UI_ONLY=Language,Editor: nur diese Szenarien (Namen ohne "scenario")
	const only = (process.env.UI_ONLY || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
	const scenarios = {
		Normal: scenarioNormal,
		Help: scenarioHelp,
		QuickHelp: scenarioQuickHelp,
		LaunchFilesAndAbschalten: scenarioLaunchFilesAndAbschalten,
		Editor: scenarioEditor,
		Build: scenarioBuild,
		Debugger: scenarioDebugger,
		Sidebar: scenarioSidebar,
		Project: scenarioProject,
		Language: scenarioLanguage,
		Packages: scenarioPackages,
		SettingsClose: scenarioSettingsClose,
		IntelliSense: scenarioIntelliSense,
		JumpList: scenarioJumpList,
		Definition: scenarioDefinition,
		FileContextMenu: scenarioFileContextMenu,
		Steam: scenarioSteam,
		CorruptSettings: scenarioCorruptSettings
	};
	try {
		for (const [name, run] of Object.entries(scenarios)) {
			if (only.length && !only.includes(name.toLowerCase())) continue;
			await run();
		}
	} catch (err) {
		console.log('FAIL  Testlauf abgebrochen:', err && err.stack ? err.stack : err);
		failures++;
	}
	console.log(`\n${failures === 0 ? 'Alle Prüfungen bestanden.' : failures + ' fehlgeschlagen.'}`);
	app.exit(failures === 0 ? 0 : 1);
});
