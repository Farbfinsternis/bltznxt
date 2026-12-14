// Die eingebauten Erweiterungen.
//
// Eine Liste, sonst nichts: wer eine entfernt, ersetzt oder hinzufügt, ändert
// nur diese Datei. Die Reihenfolge ist gleichgültig — `dependsOn` und Dienste
// (`waitFor`) regeln, wer wen braucht.
//
// Kommen später Erweiterungen aus einem Benutzerordner, hängen sie hier
// dieselbe Form an; für die Paritätsphase (PLAN.md, P1–P5) kommen die
// eingebauten Funktionen als weitere Einträge dazu.

import help from './help/index.js';
import workbench from './workbench/index.js';
import toolchain from './toolchain/index.js';
import languageBlitz from './language-blitz/index.js';
import themes from './themes/index.js';
import editor from './editor/index.js';
import outline from './outline/index.js';
import files from './files/index.js';
import buildRun from './build-run/index.js';
import debuggerExtension from './debugger/index.js';
import explorer from './explorer/index.js';
import settingsPage from './settings/index.js';
import projects from './projects/index.js';
import packages from './packages/index.js';
import steam from './steam/index.js';
import gameFolder from './game-folder/index.js';
import steamUpload from './steam-upload/index.js';
import localeDe from './locale-de/index.js';

export const builtinExtensions = [workbench, help, themes, toolchain, languageBlitz, editor, outline, files, buildRun, debuggerExtension, explorer, settingsPage, projects, localeDe, packages, steam, gameFolder, steamUpload];
