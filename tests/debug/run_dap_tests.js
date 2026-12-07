'use strict';
// Der Debugger von aussen (DEBUGGER.md, DB2): baut die Programme aus
// tests/debug/dap/ mit "blitzcc -d" und steuert sie ueber das Debug Adapter
// Protocol. Aufruf aus dem Projektordner: node tests/debug/run_dap_tests.js [fall]

const assert = require('assert');
const fs = require('fs');
const net = require('net');
const path = require('path');
const { execFileSync } = require('child_process');
const { Session, sleep } = require('./dap_client.js');

const win = process.platform === 'win32';
const exeSuffix = win ? '.exe' : '';
const blitzcc = path.resolve('bin/blitzcc' + exeSuffix);
const outDir = path.resolve('bin/debug/dap');
const srcDir = path.resolve('tests/debug/dap');
fs.mkdirSync(outDir, { recursive: true });

function build(source, name = path.basename(source, '.bb'), flags = []) {
  const out = path.join(outDir, name);
  execFileSync(blitzcc, ['-q', '-d', ...flags, source, '-o', out], { stdio: ['ignore', 'ignore', 'inherit'] });
  return out + exeSuffix;
}
const built = {};
const program = (name) => (built[name] ??= build(path.join(srcDir, name + '.bb')));

const main = path.join(srcDir, 'ablauf.bb');
const werte = path.join(srcDir, 'werte.bb');
const rechnen = path.join(srcDir, 'teile', 'rechnen.bb');

