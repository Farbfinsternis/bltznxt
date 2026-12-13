// Markdown-Teilmenge der Hilfe (ide/help/SCHEMA.md) -> bereinigtes HTML.
//
// Bewusst klein und streng: was nicht in SCHEMA.md steht, ist ein Fehler, kein
// stilles Durchreichen. Alle Texte werden maskiert, bevor Markup entsteht; das
// Ergebnis enthält nur die in SCHEMA.md genannten Elemente. Keine Abhängigkeiten.

'use strict';

const CODE_LANGS = new Set(['blitz', 'text', 'sh', 'bat']);

const escapeHtml = (s) =>
	String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Anker einer Überschrift: "Differences to Blitz3D" -> "differences-to-blitz3d" */
function slug(text) {
	return String(text)
		.toLowerCase()
		.replace(/`/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '');
}

/**
 * @param {string} body  Markdown ohne Front Matter
 * @param {{ line?: number }} [opts]  line: Zeile des Rumpfanfangs in der Datei (für Meldungen)
 * @returns {{ html: string, headings: Array<{ text: string, anchor: string, level: number }>,
 *             links: Array<{ id: string, anchor: string, line: number }>,
 *             errors: Array<{ line: number, message: string }> }}
 */
function renderMarkdown(body, { line: firstLine = 1 } = {}) {
	const lines = String(body).replace(/\r\n?/g, '\n').split('\n');
	const out = [];
	const headings = [];
	const links = [];
	const errors = [];
	let lineNo = 0; // Index in lines
	const fail = (message, at = lineNo) => errors.push({ line: firstLine + at, message });

	// ---- Inline ---------------------------------------------------------------
	function inline(text, at) {
		const holes = [];
		const hole = (html) => `\u0000${holes.push(html) - 1}\u0000`;
		let s = String(text);
		// Code zuerst: darin ist alles wörtlich
		s = s.replace(/`([^`]+)`/g, (_, code) => hole(`<code>${escapeHtml(code)}</code>`));
		if (/`/.test(s)) fail('unclosed inline code', at);
		if (/<\/?[A-Za-z!?]/.test(s)) fail('raw HTML is not allowed', at);
		s = s.replace(/!\[[^\]]*\]\([^)]*\)/g, () => {
			fail('images are not allowed', at);
			return '';
		});
		if (/\[\^/.test(s)) fail('footnotes are not allowed', at);
		s = s.replace(/\[([^\]]+)\]\(([^)\s]*)\)/g, (_, label, url) => {
			const inner = emphasis(escapeHtml(label));
			const m = /^help:([a-z][a-z0-9]*(?:\.[a-z0-9][a-z0-9_-]*)+)(?:#([a-z0-9-]+))?$/.exec(url);
			if (m) {
				links.push({ id: m[1], anchor: m[2] || '', line: firstLine + at });
				return hole(`<a data-help="${m[1]}"${m[2] ? ` data-anchor="${m[2]}"` : ''}>${inner}</a>`);
			}
			if (/^https:\/\/[^\s"<>]+$/.test(url)) return hole(`<a href="${escapeHtml(url)}" data-external>${inner}</a>`);
			fail(`link target not allowed: "${url}" (help:<id> or https:// only)`, at);
			return hole(inner);
		});
		s = emphasis(escapeHtml(s));
		return s.replace(/\u0000(\d+)\u0000/g, (_, i) => holes[Number(i)]);
	}
	function emphasis(s) {
		return s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*\s][^*]*)\*/g, '<em>$1</em>');
	}

	// ---- Blöcke ---------------------------------------------------------------
	const isBlank = (l) => /^\s*$/.test(l);
	const LIST = /^(\s*)(-|\d+\.)\s+(.*)$/;
	const startsBlock = (l) => /^(#|```|~~~|>|\|)/.test(l) || LIST.test(l);

	while (lineNo < lines.length) {
		const l = lines[lineNo];
		if (isBlank(l)) {
			lineNo++;
			continue;
		}

		// Codeblock
		let m = /^```(.*)$/.exec(l);
		if (m) {
			const lang = m[1].trim();
			if (!lang) fail('a code block needs a language (blitz, text, sh, bat)');
			else if (!CODE_LANGS.has(lang)) fail(`code block language "${lang}" is not allowed (blitz, text, sh, bat)`);
			const start = lineNo;
			const code = [];
			lineNo++;
			while (lineNo < lines.length && !/^```\s*$/.test(lines[lineNo])) code.push(lines[lineNo++]);
			if (lineNo >= lines.length) fail('unclosed code block', start);
			lineNo++;
			out.push(`<pre data-lang="${CODE_LANGS.has(lang) ? lang : 'text'}"><code>${escapeHtml(code.join('\n'))}</code></pre>`);
			continue;
		}
		if (/^~~~/.test(l)) {
			fail('use ``` for code blocks');
			lineNo++;
			continue;
		}

		// Überschriften
		m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l);
		if (m) {
			const level = m[1].length;
			if (level === 1) fail('no # heading in the body: the title comes from the front matter');
			else if (level > 3) fail('only ## and ### headings are allowed');
			const text = m[2];
			const anchor = slug(text);
			if (level === 2 || level === 3) {
				headings.push({ text, anchor, level });
				out.push(`<h${level} id="${anchor}">${inline(text, lineNo)}</h${level}>`);
			}
			lineNo++;
			continue;
		}

		// Hinweis (Blockzitat)
		if (/^>/.test(l)) {
			const para = [];
			while (lineNo < lines.length && /^>/.test(lines[lineNo])) {
				const inner = lines[lineNo].replace(/^>\s?/, '');
				if (/^>/.test(inner)) fail('nested block quotes are not allowed');
				para.push(inner);
				lineNo++;
			}
			const paras = para.join('\n').split(/\n\s*\n/).map((p) => `<p>${inline(p.replace(/\n/g, ' ').trim(), lineNo - 1)}</p>`);
			out.push(`<blockquote>${paras.join('')}</blockquote>`);
			continue;
		}

		// Tabelle
		if (/^\|/.test(l)) {
			const start = lineNo;
			const rows = [];
			while (lineNo < lines.length && /^\|/.test(lines[lineNo])) rows.push(lines[lineNo++]);
			const cells = (row) =>
				row.replace(/^\|/, '').replace(/\|\s*$/, '').replace(/\\\|/g, '\u0001').split('|').map((c) => c.replace(/\u0001/g, '|').trim());
			if (rows.length < 2 || !/^\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(rows[1])) {
				fail('a table needs a header row and a separator row (|---|---|)', start);
				continue;
			}
			const head = cells(rows[0]);
			const align = cells(rows[1]).map((c) => (c.startsWith(':') && c.endsWith(':') ? 'center' : c.endsWith(':') ? 'right' : ''));
			const attr = (i) => (align[i] ? ` style="text-align:${align[i]}"` : '');
			let html = '<table><thead><tr>' + head.map((c, i) => `<th${attr(i)}>${inline(c, start)}</th>`).join('') + '</tr></thead><tbody>';
			rows.slice(2).forEach((row, r) => {
				const cs = cells(row);
				if (cs.length !== head.length) fail(`table row has ${cs.length} cells, the header ${head.length}`, start + 2 + r);
				html += '<tr>' + cs.map((c, i) => `<td${attr(i)}>${inline(c, start + 2 + r)}</td>`).join('') + '</tr>';
			});
			out.push(html + '</tbody></table>');
			continue;
		}

		// Listen (eine Verschachtelungsebene)
		if (LIST.test(l)) {
			const items = []; // { ordered, text, children: [] }
			let ordered = null;
			while (lineNo < lines.length && !isBlank(lines[lineNo])) {
				const cur = lines[lineNo];
				const li = LIST.exec(cur);
				if (li) {
					const indent = li[1].replace(/\t/g, '    ').length;
					const isOrdered = li[2] !== '-';
					if (/^\[[ xX]\]/.test(li[3])) fail('task lists are not allowed');
					const item = { ordered: isOrdered, text: li[3], children: [] };
					if (indent === 0) {
						if (ordered === null) ordered = isOrdered;
						else if (ordered !== isOrdered) fail('do not mix - and 1. in one list');
						items.push(item);
					} else if (indent <= 4 && items.length) {
						const parent = items[items.length - 1];
						if (parent.children.length && parent.children[0].ordered !== isOrdered) fail('do not mix - and 1. in one list');
						parent.children.push(item);
					} else {
						fail('lists may be nested one level only');
					}
					item.line = lineNo;
				} else if (/^\s+\S/.test(cur) && items.length) {
					// Fortsetzungszeile des letzten Punkts
					const last = items[items.length - 1];
					const target = last.children.length ? last.children[last.children.length - 1] : last;
					target.text += ' ' + cur.trim();
				} else if (startsBlock(cur)) {
					break;
				} else {
					const last = items[items.length - 1];
					last.text += ' ' + cur.trim();
				}
				lineNo++;
			}
			const render = (list, isOrdered) =>
				`<${isOrdered ? 'ol' : 'ul'}>` +
				list
					.map((it) => `<li>${inline(it.text, it.line)}${it.children.length ? render(it.children, it.children[0].ordered) : ''}</li>`)
					.join('') +
				`</${isOrdered ? 'ol' : 'ul'}>`;
			out.push(render(items, ordered));
			continue;
		}

		// Absatz
		const start = lineNo;
		const para = [];
		while (lineNo < lines.length && !isBlank(lines[lineNo]) && !(para.length && startsBlock(lines[lineNo]))) {
			para.push(lines[lineNo].trim());
			lineNo++;
		}
		out.push(`<p>${inline(para.join(' '), start)}</p>`);
	}

	return { html: out.join('\n'), headings, links, errors };
}

module.exports = { renderMarkdown, slug, escapeHtml, CODE_LANGS };
