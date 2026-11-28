// Farben und Editor-Einstellungen aus der `cfg/blitzide.prefs` der
// Original-IDE übernehmen (PLAN.md, P8).
//
// Das Format (blitzide/prefs.cpp): je Zeile Schlüssel, Tab, Wert. Farben
// stehen als Hexzahl ohne führende Nullen da — `rgb_string ff66` ist #00ff66,
// in der Reihenfolge Rot, Grün, Blau (die Vorgabe `rgb_bkgrnd 225588` ist das
// Blau der Original-IDE). Schriften: `font_editor blitz 12` = Name und Größe in
// Punkt; "blitz" ist die Bitmapschrift `cfg/Blitz.fon`, die es hier nicht gibt.

/** Schlüssel der Original-IDE -> Pflichtfarbe eines Themes. */
export const PREFS_COLORS = {
	rgb_bkgrnd: 'background',
	rgb_string: 'string',
	rgb_ident: 'identifier',
	rgb_keyword: 'keyword',
	rgb_comment: 'comment',
	rgb_digit: 'number',
	rgb_default: 'default'
};

/**
 * Liest eine blitzide.prefs. Wirft nie; was fehlt oder kaputt ist, fehlt im Ergebnis.
 * @param {string} text
 * @returns {{ editor: Record<string, string>, complete: boolean, tabSize?: number, blockCursor?: boolean, font?: { family: string, sizePx: number } }}
 */
export function parsePrefs(text) {
	const editor = {};
	const out = { editor, complete: false };
	for (const raw of String(text).split(/\r?\n/)) {
		const m = /^(\S+)\s+(.*)$/.exec(raw.trim());
		if (!m) continue;
		const [, key, value] = m;
		if (PREFS_COLORS[key] && /^[0-9a-fA-F]{1,6}$/.test(value.trim())) {
			editor[PREFS_COLORS[key]] = '#' + value.trim().toLowerCase().padStart(6, '0');
		} else if (key === 'edit_tabs' && /^\d+$/.test(value.trim())) {
			const n = Number(value);
			if (n >= 1 && n <= 16) out.tabSize = n;
		} else if (key === 'edit_blkcursor' && /^[01]$/.test(value.trim())) {
			out.blockCursor = value.trim() === '1';
		} else if (key === 'font_editor') {
			const f = /^(.*\S)\s+(\d+)$/.exec(value.trim());
			if (f && f[1].toLowerCase() !== 'blitz') {
				out.font = { family: f[1], sizePx: Math.round((Number(f[2]) * 4) / 3) };
			}
		}
	}
	out.complete = Object.values(PREFS_COLORS).every((k) => editor[k]);
	return out;
}

/**
 * Datei wählen, lesen, als eigenes Theme "Blitz3D (imported)" speichern und
 * die Editor-Einstellungen übernehmen.
 * @returns {Promise<any | null>} das neue Theme
 */
export async function importPrefs(ctx) {
	const { platform, i18n } = ctx;
	const t = (k, p) => i18n.t(k, p);
	if (!platform.hasBackend) return null;
	const dialogs = ctx.services.get('dialogs');
	const paths = await platform.invoke('dialog', 'open', {
		title: t('settings.theme.importPrefs'),
		filters: [{ name: 'blitzide.prefs', extensions: ['prefs'] }]
	});
	if (!paths) return null;
	const { bytes } = await platform.invoke('files', 'read', paths[0]);
	const prefs = parsePrefs(new TextDecoder('windows-1252').decode(new Uint8Array(bytes)));
	if (!prefs.complete) {
		await dialogs.message({
			title: t('settings.theme.importPrefs'),
			text: t('settings.prefs.incomplete'),
			buttons: [{ id: 'ok', label: t('button.ok'), default: true }]
		});
		return null;
	}
	const themes = ctx.services.get('themes');
	const label = t('settings.prefs.themeName');
	const theme = { id: themes.uniqueId(label), label, dark: true, editor: prefs.editor };
	await themes.save(theme);
	if (prefs.tabSize !== undefined) ctx.settings.set('editor.tabSize', prefs.tabSize);
	if (prefs.blockCursor !== undefined) ctx.settings.set('editor.blockCursor', prefs.blockCursor);
	if (prefs.font) {
		ctx.settings.set('editor.fontFamily', `'${prefs.font.family}', Consolas, monospace`);
		ctx.settings.set('editor.fontSize', prefs.font.sizePx);
	}
	return theme;
}
