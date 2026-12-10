/* Digitone MK1 audition voice. See engine.ts for the host. */
const A = 0, B1 = 1, B2 = 2, C = 3, LEN = 2048, VOICES = 8, PARTIALS = 28;
const RAW = [
  { fb: A, mods: [[A, C], [B1, C], [B2, B1]], x: [[C, 0]], y: [[B1, 0]] },
  { fb: B2, mods: [[A, C], [B2, B1]], x: [[C, 0]], y: [[B1, 0]] },
  { fb: A, mods: [[A, C], [A, B1], [A, B2]], x: [[C, 0]], y: [[B1, 1], [B2, 1]] },
  { fb: B2, mods: [[B2, B1], [B1, A], [A, C]], x: [[C, 0]], y: [[A, 1]] },
  { fb: B2, mods: [[B2, B1], [B1, C]], x: [[C, 0]], y: [[A, 1]] },
  { fb: A, mods: [[A, C], [B2, C], [A, B1], [B2, B1]], x: [[C, 0]], y: [[B1, 0]] },
  { fb: A, mods: [[A, C], [B2, B1]], x: [[C, 0], [A, 1]], y: [[B1, 1], [B2, 1]] },
  { fb: A, mods: [], x: [[C, 0], [A, 1]], y: [[B1, 0], [B2, 1]] },
];
function compile(algo) {
  const incoming = [[], [], [], []];
  const indeg = [0, 0, 0, 0];
  const deps = [[], [], [], []];
  for (const pair of algo.mods) {
    incoming[pair[1]].push(pair[0]);
    indeg[pair[1]]++;
    deps[pair[0]].push(pair[1]);
  }
  const q = [];
  for (let i = 0; i < 4; i++) if (!indeg[i]) q.push(i);
  const order = [];
  while (q.length) {
    const i = q.shift();
    order.push(i);
    for (const d of deps[i]) if (--indeg[d] === 0) q.push(d);
  }
  for (let i = 0; i < 4; i++) if (order.indexOf(i) < 0) order.push(i);
  return { fb: algo.fb, x: algo.x, y: algo.y, incoming, order };
}
const ALGOS = RAW.map(compile);
const LFO_RANGE = { 0: 3.5, 1: 12, 2: 12, 3: 12, 4: 26, 5: 64, 6: 60, 7: 64, 11: 1, 15: 1, 18: 24, 19: 24, 20: 12, 21: 1, 26: 24, 27: 24, 28: 24, 29: 24, 30: 64, 31: 48, 32: 1, 37: 64, 38: 64, 43: 0.6, 44: 1, 45: 1, 46: 1, 47: 1, 48: 1 };
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
function ccTime(cc, min) {
  const n = clamp(cc | 0, 0, 127);
  if (n <= 0) return min;
  return Math.max(min, (n / 127) ** 3 * 8);
}
const unitHz = (u) => 20 * 1000 ** ((clamp(u, 0, 127) / 127) ** 0.55);
function read(table, phase) {
  let p = phase % 1;
  if (p < 0) p += 1;
  const x = p * LEN;
  const i = x | 0;
  const f = x - i;
  return table[i] + (table[i + 1] - table[i]) * f;
}
function partialAt(t, n) {
  if (n === 1) return 1;
  const bell = n === 4 ? 0.42 : n === 7 ? 0.26 : n === 10 ? 0.14 : n === 13 ? 0.07 : 0;
  const stages = [0, bell, n % 2 ? 1 / Math.pow(n, 1.75) : 0, n % 2 ? 1 / n : 0, (n % 2 ? 1 : 0.38) / n, 1 / Math.pow(n, 1.4), 1 / n];
  const x = clamp(t, 0, 1) * (stages.length - 1);
  const i = Math.min(stages.length - 2, Math.floor(x));
  return stages[i] * (1 - (x - i)) + stages[i + 1] * (x - i);
}
function buildTable(table, t) {
  const amp = new Float32Array(PARTIALS + 1);
  for (let n = 1; n <= PARTIALS; n++) amp[n] = partialAt(t, n);
  for (let i = 0; i <= LEN; i++) {
    const p = i / LEN;
    let s = 0;
    for (let n = 1; n <= PARTIALS; n++) if (amp[n]) s += amp[n] * Math.sin(2 * Math.PI * n * p);
    table[i] = s;
  }
  let peak = 0.0001;
  for (let i = 0; i < LEN; i++) peak = Math.max(peak, Math.abs(table[i]));
  const g = 0.98 / peak;
  for (let i = 0; i <= LEN; i++) table[i] *= g;
}
function detuneRatio(cc) {
  const d = clamp(cc, 0, 127);
  const cents = d <= 64 ? (d / 64) * 14 : 14 + ((d - 64) / 63) ** 2 * 700;
  return 2 ** (cents / 1200);
}
const makeBiquad = () => ({ b0: 1, b1: 0, b2: 0, a1: 0, a2: 0, z1: 0, z2: 0 });
function setBiquad(s, type, freq, q, sr) {
  const w0 = (2 * Math.PI * clamp(freq, 15, sr * 0.45)) / sr;
  const cos = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * clamp(q, 0.2, 14));
  const b0 = type === "hp" ? (1 + cos) / 2 : (1 - cos) / 2;
  const b1 = type === "hp" ? -(1 + cos) : 1 - cos;
  const b2 = b0;
  const a0 = 1 + alpha;
  s.b0 = b0 / a0; s.b1 = b1 / a0; s.b2 = b2 / a0; s.a1 = (-2 * cos) / a0; s.a2 = (1 - alpha) / a0;
}
function runHp1(st, x, hz, sr) {
  const a = Math.exp((-2 * Math.PI * clamp(hz, 8, sr * 0.45)) / sr);
  st.y = a * (st.y + x - st.x);
  st.x = x;
  return st.y;
}
function runLp1(st, x, hz, sr) {
  const a = Math.exp((-2 * Math.PI * clamp(hz, 8, sr * 0.45)) / sr);
  st.y += (1 - a) * (x - st.y);
  return st.y;
}
function runBiquad(s, x) {
  const y = s.b0 * x + s.z1;
  s.z1 = s.b1 * x - s.a1 * y + s.z2;
  s.z2 = s.b2 * x - s.a2 * y;
  if (!Number.isFinite(y) || Math.abs(y) > 8) { s.z1 = s.z2 = 0; return 0; }
  return y;
}
function envStart(e, delayCc, attackCc, decayCc, end, gated) {
  e.adsr = false;
  e.delay = ccTime(delayCc, 0); e.attack = ccTime(attackCc, 0.0007); e.decay = ccTime(decayCc, 0.001);
  e.end = end; e.sus = end; e.gated = gated; e.held = true; e.v = 0; e.t = 0; e.from = 0;
  e.stage = e.delay > 0.0004 ? "delay" : "attack";
}
function envStartAdsr(e, delayCc, attackCc, decayCc, sus, relCc, inf) {
  e.adsr = true;
  e.delay = ccTime(delayCc, 0); e.attack = ccTime(attackCc, 0.0007); e.decay = ccTime(decayCc, 0.001);
  e.sus = sus; e.end = sus; e.rel = inf ? 40 : ccTime(relCc, 0.004); e.inf = inf;
  e.gated = true; e.held = true; e.v = 0; e.t = 0; e.from = 0;
  e.stage = e.delay > 0.0004 ? "delay" : "attack";
}
function envNoteOff(e) {
  e.held = false;
  if (e.adsr) {
    if (!e.inf) { e.stage = "decay"; e.t = 0; e.from = e.v; e.end = 0; e.decay = e.rel; }
    return;
  }
  if (e.gated && e.stage !== "done") { e.stage = "decay"; e.t = 0; e.from = e.v; }
}
function envTick(e, dt) {
  if (e.stage === "delay") { e.t += dt; if (e.t >= e.delay) { e.stage = "attack"; e.t = 0; } return 0; }
  if (e.stage === "attack") {
    e.t += dt; const p = clamp(e.t / Math.max(0.0004, e.attack), 0, 1); e.v = p;
    if (p >= 1) {
      e.v = 1; e.t = 0; e.from = 1;
      if (e.adsr) { e.stage = "decay"; e.end = e.sus; }
      else e.stage = e.gated && e.held ? "hold" : "decay";
    }
    return e.v;
  }
  if (e.stage === "hold") return e.adsr ? e.sus : 1;
  if (e.stage === "decay") {
    e.t += dt; const p = clamp(e.t / Math.max(0.0004, e.decay), 0, 1); const from = e.from == null ? 1 : e.from;
    e.v = e.end + (from - e.end) * Math.exp(-4 * p);
    if (p >= 1) {
      e.v = e.end;
      e.stage = e.adsr && e.held ? "hold" : "done";
    }
    return e.v;
  }
  return e.v;
}
function lfoSample(lfo, dt, anyHeld) {
  const mode = lfo.mode | 0;
  if (mode === 2 && !anyHeld) return lfo.held;
  if ((mode === 3 || mode === 4) && !lfo.run) return lfo.held;
  const step = lfo.hz * dt;
  lfo.phase += step; lfo.travel += Math.abs(step);
  if (lfo.phase >= 1 || lfo.phase < 0) { lfo.phase -= Math.floor(lfo.phase); lfo.rnd = Math.random() * 2 - 1; }
  const limit = mode === 4 ? 0.5 : 1;
  if ((mode === 3 || mode === 4) && lfo.travel >= limit) { lfo.run = false; }
  const p = ((lfo.phase % 1) + 1) % 1;
  const shape = lfo.shape | 0;
  let w = 0;
  if (shape === 1) w = Math.sin(2 * Math.PI * p);
  else if (shape === 0) w = (p < 0.5 ? p * 4 : 4 - p * 4) - 1;
  else if (shape === 2) w = p < 0.5 ? 1 : -1;
  else if (shape === 3) w = 1 - p * 2;
  else if (shape === 4) w = ((Math.exp(p * 4) - 1) / (Math.exp(4) - 1)) * 2 - 1;
  else if (shape === 5) w = p * 2 - 1;
  else w = lfo.rnd;
  if (lfo.fade < -0.01) lfo.fadeV = Math.min(1, lfo.fadeV + dt / lfo.fadeT);
  else if (lfo.fade > 0.01) lfo.fadeV = Math.max(0, lfo.fadeV - dt / lfo.fadeT);
  else lfo.fadeV = 1;
  lfo.held = w * lfo.fadeV * lfo.depth;
  return lfo.held;
}
class DigitoneVoice extends AudioWorkletProcessor {
  constructor() {
    super();
    this.sr = sampleRate; this.p = null; this.enabled = true; this.q = []; this.clock = 0; this.lastMidi = 60;
    this.peak = 0; this.peakTimer = 0; this.harmKey = 99; this.useTw = false; this.useCw = false;
    this.sine = new Float32Array(LEN + 1); this.tw = new Float32Array(LEN + 1); this.cw = new Float32Array(LEN + 1);
    buildTable(this.sine, 0); this.tw.set(this.sine); this.cw.set(this.sine);
    this.lfos = [this.blankLfo(), this.blankLfo()];
    this.voices = Array.from({ length: VOICES }, () => this.blankVoice());
    this.dL = new Float32Array(Math.ceil(this.sr * 2)); this.dR = new Float32Array(this.dL.length); this.dw = 0;
    this.ch = new Float32Array(Math.ceil(this.sr * 0.06)); this.cwri = 0; this.chPhase = 0; this.chHp = { x: 0, y: 0 };
    this.pre = new Float32Array(Math.ceil(this.sr * 0.12)); this.preI = 0;
    this.combs = [1116, 1356, 1422, 1617].map((n) => this.comb(n));
    this.aps = [225, 341].map((n) => this.comb(n));
    this.revHp = { x: 0, y: 0 }; this.revLp = 0; this._tone = { x: 0, y: 0, lp: 0 };
    this.port.onmessage = (e) => this.onMsg(e.data);
  }
  comb(len) { return { buf: new Float32Array(Math.max(8, Math.round(len * (this.sr / 44100)))), i: 0, damp: 0 }; }
  blankLfo() { return { hz: 0, shape: 1, mode: 1, depth: 0, dest: 0, start: 0, fade: 0, phase: 0, held: 0, fadeV: 1, fadeT: 1, run: true, travel: 0, rnd: 0, _hz: null }; }
  blankVoice() {
    const e = () => ({ v: 0, stage: "done", t: 0, end: 0, gated: false, held: false, attack: 0.01, decay: 0.1, delay: 0, from: 1, sus: 0.5, rel: 0.2, inf: false });
    return { on: false, midi: 60, vel: 1, age: 0, semi: 0, semi0: 0, port: 0, held: false, phase: [0, 0, 0, 0], last: [0, 0, 0, 0], ea: e(), eb: e(), ef: e(), amp: e(), hp: { x: 0, y: 0 }, lp: { x: 0, y: 0 }, f1: makeBiquad(), f2: makeBiquad() };
  }
  onMsg(msg) {
    if (!msg) return;
    if (msg.type === "patch") this.p = msg.patch;
    else if (msg.type === "enable") this.enabled = !!msg.on;
    else if (msg.type === "bpm" && this.p) this.p.bpm = msg.bpm;
    else if (msg.type === "allOff") this.q.push({ when: msg.when || 0, offAll: true });
    else if (msg.type === "off") this.q.push({ when: msg.when || 0, midi: msg.midi | 0, vel: 0 });
    else if (msg.type === "note") this.q.push({ when: msg.when || 0, midi: msg.midi | 0, vel: msg.vel | 0 });
    this.q.sort((a, b) => a.when - b.when);
  }
  mod(dest) {
    const range = LFO_RANGE[dest];
    if (!range) return 0;
    let n = 0;
    for (const lfo of this.lfos) if ((lfo.dest | 0) === dest) n += lfo.held * range;
    return n;
  }
  startNote(midi, vel) {
    const p = this.p;
    if (!p) return;
    let voice = this.voices.find((v) => !v.on) || this.voices.reduce((a, b) => (a.age < b.age ? a : b));
    const born = !voice.on;
    voice.on = true; voice.midi = midi; voice.vel = clamp(vel / 127, 0, 1); voice.age = this.clock; voice.held = true;
    const glide = p.portOn > 0 && p.portTime > 0 ? ccTime(p.portTime, 0.008) : 0;
    voice.semi0 = glide ? this.lastMidi - midi : 0;
    voice.semi = voice.semi0;
    voice.port = glide;
    this.lastMidi = midi;
    if (p.phaseRst > 0) { voice.phase = [0, 0, 0, 0]; voice.last = [0, 0, 0, 0]; }
    if (born || p.aRst > 0 || voice.ea.stage === "done") envStart(voice.ea, p.aDel, p.aAtk, p.aDec, p.aEnd, p.aTrig <= 0);
    else voice.ea.held = true;
    if (born || p.bRst > 0 || voice.eb.stage === "done") envStart(voice.eb, p.bDel, p.bAtk, p.bDec, p.bEnd, p.bTrig <= 0);
    else voice.eb.held = true;
    if (p.fltTrig > 0 || voice.ef.stage === "done") envStartAdsr(voice.ef, p.fltEnvDly, p.fltAtk, p.fltDec, p.fltSus, p.fltRel, p.fltRel >= 127);
    voice.ef.held = true;
    if (born || p.ampRst > 0 || voice.amp.stage === "done") envStartAdsr(voice.amp, 0, p.ampAtk, p.ampDec, p.ampSus, p.ampRel, p.ampRel >= 127);
    voice.amp.held = true;
    if (p.lfoTrig > 0 && p.lfo) {
      for (let k = 0; k < 2; k++) {
        const src = p.lfo[k];
        const lfo = this.lfos[k];
        if (!src || (src.mode | 0) === 0) continue;
        lfo.phase = src.phase || 0; lfo.travel = 0; lfo.run = true; lfo.fade = src.fade || 0;
        lfo.fadeT = 0.05 * 30 ** Math.abs(lfo.fade);
        lfo.fadeV = Math.abs(lfo.fade) <= 0.01 ? 1 : lfo.fade > 0 ? 1 : 0;
      }
    }
  }
  release(midi) {
    for (const v of this.voices) {
      if (!v.on || v.midi !== midi || !v.held) continue;
      v.held = false; envNoteOff(v.ea); envNoteOff(v.eb); envNoteOff(v.ef); envNoteOff(v.amp);
    }
  }
  renderVoice(v, p, dt) {
    if (v.port > 0 && v.semi !== 0) {
      const next = v.semi - (dt / v.port) * v.semi0;
      v.semi = v.semi0 >= 0 ? Math.max(0, next) : Math.min(0, next);
    }
    const base = 440 * 2 ** ((v.midi + v.semi + this.mod(18) - 69) / 12);
    const det = detuneRatio(p.detune + this.mod(5));
    const extra = [p.off[0] + this.mod(27), p.off[1] + this.mod(28), p.off[2] + this.mod(29), p.off[3] + this.mod(26)];
    const ab = this.mod(19), all = this.mod(20);
    const ratioSemi = [this.mod(2), this.mod(3), this.mod(3), this.mod(1)];
    const inc = [0, 0, 0, 0];
    for (let i = 0; i < 4; i++) {
      let semi = extra[i] + all + ratioSemi[i];
      if (i === A || i === B2) semi += ab;
      const d = i === A ? det : i === B2 ? 1 / det : 1;
      inc[i] = (base * p.ratios[i] * d * 2 ** (semi / 12)) / this.sr;
    }
    const push = this.mod(21);
    const aLev = clamp(p.aLev + this.mod(11) + push, 0, 1.4);
    const bPush = this.mod(15) + push;
    const lev = [aLev, clamp(p.b1 + bPush, 0, 1.4), clamp(p.b2 + bPush, 0, 1.4), 1];
    const env = [v.ea.v, v.eb.v, v.eb.v, 1];
    const algo = ALGOS[clamp((p.algo | 0) + Math.round(this.mod(0)), 0, 7)];
    const fbCycles = clamp(p.feedback + this.mod(6), 0, 160) / 70;
    const modS = [0, 0, 0, 0];
    const raw = [0, 0, 0, 0];
    const tables = [this.useTw ? this.tw : this.sine, this.useTw ? this.tw : this.sine, this.sine, this.useCw ? this.cw : this.sine];
    for (const op of algo.order) {
      let pm = op === algo.fb ? fbCycles * v.last[op] : 0;
      for (const src of algo.incoming[op]) pm += modS[src] * 1.35;
      const s = read(tables[op], v.phase[op] + pm);
      raw[op] = s;
      v.last[op] = s;
      modS[op] = s * env[op] * lev[op];
      v.phase[op] += inc[op];
      if (v.phase[op] >= 1) v.phase[op] -= Math.floor(v.phase[op]);
    }
    const hear = (pair) => raw[pair[0]] * lev[pair[0]] * (pair[1] ? env[pair[0]] : 1);
    let x = 0, y = 0;
    for (const pair of algo.x) x += hear(pair);
    for (const pair of algo.y) y += hear(pair);
    const mix = clamp(p.mix + this.mod(7), 0, 127);
    const ang = ((mix - 64) / 64 + 1) * Math.PI * 0.25;
    let sig = x * Math.cos(ang) + y * Math.sin(ang);
    const drive = clamp(p.drive + this.mod(43), 0, 1.4);
    const g = 1 + drive * drive * 16;
    sig = (Math.tanh(sig * g) / Math.tanh(g)) * (0.85 + drive * 0.35);
    const baseU = clamp(p.fltBase + this.mod(37), 0, 127);
    const widthU = clamp(p.fltWidth + this.mod(38), 0, 127);
    if (!(baseU <= 1 && widthU >= 126)) {
      const hpHz = baseU <= 1 ? 12 : unitHz(baseU);
      const lpHz = unitHz(Math.min(127, baseU + (widthU / 127) * (127 - baseU)));
      sig = runLp1(v.lp, runHp1(v.hp, sig, hpHz, this.sr), lpHz, this.sr);
    }
    const depth = p.fltEnv + this.mod(32);
    const cut = unitHz(clamp(p.fltFreq + this.mod(30) + depth * envTick(v.ef, dt) * 64, 0, 127));
    const q = 0.55 + (clamp(p.fltReso + this.mod(31), 0, 127) / 127) ** 1.35 * (p.fltType === 3 ? 5.5 : 9);
    if (p.fltType === 2) { setBiquad(v.f1, "hp", cut, q, this.sr); sig = runBiquad(v.f1, sig); }
    else if (p.fltType === 1 || p.fltType === 3) {
      setBiquad(v.f1, "lp", cut, q, this.sr); sig = runBiquad(v.f1, sig);
      if (p.fltType === 3) { setBiquad(v.f2, "lp", cut, q, this.sr); sig = runBiquad(v.f2, sig); }
    }
    const amp = envTick(v.amp, dt);
    sig *= amp * v.vel * p.vol * p.track;
    if (p.mute) sig = 0;
    if (v.amp.stage === "done" && !v.held && amp < 0.0004) v.on = false;
    const pan = clamp(p.pan + this.mod(44), -1, 1);
    const vol = clamp(1 + this.mod(45), 0, 1.8);
    return { s: sig, l: Math.cos((pan + 1) * Math.PI * 0.25) * vol, r: Math.sin((pan + 1) * Math.PI * 0.25) * vol };
  }
  onePoleHp(st, x, hz) {
    const a = Math.exp((-2 * Math.PI * clamp(hz, 15, 8000)) / this.sr);
    st.y = a * (st.y + x - st.x); st.x = x; return st.y;
  }
  tap(buf, write, delay) {
    const len = buf.length; let p = write - delay; while (p < 0) p += len;
    const i = p | 0; const f = p - i; const a = buf[i % len]; const b = buf[(i + 1) % len];
    return a + (b - a) * f;
  }
  chorus(x, fx) {
    const hp = this.onePoleHp(this.chHp, x, unitHz(fx.chrHpf));
    this.ch[this.cwri] = hp;
    this.chPhase += (0.06 * 70 ** (clamp(fx.chrSpeed, 0, 127) / 127)) / this.sr;
    if (this.chPhase >= 1) this.chPhase -= 1;
    const depth = (fx.chrDepth / 127) * 0.0045 * this.sr, base = 0.011 * this.sr, width = fx.chrWidth / 127;
    const l = this.tap(this.ch, this.cwri, base + Math.sin(this.chPhase * 2 * Math.PI) * depth);
    const r = this.tap(this.ch, this.cwri, base + Math.sin(this.chPhase * 2 * Math.PI + width * Math.PI) * depth);
    this.cwri = (this.cwri + 1) % this.ch.length;
    return { l, r };
  }
  delay(inL, inR, fx) {
    const time = 0.01 * 100 ** (clamp(fx.dlyTime, 0, 127) / 127);
    const fb = clamp(fx.dlyFb / 127, 0, 0.92);
    const ping = clamp((fx.dlyPing - 64) / 64, -1, 1);
    const samples = time * this.sr;
    const wetL = this.tap(this.dL, this.dw, samples);
    const wetR = this.tap(this.dR, this.dw, samples * (1 + (fx.dlyWidth / 127 - 0.5) * 0.04));
    const fbL = this.tone(wetL * (1 - Math.abs(ping)) + wetR * ping, unitHz(fx.dlyHpf), unitHz(fx.dlyLpf));
    const fbR = this.tone(wetR * (1 - Math.abs(ping)) - wetL * ping, unitHz(fx.dlyHpf), unitHz(fx.dlyLpf));
    this.dL[this.dw] = inL + fbL * fb; this.dR[this.dw] = inR + fbR * fb;
    this.dw = (this.dw + 1) % this.dL.length;
    return { l: wetL, r: wetR };
  }
  tone(x, hpHz, lpHz) {
    const hp = this.onePoleHp(this._tone, x, hpHz);
    const a = Math.exp((-2 * Math.PI * clamp(lpHz, 80, 18000)) / this.sr);
    this._tone.lp += (1 - a) * (hp - this._tone.lp);
    return this._tone.lp;
  }
  reverb(x, fx) {
    const pre = (clamp(fx.revPre, 0, 127) / 127) * 0.08 * this.sr;
    this.pre[this.preI] = x;
    const delayed = this.tap(this.pre, this.preI, pre);
    this.preI = (this.preI + 1) % this.pre.length;
    const hp = this.onePoleHp(this.revHp, delayed, unitHz(fx.revHpf));
    const lpA = Math.exp((-2 * Math.PI * unitHz(fx.revLpf)) / this.sr);
    this.revLp += (1 - lpA) * (hp - this.revLp);
    const dec = fx.revDec >= 126 ? 14 : 0.18 * 12 ** (clamp(fx.revDec, 0, 127) / 127);
    const damp = 0.15 + (1 - clamp(fx.revGain, 0, 127) / 127) * 0.75;
    let acc = 0;
    for (const c of this.combs) {
      const d = c.buf[c.i];
      c.damp += damp * (d - c.damp);
      c.buf[c.i] = this.revLp + c.damp * 0.001 ** (c.buf.length / this.sr / dec);
      c.i = (c.i + 1) % c.buf.length;
      acc += d;
    }
    acc *= 0.25;
    for (const a of this.aps) {
      const d = a.buf[a.i];
      a.buf[a.i] = acc + d * 0.5;
      a.i = (a.i + 1) % a.buf.length;
      acc = -acc + d;
    }
    return acc * 0.85;
  }
  process(inputs, outputs) {
    try {
      return this.renderBlock(inputs, outputs);
    } catch (err) {
      this.port.postMessage({ type: "peak", peak: -1, err: String(err && err.stack ? err.stack : err) });
      return true;
    }
  }
  renderBlock(_inputs, outputs) {
    const left = outputs[0][0];
    const right = outputs[0][1] || left;
    const n = left.length, dt = 1 / this.sr, t0 = currentTime;
    for (let i = 0; i < n; i++) {
      const t = t0 + i * dt;
      while (this.q.length && this.q[0].when <= t + dt * 0.5) {
        const ev = this.q.shift();
        if (ev.offAll) {
          for (const v of this.voices) if (v.on) this.release(v.midi);
        } else if (ev.vel > 0) this.startNote(ev.midi, ev.vel);
        else this.release(ev.midi);
      }
      this.clock++;
      const p = this.p;
      if (!p || !this.enabled) { left[i] = right[i] = 0; continue; }
      if (p.lfo) {
        const any = this.voices.some((v) => v.held);
        for (let k = 0; k < 2; k++) {
          const src = p.lfo[k]; if (!src) continue;
          const lfo = this.lfos[k];
          lfo.hz = src.hz || 0; lfo.shape = src.shape | 0; lfo.mode = src.mode | 0; lfo.depth = src.depth || 0; lfo.dest = src.dest | 0;
          if (lfo.fade !== (src.fade || 0)) { lfo.fade = src.fade || 0; lfo.fadeT = 0.05 * 30 ** Math.abs(lfo.fade); }
          lfoSample(lfo, dt, any);
        }
      }
      const harm = clamp((p.harm || 0) + this.mod(4), -26, 26);
      if (Math.abs(harm - this.harmKey) > 0.35) {
        this.harmKey = harm;
        if (harm >= 0.4) { buildTable(this.tw, harm / 26); this.useTw = true; this.useCw = false; }
        else if (harm <= -0.4) { buildTable(this.cw, -harm / 26); this.useCw = true; this.useTw = false; }
        else { this.useTw = false; this.useCw = false; }
      }
      let dryL = 0, dryR = 0, sendC = 0, sendD = 0, sendR = 0;
      for (const v of this.voices) {
        if (!v.on) continue;
        envTick(v.ea, dt); envTick(v.eb, dt);
        const o = this.renderVoice(v, p, dt);
        dryL += o.s * o.l; dryR += o.s * o.r;
        const mono = o.s * (o.l + o.r) * 0.707;
        sendC += mono * clamp(p.chorus + this.mod(48), 0, 1.5);
        sendD += mono * clamp(p.delay + this.mod(47), 0, 1.5);
        sendR += mono * clamp(p.reverb + this.mod(46), 0, 1.5);
      }
      const fx = p.fx;
      const c = this.chorus(sendC, fx);
      const d = this.delay(sendD + c.l * fx.chrDel, sendD + c.r * fx.chrDel, fx);
      const rv = this.reverb((sendR + (c.l + c.r) * fx.chrRev + (d.l + d.r) * fx.dlyRev) * 0.5, fx);
      let L = dryL + c.l * fx.chrVol + d.l * fx.dlyVol + rv * fx.revVol;
      let R = dryR + c.r * fx.chrVol + d.r * fx.dlyVol + rv * fx.revVol;
      if (fx.over > 0.001) { const g = 1 + fx.over * 7; L = Math.tanh(L * g); R = Math.tanh(R * g); }
      L = Math.tanh(L * fx.pat); R = Math.tanh(R * fx.pat);
      left[i] = L; right[i] = R;
      this.peak = Math.max(this.peak, Math.abs(L), Math.abs(R));
    }
    this.peakTimer += n;
    if (this.peakTimer > this.sr * 0.4) {
      this.port.postMessage({ type: "peak", peak: this.peak });
      this.peak = 0;
      this.peakTimer = 0;
    }
    return true;
  }
}
registerProcessor("digitone-voice", DigitoneVoice);
