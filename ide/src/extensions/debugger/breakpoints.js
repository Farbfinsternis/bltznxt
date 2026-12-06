// Haltepunkte: welche Datei, welche Zeilen. Ohne Monaco, ohne DOM.
//
// Eine Datei heißt wie ihr Pfad, ein namenloser Tab "#<Nummer>". Gemerkt
// werden nur die der Dateien; in die .bb kommt nie etwas.

const isUntitled = (file) => file.startsWith('#');
export const sameKey = (a) => String(a).replace(/\\/g, '/').toLowerCase();

/** Der Name eines Dokuments in dieser Liste. */
export const fileOf = (doc) => doc.uri || `#${doc.id}`;

/** @param {Array<{ file: string, lines: number[] }>} [saved] */
export function createBreakpoints(saved = []) {
	/** @type {Map<string, { file: string, lines: number[], off: Set<number> }>} `off`: das laufende Programm kennt sie nicht */
	const files = new Map();
	const listeners = new Set();

	function store(file, lines) {
		const clean = [...new Set(lines)].filter((n) => Number.isInteger(n) && n > 0).sort((a, b) => a - b);
		if (clean.length) files.set(sameKey(file), { file, lines: clean, off: new Set() });
		else files.delete(sameKey(file));
	}
	for (const s of Array.isArray(saved) ? saved : []) {
		if (s && typeof s.file === 'string' && Array.isArray(s.lines)) store(s.file, s.lines);
	}

	const lines = (file) => files.get(sameKey(file))?.lines ?? [];
	function set(file, next) {
		const before = lines(file).join();
		store(file, next);
		if (lines(file).join() !== before) for (const fn of listeners) fn(file);
	}

	return {
		lines,
		set,
		toggle: (file, line) => set(file, lines(file).includes(line) ? lines(file).filter((n) => n !== line) : [...lines(file), line]),
		/** Die Datei heißt jetzt anders: gespeichert, umbenannt. */
		move(from, to) {
			const list = lines(from);
			if (sameKey(from) === sameKey(to) || !list.length) return;
			set(from, []);
			set(to, [...lines(to), ...list]);
		},
		clear() {
			for (const { file } of [...files.values()]) set(file, []);
		},
		/** Zeilen, auf denen das laufende Programm nicht halten kann. */
		isOff: (file, line) => files.get(sameKey(file))?.off.has(line) ?? false,
		setOff(file, list) {
			const f = files.get(sameKey(file));
			if (!f) return;
			f.off = new Set(list);
			for (const fn of listeners) fn(file);
		},
		files: () => [...files.values()].map((f) => f.file),
		get any() { return files.size > 0; },
		saved: () => [...files.values()].filter((f) => !isUntitled(f.file)).map(({ file, lines }) => ({ file, lines })),
		/** @param {(file: string) => void} fn */
		onDidChange(fn) {
			listeners.add(fn);
			return () => listeners.delete(fn);
		}
	};
}

/**
 * Wo steht eine Zeile des einen Textes im anderen? Was vor und hinter der
 * geänderten Stelle liegt, findet sich wieder; mittendrin gilt die Zeile, die
 * dort am nächsten ist.
 */
export function mapLine(from, to, line) {
	if (from === to) return line;
	const a = from.split('\n');
	const b = to.split('\n');
	let head = 0;
	while (head < a.length && head < b.length && a[head] === b[head]) head++;
	if (line <= head) return line;
	let tail = 0;
	while (tail < a.length - head && tail < b.length - head && a[a.length - 1 - tail] === b[b.length - 1 - tail]) tail++;
	if (line > a.length - tail) return line + b.length - a.length;
	return Math.min(line, Math.max(b.length - tail, head + 1, 1), b.length);
}

/**
 * Ein großes Feld in Blöcken: höchstens 100 Einträge je Ebene.
 * @returns {Array<{ start: number, count: number }> | null}  `null`: klein genug zum Zeigen
 */
export function chunks(start, count) {
	if (count <= 100) return null;
	let size = 100;
	while (count / size > 100) size *= 100;
	const out = [];
	for (let i = 0; i < count; i += size) out.push({ start: start + i, count: Math.min(size, count - i) });
	return out;
}