const cases = {
  async 'breakpoints: where they land'(s) {
    await s.start(program('ablauf'));
    // Unter Windows darf der Pfad anders geschrieben sein
    const other = win ? rechnen.toUpperCase().replace(/\\/g, '/') : rechnen;
    const set = await s.configure({
      [main]: [6, 10, { line: 11, column: 5 }, 99],
      [other]: [3, 12],
      [path.join(srcDir, 'fremd.bb')]: [1],
    });
    assert.deepStrictEqual(set[main], ['6:1', '11:1', '11:26', 'none']);
    assert.deepStrictEqual(set[other], ['3:3', 'none']);
    assert.deepStrictEqual(set[path.join(srcDir, 'fremd.bb')], ['none']);
    assert.strictEqual(await s.stopped(), 'breakpoint main program ablauf.bb:6');
    for (let i = 0; i < 3; ++i) {
      assert.strictEqual(await s.go('continue'), 'breakpoint Doppelt teile/rechnen.bb:3');
      assert.deepStrictEqual(await s.stack(), ['Doppelt teile/rechnen.bb:3', 'main program ablauf.bb:7']);
    }
    assert.strictEqual(await s.go('continue'), 'breakpoint main program ablauf.bb:11');
    assert.strictEqual(s.out, '');
    assert.strictEqual(await s.go('continue'), 'breakpoint main program ablauf.bb:11');   // zweite Anweisung
    await s.request('continue', { threadId: 1 });
    await s.event('terminated');
    assert.strictEqual(await s.exit(), 0);
    assert.strictEqual(s.out, 'Summe 12\nfertig\n3\n');
  },

  async 'breakpoints: change while running'(s) {
    await s.start(program('ablauf'));
    await s.configure({ [rechnen]: [2] });
    assert.strictEqual(await s.stopped(), 'breakpoint Doppelt teile/rechnen.bb:2');
    await s.breakpoints(rechnen, []);
    await s.breakpoints(main, [8]);
    assert.strictEqual(await s.go('continue'), 'breakpoint main program ablauf.bb:8');
    await s.breakpoints(main, []);
    await s.request('continue', { threadId: 1 });
    assert.strictEqual(await s.exit(), 0);
  },

  async 'steps: in, over, out'(s) {
    await s.start(program('ablauf'));
    await s.configure({}, { stopOnEntry: true });
    assert.strictEqual(await s.stopped(), 'entry main program ablauf.bb:6');
    assert.strictEqual(await s.go('next'), 'step main program ablauf.bb:7');
    assert.strictEqual(await s.go('next'), 'step main program ablauf.bb:8');
    assert.strictEqual(await s.go('next'), 'step main program ablauf.bb:7');
    assert.strictEqual(await s.go('stepIn'), 'step Doppelt teile/rechnen.bb:2');
    assert.strictEqual(await s.go('next'), 'step Doppelt teile/rechnen.bb:3');
    assert.strictEqual(await s.go('next'), 'step main program ablauf.bb:8');       // ueber das Return hinaus
    assert.strictEqual(await s.go('stepIn'), 'step main program ablauf.bb:7');
    assert.strictEqual(await s.go('stepIn'), 'step Doppelt teile/rechnen.bb:2');
    assert.strictEqual(await s.go('stepOut'), 'step main program ablauf.bb:8');
    await s.request('stepOut', { threadId: 1 });   // aus dem Hauptprogramm: bis zum Ende
    assert.strictEqual(await s.exit(), 0);
  },

  async 'steps: recursion'(s) {
    await s.start(program('ablauf'));
    await s.configure({ [main]: [12] });
    assert.strictEqual(await s.stopped(), 'breakpoint main program ablauf.bb:12');
    assert.strictEqual(await s.go('stepIn'), 'step Tief teile/rechnen.bb:7');
    assert.strictEqual(await s.go('next'), 'step Tief teile/rechnen.bb:8');
    // Schritt ueber den Aufruf seiner selbst: dieselbe Ebene, nicht die naechste
    assert.strictEqual(await s.go('next'), 'step Tief teile/rechnen.bb:9');
    assert.strictEqual((await s.stack()).length, 2);
    await s.request('continue', { threadId: 1 });
    assert.strictEqual(await s.exit(), 0);
    assert.strictEqual(s.out, 'Summe 12\nfertig\n3\n');
  },

  async 'steps: a breakpoint inside a stepped-over function stops'(s) {
    await s.start(program('ablauf'));
    await s.configure({ [main]: [7], [rechnen]: [3] });
    assert.strictEqual(await s.stopped(), 'breakpoint main program ablauf.bb:7');
    assert.strictEqual(await s.go('next'), 'breakpoint Doppelt teile/rechnen.bb:3');
    // Der Schritt ist damit zu Ende: "Weiter" haelt erst am naechsten Haltepunkt
    assert.strictEqual(await s.go('continue'), 'breakpoint main program ablauf.bb:7');
    s.kill();
  },

  async 'pause: busy loop'(s) {
    await s.start(program('warten'), ['schleife']);
    await s.configure();
    await sleep(300);
    const where = await s.go('pause');
    assert.match(where, /^pause main program warten\.bb:(9|10|11|12)$/);
    await s.request('continue', { threadId: 1 });
    await assert.rejects(s.request('stackTrace', { threadId: 1 }), /running/);
    await assert.rejects(s.request('next', { threadId: 1 }), /running/);
    assert.match(await s.go('pause'), /^pause main program/);
    s.kill();
  },

  async 'pause: during Delay'(s) {
    await s.start(program('warten'), ['delay']);
    await s.configure();
    await sleep(300);
    const t = Date.now();
    assert.strictEqual(await s.go('pause'), 'pause main program warten.bb:5');
    assert.ok(Date.now() - t < 2000, 'pause took too long');
    s.kill();
  },

  async 'terminate: halted, running, waiting for input'(s) {
    await s.start(program('ablauf'));
    await s.configure({ [main]: [7] });
    await s.stopped();
    await s.request('terminate');
    assert.strictEqual(await s.exit(), 0);
    assert.strictEqual(s.out, '');
    for (const how of ['schleife', 'delay', 'eingabe']) {
      const t = new Session();
      try {
        await t.start(program('warten'), [how]);
        await t.configure();
        await sleep(200);
        await t.request('terminate');
        assert.strictEqual(await t.exit(), 0, how);
        if (how !== 'eingabe') assert.strictEqual(t.out, 'bereit\n');
      } finally { t.kill(); }
    }
  },

  // "Beenden" trifft das Programm, waehrend es gerade anhaelt: es endet sofort,
  // nicht erst ueber die Notbremse nach drei Sekunden
  async 'terminate: right after pause'() {
    for (let i = 0; i < 40; ++i) {
      const t = new Session();
      try {
        await t.start(program('warten'), ['delay']);
        await t.configure();
        const since = Date.now();
        t.request('pause').catch(() => {});
        await t.request('terminate');
        assert.strictEqual(await t.exit(), 0);
        assert.ok(Date.now() - since < 2500, 'took too long');
      } finally { t.kill(); }
    }
  },

  async 'DebugLog, RuntimeStats, Stop'(s) {
    await s.start(program('protokoll'));
    await s.configure();
    const log = await s.event('output');
    assert.strictEqual(log.output, 'erste Zeile\n');
    assert.strictEqual(log.line, 7);
    assert.strictEqual((await s.event('output')).output, 'Active objects :1\n');
    assert.strictEqual(await s.stopped(), 'breakpoint main program protokoll.bb:9');
    assert.strictEqual(s.last.description, 'Stop');
    await s.request('continue', { threadId: 1 });
    assert.strictEqual(await s.exit(), 0);
    // Die Variable ist weg, ein Kindprogramm erbt sie nicht
    assert.strictEqual(s.out, 'nach Stop\nUmgebung []\n');
    assert.strictEqual(s.err, '');
  },

  async 'values: variables of every kind'(s) {
    await s.start(program('werte'));
    await s.configure({ [werte]: [37] });
    assert.strictEqual(await s.stopped(), 'breakpoint Zeige werte.bb:37');
    const bob = '{leben = 5, tempo# = 2.5, name$ = "Bob"}', eva = '{leben = 0, tempo# = 0.0, name$ = "Eva"}';
    assert.deepStrictEqual(await s.list(await s.scope('Local')), ['n = 3', 't$ = "par"', 'feld# = [2]', 'punkte = 1']);
    assert.deepStrictEqual(await s.list(await s.open(await s.scope('Local'), 'feld#')), ['[0] = 0.0', '[1] = 0.5', '[2] = 0.0']);
    assert.deepStrictEqual(await s.list(await s.scope('Local', 1)),
      ['g.Gegner = ' + eva, 'weg.Gegner = Null', 'x = 2', 'y# = 0.25', 's$ = "Grüße"']);
    const global = await s.scope('Global');
    assert.deepStrictEqual(await s.list(global), ['punkte = 42', 'held.Gegner = ' + bob, 'welt = (3, 2)',
      'namen$ = (1)', 'gross = (25000)', 'feinde.Gegner = (1)']);
    assert.deepStrictEqual(await s.list(await s.scope('Constants')), ['ANZAHL = 3', 'PI_HALB# = 1.5', 'TITEL$ = "Konstante"']);
    // Im Kreis: held -> ziel -> ziel ist wieder held
    assert.deepStrictEqual(await s.list(await s.open(global, 'held.Gegner', 'ziel.Gegner', 'ziel.Gegner')),
      ['leben = 5', 'tempo# = 2.5', 'name$ = "Bob"', 'ziel.Gegner = ' + eva, 'beute = [2]']);
    assert.deepStrictEqual(await s.list(await s.open(global, 'welt')),
      ['(0, ...) = (2)', '(1, ...) = (2)', '(2, ...) = (2)', '(3, ...) = (2)']);
    assert.deepStrictEqual(await s.list(await s.open(global, 'welt', '(2, ...)')), ['(2, 0) = 0', '(2, 1) = 21', '(2, 2) = 0']);
    assert.deepStrictEqual(await s.list(await s.open(global, 'feinde.Gegner')), ['(0) = Null', '(1) = ' + eva]);
    // Blaettern, und ohne Blaettern eine Obergrenze
    const gross = await s.open(global, 'gross');
    assert.deepStrictEqual(await s.list(gross, { filter: 'indexed', start: 19999, count: 2 }), ['(19999) = 0', '(20000) = 9']);
    assert.deepStrictEqual(await s.list(gross, { filter: 'named' }), []);
    assert.strictEqual((await s.children(gross)).length, 10000);
    // Alle Objekte eines Type; das geloeschte fehlt
    const types = await s.scope('Types');
    assert.deepStrictEqual(await s.list(types), ['Gegner = 2 objects', 'Leer = 0 objects']);
    assert.deepStrictEqual(await s.list(await s.open(types, 'Gegner')), ['1 = ' + bob, '2 = ' + eva]);
    assert.deepStrictEqual(await s.list(await s.open(types, 'Gegner'), { start: 1, count: 1 }), ['2 = ' + eva]);
    // Ein Global hinter einem gleichnamigen Local hat hier keinen Namen
    assert.strictEqual((await s.children(global))[0].evaluateName, undefined);
    s.kill();
  },

  async 'values: expressions'(s) {
    await s.start(program('werte'));
    await s.configure({ [werte]: [37] });
    await s.stopped();
    for (const [text, want] of [['n', '3'], ['N%', '3'], [' t$ ', '"par"'], ['punkte', '1'], ['ANZAHL', '3'],
      ['held\\name$', '"Bob"'], ['held.Gegner\\ziel\\ziel\\leben', '5'], ['held\\beute[1]', '7'], ['feld[n-2]', '0.5'],
      ['welt(2, 1)', '21'], ['WELT(n - 1, feinde(1)\\leben + 1)', '21'], ['feinde(1)\\name', '"Eva"'], ['feinde(0)', 'Null'],
      ['welt', '(3, 2)'], ['gross(20000)', '9']]) assert.strictEqual(await s.eval(text), want, text);
    assert.strictEqual(await s.eval('punkte', 1), '42');   // im Hauptprogramm gilt das Global
    assert.strictEqual(await s.eval('s', 1), '"Grüße"');
    for (const [text, want] of [['x', /No variable here: x/], ['held\\mut', /No such field in Gegner: mut/],
      ['feinde(0)\\leben', /Object does not exist/], ['welt(4, 0)', /out of bounds/], ['feld[-1]', /out of bounds/],
      ['welt(1)', /Not enough/], ['namen(0, 0)', /Too many/], ['Zeige(1, "a")', /No variable here/], ['n = 5', /Only variables/],
      ['n\\x', /Not an object/], ['welt(y, 0)', /No variable/], ['feld[t]', /whole number/], ['', /Name expected/],
      ['n(1)', /Not an array/], ['feld[1', /\] expected/], ['gross('.repeat(60) + '1', /Too deeply/]])
      await assert.rejects(s.eval(text), want, text);
    s.kill();
  },

  async 'values: change'(s) {
    await s.start(program('werte'));
    await s.configure({ [werte]: [37] });
    await s.stopped();
    const local = await s.scope('Local'), global = await s.scope('Global'), mainVars = await s.scope('Local', 1);
    assert.strictEqual(await s.set(local, 'n', ' 10 '), '10');
    assert.strictEqual(await s.set(local, 't$', '"a"b"'), '"a"b"');
    assert.strictEqual(await s.set(global, 'punkte', '$ff'), '255');
    assert.strictEqual(await s.set(mainVars, 'x', 'True'), '1');
    assert.strictEqual(await s.set(mainVars, 'y#', '-.5'), '-0.5');
    assert.strictEqual(await s.set(mainVars, 's$', 'Öl'), '"Öl"');
    assert.strictEqual(await s.set(mainVars, 'g.Gegner', 'null'), 'Null');
    const held = await s.open(global, 'held.Gegner');
    assert.strictEqual(await s.set(held, 'name$', 'Uwe'), '"Uwe"');
    assert.strictEqual(await s.set(await s.open(held, 'beute'), '[2]', '%101'), '5');
    assert.strictEqual(await s.set(await s.open(global, 'welt', '(3, ...)'), '(3, 0)', '-7'), '-7');
    assert.strictEqual(await s.set(await s.open(global, 'namen$'), '(1)', '"zwei"'), '"zwei"');
    const eva = await s.open(await s.scope('Types'), 'Gegner', '2');
    assert.strictEqual(await s.set(eva, 'name$', 'Ina'), '"Ina"');
    for (const [ref, name, value, want] of [[local, 'n', '12abc', /whole number/], [local, 'n', '2.5', /whole number/],
      [local, 'n', '99999999999', /whole number/], [mainVars, 'y#', 'viel', /Not a number/], [global, 'held.Gegner', '5', /only be set to Null/],
      [global, 'welt', '1', /one by one/], [local, 'fehlt', '1', /No such variable/], [await s.scope('Constants'), 'ANZAHL', '4', /constant/],
      [await s.open(await s.scope('Types'), 'Gegner'), '1', 'Null', /Only a variable/], [9999, 'n', '1', /No longer valid/]])
      await assert.rejects(s.set(ref, name, value), want, `${name} = ${value}`);
    assert.strictEqual(await s.eval('n'), '10');   // ein abgelehnter Wert aendert nichts
    assert.strictEqual(await s.go('next'), 'step main program werte.bb:28');
    await assert.rejects(s.children(local), /No longer valid/);   // die Nummern galten fuer den letzten Halt
    await s.request('continue', { threadId: 1 });
    await assert.rejects(s.request('evaluate', { expression: 'x' }), /running|closed/);
    assert.strictEqual(await s.exit(), 0);
    assert.strictEqual(s.out, 'a"b10\n1 -0.5 \xd6l\n255 Uwe 5 -7 zwei\ng ist Null\nIna\n');
  },

  // Ohne sichtbares Fenster und ohne Lautsprecher: SDL bringt Treiber dafuer mit
  async 'halt: clock, timer, Delay and sound stand still'() {
    const env = { SDL_VIDEO_DRIVER: 'dummy', SDL_AUDIO_DRIVER: 'dummy' };
    const run = async (how, during) => {
      const t = new Session();
      try {
        await t.start(program('halt'), [how], { env });
        await t.configure();
        await during(t);
        await t.request('continue', { threadId: 1, front: true });
        assert.strictEqual(await t.exit(), 0);
        return t.out;
      } finally { t.kill(); }
    };
    const stop = async (t) => { assert.match(await t.stopped(), /^breakpoint main program halt\.bb/); await sleep(1000); };
    assert.strictEqual(await run('uhr', stop), 'Uhr 1\nTakte 1\n');
    assert.strictEqual(await run('delay', async (t) => {
      await t.event('output');
      await sleep(200);
      assert.strictEqual(await t.go('pause'), 'pause main program halt.bb:15');
      assert.strictEqual(t.out, 'bereit\n');   // schon zu sehen, obwohl das Programm steht
      await sleep(1000);
    }), 'bereit\nDelay 1\n');
    assert.strictEqual(await run('ton', stop), 'laeuft 1\nlaeuft 1\nlaeuft 0\n');
    assert.strictEqual(await run('fenster', stop), 'weiter\n');
  },

  async 'runtime error: stops first, then ends'(s) {
    await s.start(program('fehler'));
    await s.configure();
    assert.strictEqual(await s.stopped(), 'exception Setze fehler.bb:7');
    assert.strictEqual(s.last.text, 'Array index out of bounds');
    assert.deepStrictEqual(await s.stack(), ['Setze fehler.bb:7', 'main program fehler.bb:4']);
    // Ansehen geht noch, aendern nicht mehr
    assert.strictEqual(await s.eval('i'), '4');
    assert.strictEqual(await s.eval('feld'), '(3)');
    await assert.rejects(s.set(await s.scope('Local'), 'i', '1'), /ends with this error/);
    await s.request('next', { threadId: 1 });   // weiter geht es nicht
    assert.strictEqual(await s.exit(), 1);
    assert.strictEqual(s.out, 'vorher\n');
    assert.strictEqual(s.err, 'Runtime Error: Array index out of bounds (fehler.bb, line 7)\n' +
      '  in Setze (fehler.bb, line 7)\n  in main program (fehler.bb, line 4)\n');
  },

  async 'runtime error: stack overflow'(s) {
    const exe = build(path.resolve('tests/debug/stapel.bb'));
    await s.start(exe);
    await s.configure();
    assert.match(await s.stopped(), /^exception Runter stapel\.bb:\d+$/);
    assert.strictEqual(s.last.text, 'Stack overflow!');
    const part = await s.request('stackTrace', { threadId: 1, startFrame: 5, levels: 3 });
    assert.strictEqual(part.stackFrames.length, 3);
    assert.ok(part.totalFrames > 1000);
    await s.request('continue', { threadId: 1, front: true });
    assert.strictEqual(await s.exit(), 1);
  },

  async 'disconnect: the program goes on'(s) {
    for (const how of ['request', 'drop']) {
      const t = new Session();
      try {
        await t.start(program('ablauf'));
        await t.configure({ [main]: [7] });
        await t.stopped();
        if (how === 'request') await t.request('disconnect');
        else t.sock.destroy();
        assert.strictEqual(await t.exit(), 0);
        assert.strictEqual(t.out, 'Summe 12\nfertig\n3\n');
      } finally { t.kill(); }
    }
  },

  async 'without a debugger'(s) {
    // Niemand lauscht: das Programm laeuft einfach; DebugLog geht auf stderr
    const free = net.createServer();
    const port = await new Promise((ok) => free.listen(0, '127.0.0.1', () => ok(free.address().port)));
    await new Promise((ok) => free.close(ok));
    for (const value of [undefined, 'unsinn', `${port}:abc`]) {
      const t = new Session();
      const env = { ...process.env };
      if (value === undefined) delete env.BLTZNXT_DEBUG; else env.BLTZNXT_DEBUG = value;
      t.launch(program('protokoll'), [], { env });
      assert.strictEqual(await t.exit(), 0);
      assert.strictEqual(t.out, 'nach Stop\nUmgebung []\n');
      assert.strictEqual(t.err, 'erste Zeile\nActive objects :1\n');
    }
  },

  async 'odd requests'(s) {
    await s.start(program('ablauf'));
    await assert.rejects(s.request('frobnicate'), /Not supported/);
    await assert.rejects(s.request('continue'), /running/);
    await s.configure({ [main]: [7] });
    await s.stopped();
    assert.deepStrictEqual((await s.request('threads')).threads, [{ id: 1, name: 'main program' }]);
    // Kein DAP: die Verbindung endet, das Programm laeuft weiter
    s.sock.write('GET / HTTP/1.1\r\nHost: x\r\n\r\n');
    assert.strictEqual(await s.exit(), 0);
    assert.strictEqual(s.out, 'Summe 12\nfertig\n3\n');
  },

  async 'umlauts in the path'(s) {
    const dir = path.join(outDir, 'Prüfung');
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, 'Höhle.bb');
    fs.writeFileSync(file, 'Print "a"\nDebugLog "gr' + '\xfc' + 'n"\nPrint "b"\n', 'latin1');
    const exe = build(file, 'umlaut');
    await s.start(exe);
    const set = await s.configure({ [file]: [3] });
    assert.deepStrictEqual(set[file], ['3:1']);
    assert.strictEqual((await s.event('output')).output, 'grün\n');
    assert.strictEqual(await s.stopped(), 'breakpoint main program Höhle.bb:3');
    await s.request('continue', { threadId: 1 });
    assert.strictEqual(await s.exit(), 0);
  },

  async '-monolithic'(s) {
    const exe = build(main, 'ablauf_mono', ['-monolithic']);
    await s.start(exe);
    await s.configure({ [main]: [11] });
    assert.strictEqual(await s.stopped(), 'breakpoint main program ablauf.bb:11');
    await s.request('continue', { threadId: 1 });
    assert.strictEqual(await s.exit(), 0);
  },
};

(async () => {
  let passed = 0, failed = 0;
  for (const [name, run] of Object.entries(cases)) {
    if (process.argv[2] && !name.includes(process.argv[2])) continue;
    const s = new Session();
    try {
      await run(s);
      console.log(`PASS: debug/dap ${name}`);
      ++passed;
    } catch (e) {
      console.log(`FAIL: debug/dap ${name}\n  ${String(e.stack || e).split('\n').slice(0, 14).join('\n  ')}`);
      if (s.err) console.log(`  stderr: ${s.err.slice(0, 400)}`);
      ++failed;
    } finally { s.kill(); }
  }
  console.log(`Result: ${passed} passed, ${failed} failed, 0 skipped`);
  process.exit(failed ? 1 : 0);
})();
