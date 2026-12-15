// Runnable, asset-free introductions. The editor always receives a new buffer.
const lessons = [
	['start', 'first', 'hello', `Graphics 640,480,0,2
SetBuffer BackBuffer()
Text 24,24,"Hello BLTZNXT!"
Flip
WaitKey
End`],
	['start', 'lesson2', 'count', `Graphics 640,480,0,2
SetBuffer BackBuffer()
For i = 1 To 5
    Text 24,i*24,Str(i)
Next
Flip
WaitKey
End`],
	['start', 'lesson3', 'window', `Graphics 640,480,0,2
SetBuffer BackBuffer()
Color 40,180,255
Rect 20,20,GraphicsWidth()-40,60
Flip
WaitKey
End`],
	['tutorials', 'course', 'courseInfo', `Graphics 640,480,0,2
SetBuffer BackBuffer()
While Not KeyHit(1)
    Cls
    x = (x + 2) Mod 640
    Oval x,220,32,32
    Flip
Wend
End`, '2d'],
	['tutorials', 'cube', 'cubeInfo', `Graphics3D 640,480,0,2
SetBuffer BackBuffer()
camera = CreateCamera()
light = CreateLight()
box = CreateCube()
PositionEntity box,0,0,5
While Not KeyHit(1)
    TurnEntity box,0.5,1,0
    RenderWorld
    Flip
Wend
End`, '3d'],
	['examples', 'circle', 'circleInfo', `Graphics 640,480,0,2
SetBuffer BackBuffer()
Color 240,160,40
Oval 220,140,200,200
Flip
WaitKey
End`],
	['examples', 'dice', 'diceInfo', `Graphics 640,480,0,2
SetBuffer BackBuffer()
SeedRnd MilliSecs()
Text 300,220,Str(Rand(1,6))
Flip
WaitKey
End`],
];

const outputs = { first: 'Hello BLTZNXT!', lesson2: '1\n2\n3\n4\n5' };

export function addLessons(items, t, lang) {
	for (const [position, [area, key, info, code, section]] of lessons.entries()) {
		const title = t(key), summary = t(info), id = '@' + key;
		items.set(id, { id, title, summary, code, output: outputs[key], position, lang, route: section ? [area, section] : [area],
			terms: [[title.toLowerCase(), 8], [summary.toLowerCase(), 3], [code.toLowerCase(), 1]] });
	}
}

// Full projects rely on adjacent includes and assets. Never turn them into scratch buffers.
const games = [
	{
		name: 'bltzcrft', title: 'BLTZCRFT',
		summary: 'Explore a procedurally generated block world, gather resources and craft items.',
		controls: 'Click the window to capture the mouse. Move with WASD, look around with the mouse and press Space to jump. Tab releases the mouse.',
		files: 'welt.bb builds the world, inventar.bb manages the inventory and rezepte.bb contains the crafting recipes.'
	},
	{
		name: 'friendlyfire', title: 'Friendly Fire',
		summary: 'A small arena shooter: play alone or with up to eight players over the LAN, in two arenas, with three weapons, items and positional sound.',
		controls: 'In the menu choose with the arrow keys or the mouse and start with Enter. In the game click the window to capture the mouse; Tab releases it and Esc returns to the menu. Move with WASD or the arrow keys, look with the mouse, jump with Space, fire with the left mouse button and pick a weapon with 1, 2, 3 or the mouse wheel. F1 toggles the display.',
		files: 'menue.bb draws the main menu, netz.bb runs the LAN game over UDP, runde.bb sets a round up, karte.bb loads the arenas from daten/arena*.glb and waffen.bb handles the weapons.'
	}
];

export function addGames(items) {
	for (const game of games) {
		const id = '@game:' + game.name;
		const source = 'samples/' + game.name + '/' + game.name + '.bb';
		items.set(id, { id, title: game.title, summary: game.summary, game, source, lang: 'en', route: ['games'],
			terms: [[game.title.toLowerCase(), 10], [source, 6], [game.summary.toLowerCase(), 3], ['games', 4]] });
	}
}

export async function localSource(ctx, source) {
	const toolchain = ctx.services.tryGet('toolchain');
	if (!ctx.platform.hasBackend || !toolchain) return null;
	const info = toolchain.info || await toolchain.getInfo();
	if (!info?.available || !info.path) return null;
	const root = info.path.replaceAll('\\', '/').replace(/\/bin\/[^/]+$/i, '');
	const path = root + '/' + source;
	return await ctx.platform.invoke('files', 'exists', path) ? path : null;
}
