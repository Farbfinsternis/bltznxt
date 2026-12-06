'use strict';
// Kleiner Client fuer das Debug Adapter Protocol, so wie ihn die IDE benutzt:
// er lauscht auf 127.0.0.1, startet das Programm mit BLTZNXT_DEBUG=<port>:<token>
// und prueft das Token. Nur fuer die Tests, ohne Abhaengigkeiten.

const net = require('net');
const crypto = require('crypto');
const { spawn } = require('child_process');

class Session {
  constructor() {
    this.out = '';
    this.err = '';
    this.events = [];       // noch nicht abgeholte Ereignisse
    this.waiting = [];      // wer auf ein Ereignis wartet
    this.pending = new Map();
    this.seq = 0;
    this.closed = false;
  }

  // Startet das Programm und wartet, bis es sich verbunden und ausgewiesen hat
  async start(exe, args = [], { cwd, env } = {}) {
    const token = crypto.randomBytes(16).toString('hex');
    const server = net.createServer();
    await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
    this.port = server.address().port;
    const arrived = new Promise((ok) => server.once('connection', ok));
    this.launch(exe, args, { cwd, env: { ...process.env, ...env, BLTZNXT_DEBUG: `${this.port}:${token}` } });
    const sock = await limit(arrived, 'the program to connect');
    server.close();
    this.sock = sock;
    this.buf = Buffer.alloc(0);
    await limit(new Promise((ok, bad) => {
      const first = (chunk) => {
        this.buf = Buffer.concat([this.buf, chunk]);
        const end = this.buf.indexOf('\r\n');
        if (end < 0) return;
        const line = this.buf.subarray(0, end).toString();
        this.buf = this.buf.subarray(end + 2);
        sock.off('data', first);
        if (line !== `BLTZNXT-DEBUG 1 ${token}`) return bad(new Error(`unexpected greeting: ${line}`));
        sock.on('data', (c) => { this.buf = Buffer.concat([this.buf, c]); this.parse(); });
        ok();
        this.parse();
      };
      sock.on('data', first);
    }), 'the greeting');
    const over = () => {
      if (this.closed) return;
      this.closed = true;
      for (const { bad } of this.pending.values()) bad(new Error('connection closed'));
      this.pending.clear();
      this.dispatch({ type: 'event', event: '(closed)' });
    };
    sock.on('close', over);
    sock.on('error', over);
    return this;
  }

