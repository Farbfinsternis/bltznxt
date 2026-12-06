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

  async 'runtime error: stops first, then ends'(s) {
    await s.start(program('fehler'));
    await s.configure();
    assert.strictEqual(await s.stopped(), 'exception Setze fehler.bb:7');
    assert.strictEqual(s.last.text, 'Array index out of bounds');
    assert.deepStrictEqual(await s.stack(), ['Setze fehler.bb:7', 'main program fehler.bb:4']);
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
    await s.request('continue', { threadId: 1 });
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
