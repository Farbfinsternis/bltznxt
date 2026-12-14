// Keep a two-press sequence only for the same occurrence of the same symbol.
export function createQuickHelp(ctx, index, open) {
	const { services, documents, i18n } = ctx;
	const status = services.tryGet('statusbar');
	const source = services.tryGet('sourceContext');
	const t = i18n.t;
	let pending = null;
	let loadingRange = null;
	let generation = 0;
	function reset() {
		generation++;
		loadingRange = null;
		if (pending) status?.clear('help.quick');
		pending = null;
	}
	function message(key, label, detail) {
		pending = key;
		const full = [label, detail].filter(Boolean).join('   ·   ');
		status?.setText('help.quick', full, full);
	}

	async function run() {
		const cursor = ctx.context.get('document.active') && services.tryGet('blitzSymbols')?.atCursor();
		const r = cursor?.resolution;
		if (!r || r.kind === 'none') {
			reset();
			return open('');
		}
		const key = {
			id: JSON.stringify([cursor.docId, String(cursor.uri), r.range, r.name, r.kind, r.source, r.plugin]),
			range: r.range
		};
		if (r.source === 'user') {
			const line = r.line ? t('help.line', { line: r.line }) : '';
			return message(key, r.displaySignature || r.name, [t('help.kind.' + r.kind), line].filter(Boolean).join(', '));
		}
		loadingRange = key.range;
		const ticket = generation;
		await index.ready;
		if (generation !== ticket) return;
		loadingRange = null;
		const offline = r.kind === 'unknown';
		const article = index.bySymbol(r.name, offline ? undefined : r.plugin || null);
		if ((offline && !article) || pending?.id === key.id || !ctx.settings.get('workbench.showToolbars')) {
			reset();
			return article ? open(article.id) : open('', r.name);
		}
		const signature = r.displaySignature || article?.displaySignature || [r.name, r.signature].filter(Boolean).join(' ');
		const hint = article ? t('help.more') : t('help.lookup');
		const note = offline && article ? t('help.offline') : '';
		const summary = article?.summary || r.help;
		message(key, [signature, hint, note].filter(Boolean).join('   ·   '), summary);
	}

	const track = ctx.subscriptions.add;
	track(documents.on('activated', reset));
	track(documents.on('changed', reset));
	track(documents.on('saved', reset));
	track(documents.on('renamed', reset));
	track(i18n.onDidChange(reset));
	track(ctx.events.on('toolchain:changed', reset));
	if (source) track(source.onDidChange(reset));
	track(reset);
	let stopped = false;
	track(() => { stopped = true; });
	services.waitFor('editor').then(service => {
		if (stopped) return;
		track(service.onDidMount(editor => {
			const listener = editor.onDidChangeCursorPosition(({ position }) => {
				const range = loadingRange || pending?.range;
				if (!range) return;
				if (range.lineNumber !== position.lineNumber ||
					position.column < range.startColumn || position.column > range.endColumn) reset();
			});
			track(() => listener.dispose());
		}));
	});
	return run;
}