  launch(exe, args, opts) {
    this.proc = spawn(exe, args, { ...opts, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    this.proc.stdout.on('data', (d) => { this.out += d.toString('latin1').replace(/\r/g, ''); });
    this.proc.stderr.on('data', (d) => { this.err += d.toString('latin1').replace(/\r/g, ''); });
    this.exited = new Promise((ok) => this.proc.on('close', ok));
  }

  parse() {
    for (;;) {
      const head = this.buf.indexOf('\r\n\r\n');
      if (head < 0) return;
      const n = Number(/Content-Length: (\d+)/.exec(this.buf.subarray(0, head).toString())[1]);
      if (this.buf.length < head + 4 + n) return;
      const msg = JSON.parse(this.buf.subarray(head + 4, head + 4 + n).toString('utf8'));
      this.buf = this.buf.subarray(head + 4 + n);
      this.dispatch(msg);
    }
  }

  dispatch(msg) {
    if (msg.type === 'response') {
      const p = this.pending.get(msg.request_seq);
      this.pending.delete(msg.request_seq);
      if (!p) return;
      if (msg.success) p.ok(msg.body || {});
      else p.bad(new Error(msg.message));
      return;
    }
    const i = this.waiting.findIndex((w) => w.name === msg.event);
    if (i >= 0) this.waiting.splice(i, 1)[0].ok(msg.body || {});
    else this.events.push(msg);
  }

  request(command, args = {}) {
    const seq = ++this.seq;
    const body = Buffer.from(JSON.stringify({ seq, type: 'request', command, arguments: args }), 'utf8');
    const answer = new Promise((ok, bad) => this.pending.set(seq, { ok, bad }));
    this.sock.write(Buffer.concat([Buffer.from(`Content-Length: ${body.length}\r\n\r\n`), body]));
    return limit(answer, `an answer to ${command}`);
  }

  event(name) {
    const i = this.events.findIndex((e) => e.event === name);
    if (i >= 0) return Promise.resolve(this.events.splice(i, 1)[0].body || {});
    return limit(new Promise((ok) => this.waiting.push({ name, ok })), `event ${name}`);
  }

  // Alles bis zum Loslaufen; breakpoints: { pfad: [zeilen oder {line, column}] }
  async configure(breakpoints = {}, launch = {}) {
    this.caps = await this.request('initialize', { adapterID: 'bltznxt', linesStartAt1: true, columnsStartAt1: true });
    await this.event('initialized');
    await this.request('launch', launch);
    const set = {};
    for (const [path, list] of Object.entries(breakpoints)) set[path] = await this.breakpoints(path, list);
    await this.request('configurationDone');
    return set;
  }

  async breakpoints(path, list) {
    const answer = await this.request('setBreakpoints', {
      source: { path },
      breakpoints: list.map((b) => (typeof b === 'number' ? { line: b } : b)),
    });
    return answer.breakpoints.map((b) => (b.verified ? `${b.line}:${b.column}` : 'none'));
  }

  // Wartet auf den naechsten Halt: "grund funktion datei:zeile"
  async stopped() {
    this.last = await this.event('stopped');
    const [top] = (await this.request('stackTrace', { threadId: 1, levels: 1 })).stackFrames;
    return `${this.last.reason} ${top.name} ${top.source.name}:${top.line}`;
  }

  async go(command) {
    await this.request(command, { threadId: 1 });
    return this.stopped();
  }

  async stack() {
    const { stackFrames } = await this.request('stackTrace', { threadId: 1 });
    return stackFrames.map((f) => `${f.name} ${f.source.name}:${f.line}`);
  }

  // Werte: "name = wert", wie sie die IDE zeigt
  async scope(name, frame = 0) {
    const { stackFrames } = await this.request('stackTrace', { threadId: 1 });
    const { scopes } = await this.request('scopes', { frameId: stackFrames[frame].id });
    return scopes.find((x) => x.name === name).variablesReference;
  }

  async children(variablesReference, page = {}) {
    return (await this.request('variables', { variablesReference, ...page })).variables;
  }

  async list(ref, page) { return (await this.children(ref, page)).map((v) => `${v.name} = ${v.value}`); }

  // Klappt der Reihe nach auf: open(bereich, 'held.Gegner', 'ziel.Gegner')
  async open(ref, ...names) {
    for (const n of names) ref = (await this.children(ref)).find((v) => v.name === n).variablesReference;
    return ref;
  }

  async eval(expression, frame = 0) {
    const { stackFrames } = await this.request('stackTrace', { threadId: 1 });
    return (await this.request('evaluate', { expression, frameId: stackFrames[frame].id, context: 'hover' })).result;
  }

  async set(variablesReference, name, value) {
    return (await this.request('setVariable', { variablesReference, name, value })).value;
  }

  async exit() { return limit(this.exited, 'the program to end'); }

  kill() {
    if (this.proc && this.proc.exitCode === null) this.proc.kill('SIGKILL');
    if (this.sock) this.sock.destroy();
  }
}

// Kein Test haengt: nach 15 Sekunden ist Schluss
function limit(promise, what) {
  let t;
  return Promise.race([
    promise,
    new Promise((_, bad) => { t = setTimeout(() => bad(new Error(`timeout waiting for ${what}`)), 15000); }),
  ]).finally(() => clearTimeout(t));
}

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));

module.exports = { Session, limit, sleep };
