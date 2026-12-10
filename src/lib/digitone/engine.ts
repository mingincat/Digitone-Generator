import {
  RATIO_A,
  RATIO_C,
  bMacro,
  feedbackDisplay,
  harmDisplay,
  lfoWholeNotes,
  ratioBParts,
  signed,
  type Patch,
} from "./params";

function lfoHz(speed: number, mult: number, bpm: number) {
  const spd = signed(speed);
  const whole = lfoWholeNotes(speed, mult);
  if (whole == null || spd === 0) return 0;
  const hz = bpm / 60 / (4 * whole);
  return spd < 0 ? -hz : hz;
}

function packLfo(p: Patch, n: 1 | 2, bpm: number) {
  const a = n === 1;
  return {
    hz: lfoHz(a ? p.lfo1Spd : p.lfo2Spd, a ? p.lfo1Mult : p.lfo2Mult, bpm),
    shape: a ? p.lfo1Wave : p.lfo2Wave,
    mode: a ? p.lfo1Mode : p.lfo2Mode,
    depth: signed(a ? p.lfo1Dep : p.lfo2Dep) / 64,
    dest: a ? p.lfo1Dest : p.lfo2Dest,
    phase: (a ? p.lfo1Ph : p.lfo2Ph) / 127,
    fade: signed(a ? p.lfo1Fade : p.lfo2Fade) / 64,
  };
}

/** Ratios, levels and the FX block, in the units the voice processor expects. */
export function packVoice(p: Patch, bpm: number) {
  const parts = ratioBParts(p.ratioB);
  const b = bMacro(p.bLev);
  return {
    algo: p.algo | 0,
    ratios: [RATIO_A[p.ratioA] ?? 1, RATIO_C[parts.b1] ?? 1, RATIO_C[parts.b2] ?? 1, RATIO_C[p.ratioC] ?? 1],
    off: [signed(p.offA), signed(p.offB1), signed(p.offB2), signed(p.offC)],
    harm: harmDisplay(p.harm),
    detune: p.detune,
    feedback: feedbackDisplay(p.feedback),
    mix: p.mix,
    aLev: p.aLev / 127,
    b1: b.b1,
    b2: b.b2,
    aAtk: p.aAtk,
    aDec: p.aDec,
    aEnd: p.aEnd / 127,
    aDel: p.aDel,
    aTrig: p.aTrig,
    aRst: p.aRst,
    bAtk: p.bAtk,
    bDec: p.bDec,
    bEnd: p.bEnd / 127,
    bDel: p.bDel,
    bTrig: p.bTrig,
    bRst: p.bRst,
    phaseRst: p.phaseRst,
    fltAtk: p.fltAtk,
    fltDec: p.fltDec,
    fltSus: p.fltSus / 127,
    fltRel: p.fltRel,
    fltFreq: p.fltFreq,
    fltReso: p.fltReso,
    fltType: p.fltType,
    fltEnv: signed(p.fltEnv) / 64,
    fltEnvDly: p.fltEnvDly,
    fltBase: p.fltBase,
    fltWidth: p.fltWidth,
    fltTrig: p.fltTrig,
    ampAtk: p.ampAtk,
    ampDec: p.ampDec,
    ampSus: p.ampSus / 127,
    ampRel: p.ampRel,
    ampRst: p.ampRst,
    drive: p.drive / 127,
    pan: signed(p.pan) / 64,
    vol: p.vol / 127,
    track: p.trackLevel / 127,
    mute: p.mute > 0 ? 1 : 0,
    chorus: p.chorus > 0 ? p.chorus / 127 : 0,
    delay: p.delay > 0 ? p.delay / 127 : 0,
    reverb: p.reverb > 0 ? p.reverb / 127 : 0,
    portOn: p.portOn,
    portTime: p.portTime,
    lfoTrig: p.lfoTrig,
    lfo: [packLfo(p, 1, bpm), packLfo(p, 2, bpm)],
    fx: {
      chrDepth: p.chrDepth,
      chrSpeed: p.chrSpeed,
      chrHpf: p.chrHpf,
      chrWidth: p.chrWidth,
      chrDel: p.chrDel / 127,
      chrRev: p.chrRev / 127,
      chrVol: p.chrVol / 127,
      dlyTime: p.dlyTime,
      dlyPing: p.dlyPing,
      dlyWidth: p.dlyWidth,
      dlyFb: p.dlyFb,
      dlyHpf: p.dlyHpf,
      dlyLpf: p.dlyLpf,
      dlyRev: p.dlyRev / 127,
      dlyVol: p.dlyVol / 127,
      revPre: p.revPre,
      revDec: p.revDec,
      revGain: p.revGain,
      revHpf: p.revHpf,
      revLpf: p.revLpf,
      revVol: p.revVol / 127,
      over: p.overdrive / 127,
      pat: p.patVol / 127,
    },
  };
}

class AuditionEngine {
  ctx: AudioContext | null = null;
  patch: Patch | null = null;
  level = 0;
  private _bpm = 120;
  private master: GainNode | null = null;
  private node: AudioWorkletNode | null = null;
  private enabled = true;
  private waiting: object[] = [];

  get bpm() {
    return this._bpm;
  }

  set bpm(value: number) {
    if (value === this._bpm) return;
    this._bpm = value;
    if (this.patch) this.post({ type: "patch", patch: packVoice(this.patch, value) });
  }

  setEnabled(on: boolean) {
    this.enabled = on;
    this.post({ type: "enable", on });
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.03);
  }

  async ensure() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") await this.ctx.resume();
      return this.ctx;
    }
    const ctx = new AudioContext();
    this.ctx = ctx;
    await ctx.audioWorklet.addModule("/digitone-voice.js?v=4");
    const node = new AudioWorkletNode(ctx, "digitone-voice", {
      numberOfInputs: 0,
      numberOfOutputs: 1,
      outputChannelCount: [2],
    });
    node.port.onmessage = (event) => {
      const data = event.data as { type?: string; peak?: number };
      if (data?.type === "peak" && typeof data.peak === "number" && data.peak >= 0) this.level = data.peak;
    };
    const master = ctx.createGain();
    master.gain.value = this.enabled ? 1 : 0;
    node.connect(master);
    master.connect(ctx.destination);
    this.node = node;
    this.master = master;
    const queued = this.waiting.splice(0);
    for (const msg of queued) node.port.postMessage(msg);
    if (this.patch) this.post({ type: "patch", patch: packVoice(this.patch, this._bpm) });
    this.post({ type: "enable", on: this.enabled });
    return ctx;
  }

  setPatch(patch: Patch) {
    this.patch = patch;
    this.post({ type: "patch", patch: packVoice(patch, this._bpm) });
  }

  noteOn(midi: number, vel: number, when?: number) {
    if (!this.enabled || !this.patch) return;
    const at = when ?? this.ctx?.currentTime ?? 0;
    if (vel <= 0) this.post({ type: "off", midi, when: at });
    else this.post({ type: "note", midi, vel, when: at });
  }

  noteOff(midiNote: number, when?: number) {
    this.post({ type: "off", midi: midiNote, when: when ?? this.ctx?.currentTime ?? 0 });
  }

  allOff() {
    this.post({ type: "allOff", when: this.ctx?.currentTime ?? 0 });
  }

  private post(msg: object) {
    if (!this.node) {
      this.waiting.push(msg);
      return;
    }
    this.node.port.postMessage(msg);
  }
}

export const engine = new AuditionEngine();
