const { app, BrowserWindow, Menu, ipcMain } = require('electron');
const path = require('path');

const bridge = require('./electron/bridge');
const store = require('./electron/services/store');
const host = require('./electron/services/host');
const windowService = require('./electron/services/window');
const filesService = require('./electron/services/files');
const sessionLog = require('./electron/services/session-log');

function createWindow() {
	const win = new BrowserWindow({
		width: 1100,
		height: 800,
		backgroundColor: '#1e1e1e',
		// Unter Windows kommt das Symbol aus der .exe; Linux braucht es am Fenster
		// (Taskleiste, Alt+Tab). Gleiche Datei wie im Menüeintrag, siehe
		// scripts/install-desktop.sh.
		...(process.platform === 'linux' ? { icon: path.join(__dirname, 'icons', 'bltznxt-256.png') } : {}),
		webPreferences: {
			// Der Renderer bekommt kein Node. Alles, was das Betriebssystem
			// berührt, läuft im Main-Prozess und wird über electron/preload.js
			// und electron/bridge.js als schmale API freigegeben — siehe
			// src/platform/index.js.
			nodeIntegration: false,
			contextIsolation: true,
			preload: path.join(__dirname, 'electron', 'preload.js'),
			// Unverändert aus der ersten Fassung übernommen: im Build lädt die
			// App über file://, wo manche Browser Worker blockieren — Monaco
			// braucht sie. Sollte fallen, sobald der gepackte Build getestet
			// ist; mit contextIsolation ist der Renderer ohnehin abgeschottet.
			webSecurity: false
		}
	});

	// Schließen nur mit Zustimmung des Renderers (Rückfrage bei ungespeicherten Dateien)
	windowService.installCloseGuard(win, bridge.send);

	// Fürs Sitzungsprotokoll: Ereignisse, nach denen die IDE "einfach weg" sein kann
	win.webContents.on('render-process-gone', (_event, details) => sessionLog.write(`renderer gone: ${details.reason} (exit code ${details.exitCode})`));
	win.on('unresponsive', () => sessionLog.write('window unresponsive'));
	win.on('responsive', () => sessionLog.write('window responsive again'));

	// Prüfen, ob wir im Dev-Modus sind (Vite Server läuft)
	const isDev = process.env.NODE_ENV === 'development';

	if (isDev) {
		// Vite Standard-Port ist 5173
		win.loadURL('http://localhost:5173');
		win.webContents.openDevTools(); // DevTools automatisch öffnen
	} else {
		// Im Build-Modus die Datei laden
		win.loadFile(path.join(__dirname, 'dist/index.html'));
	}
}

app.whenReady().then(() => {
	// Die Menüleiste zeichnet die IDE selbst (src/shell/menubar.js) aus den
	// Beiträgen der Erweiterungen; das Standardmenü von Electron stört nur.
	Menu.setApplicationMenu(null);

	store.setBaseDir(app.getPath('userData'));
	sessionLog.write(`start: BLTZNXT IDE ${app.getVersion()}, Electron ${process.versions.electron}, ${process.platform}`);
	host.setLaunchArgs(process.argv, app.isPackaged);
	bridge.register(ipcMain);
	// Temporäre Dateien namenloser Tabs abgestürzter Sitzungen wegräumen
	filesService.cleanScratch().catch(() => {});
	createWindow();
});

// Von außen beendet: Konsole geschlossen (SIGHUP), Strg+C (SIGINT), kill (SIGTERM).
// Ins Protokoll, dann wie bisher beenden — mit Rückfrage bei ungespeicherten Dateien
// ist hier nichts zu machen, das Betriebssystem wartet nicht.
for (const signal of ['SIGHUP', 'SIGINT', 'SIGTERM']) {
	process.on(signal, () => {
		sessionLog.write(`quit: ended from outside (${signal})`);
		app.quit();
	});
}

// Die eigenen temporären Dateien beim Beenden löschen
let scratchCleaned = false;
app.on('will-quit', (event) => {
	if (!scratchCleaned) sessionLog.write('quit');
	if (scratchCleaned) return;
	event.preventDefault();
	scratchCleaned = true;
	filesService.cleanScratch({ own: true }).finally(() => app.quit());
});

app.on('window-all-closed', () => {
	if (process.platform !== 'darwin') app.quit();
});
