// Symbole der Erweiterung "debugger" (16 x 16, einfarbig).

const svg = (d) => `<svg viewBox="0 0 16 16" aria-hidden="true"><path d="${d}"/></svg>`;
const dot = 'M8 11.2a1.6 1.6 0 1 1 0 3.2 1.6 1.6 0 0 1 0-3.2z';

export const icons = {
	// Strich und Dreieck: weiter
	continue: svg('M3 2.5h2v11H3zM7 2.5v11l7-5.5-7-5.5z'),
	pause: svg('M4 2.5h3v11H4zM9 2.5h3v11H9z'),
	// Pfeil über einen Punkt hinweg, zum Punkt, vom Punkt weg
	stepOver: svg('M2 9a6 6 0 0 1 10.8-3.6L14.5 4v5h-5l1.8-1.8A4 4 0 0 0 4 9z' + dot),
	stepInto: svg('M7 1.5h2V6h2.8L8 10 4.2 6H7z' + dot),
	stepOut: svg('M7 10h2V5.5h2.8L8 1.5 4.2 5.5H7z' + dot)
};
