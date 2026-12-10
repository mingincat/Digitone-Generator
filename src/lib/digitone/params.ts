/** Digitone MK1 parameter model.
 *  Wire format follows the OS 1.3x/1.40 manual appendix B (CC + NRPN).
 *  Algorithm and ratios are step indexes: CC value 0 is the first step,
 *  and the NRPN is that index times 128 (measured 0–1024 for algorithm,
 *  0–4608 for ratio A). Spreading them across 0–127 makes the machine
 *  clamp to the last step or print ERR. Filter and LFO enums still use
 *  a CC that lands in the same bucket for both common quantizers.
 */

export const RATIO_C = [
  0.25, 0.5, 0.75, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16,
] as const;

export const RATIO_A = [
  0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.5, 3.75, 4, 4.25, 4.5,
  4.75, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 11, 12, 13, 14, 15, 16,
] as const;

export const FILTER_TYPES = ["OFF", "LP2", "HP2", "LP4"] as const;
export const LFO_WAVES = ["TRI", "SIN", "SQR", "SAW", "EXP", "RMP", "RND"] as const;
export const LFO_MODES = ["FRE", "TRG", "HLD", "ONE", "HLF"] as const;
export const LFO_MULTS = [1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024, 2048] as const;

export const LFO_DESTS = [
  "SYN Algo",
  "SYN Ratio C",
  "SYN Ratio A",
  "SYN Ratio B",
  "SYN Harm",
  "SYN Detune",
  "SYN Feedback",
  "SYN Mix",
  "SYN A Attack",
  "SYN A Decay",
  "SYN A End",
  "SYN A Level",
  "SYN B Attack",
  "SYN B Decay",
  "SYN B End",
  "SYN B Level",
  "SYN A Delay",
  "SYN B Delay",
  "SYN Pitch All",
  "SYN Pitch A+B2",
  "SYN Ratio All",
  "SYN AB Level",
  "SYN AB Attack",
  "SYN AB Decay",
  "SYN AB End",
  "SYN AB Delay",
  "SYN C Offset",
  "SYN A Offset",
  "SYN B1 Offset",
  "SYN B2 Offset",
  "FLT Frequency",
  "FLT Resonance",
  "FLT Env Depth",
  "FLT Attack",
  "FLT Decay",
  "FLT Sustain",
  "FLT Release",
  "FLT Base",
  "FLT Width",
  "AMP Attack",
  "AMP Decay",
  "AMP Sustain",
  "AMP Release",
  "AMP Drive",
  "AMP Pan",
  "AMP Volume",
  "AMP Reverb",
  "AMP Delay",
  "AMP Chorus",
] as const;

export type ScaleKind =
  | "raw"
  | "bipolar"
  | "index"
  | "onoff"
  | "ratioC"
  | "ratioA"
  | "ratioB"
  | "harm"
  | "feedback"
  | "send"
  | "release"
  | "speed";

export type ParamId =
  | "mute"
  | "trackLevel"
  | "fltTrig"
  | "lfoTrig"
  | "portTime"
  | "portOn"
  | "algo"
  | "ratioC"
  | "ratioA"
  | "ratioB"
  | "harm"
  | "detune"
  | "feedback"
  | "mix"
  | "offC"
  | "offA"
  | "offB1"
  | "offB2"
  | "aAtk"
  | "aDec"
  | "aEnd"
  | "aLev"
  | "bAtk"
  | "bDec"
  | "bEnd"
  | "bLev"
  | "aDel"
  | "aTrig"
  | "aRst"
  | "bDel"
  | "bTrig"
  | "bRst"
  | "phaseRst"
  | "fltAtk"
  | "fltDec"
  | "fltSus"
  | "fltRel"
  | "fltFreq"
  | "fltReso"
  | "fltType"
  | "fltEnv"
  | "fltEnvDly"
  | "fltBase"
  | "fltWidth"
  | "ampAtk"
  | "ampDec"
  | "ampSus"
  | "ampRel"
  | "drive"
  | "pan"
  | "vol"
  | "chorus"
  | "delay"
  | "reverb"
  | "ampRst"
  | "lfo1Spd"
  | "lfo1Mult"
  | "lfo1Fade"
  | "lfo1Dest"
  | "lfo1Wave"
  | "lfo1Ph"
  | "lfo1Mode"
  | "lfo1Dep"
  | "lfo2Spd"
  | "lfo2Mult"
  | "lfo2Fade"
  | "lfo2Dest"
  | "lfo2Wave"
  | "lfo2Ph"
  | "lfo2Mode"
  | "lfo2Dep"
  | "chrDepth"
  | "chrSpeed"
  | "chrHpf"
  | "chrWidth"
  | "chrDel"
  | "chrRev"
  | "chrVol"
  | "dlyTime"
  | "dlyPing"
  | "dlyWidth"
  | "dlyFb"
  | "dlyHpf"
  | "dlyLpf"
  | "dlyRev"
  | "dlyVol"
  | "revPre"
  | "revDec"
  | "revFreq"
  | "revGain"
  | "revHpf"
  | "revLpf"
  | "revVol"
  | "inL"
  | "inR"
  | "panL"
  | "panR"
  | "mstCho"
  | "mstDel"
  | "mstRev"
  | "overdrive"
  | "patVol";

export type ParamDef = {
  id: ParamId;
  label: string;
  short: string;
  group: "track" | "trig" | "syn" | "flt" | "amp" | "lfo" | "fx";
  bus: "track" | "fx";
  ccMsb: number | null;
  ccLsb: number | null;
  nrpnMsb: number | null;
  nrpnLsb: number | null;
  /** Skip the CC message. Used where a 7-bit CC number is shared. */
  nrpnOnly?: boolean;
  highres: boolean;
  scale: ScaleKind;
  count?: number;
  min: number;
  max: number;
  init: number;
  hint: string;
};

const P = (p: ParamDef) => p;

export const PARAMS: Record<ParamId, ParamDef> = {
  mute: P({ id: "mute", label: "Mute", short: "MUTE", group: "track", bus: "track", ccMsb: 94, ccLsb: null, nrpnMsb: 1, nrpnLsb: 101, highres: false, scale: "onoff", min: 0, max: 1, init: 0, hint: "1 mutes the track." }),
  trackLevel: P({ id: "trackLevel", label: "Track level", short: "LEV", group: "track", bus: "track", ccMsb: 95, ccLsb: null, nrpnMsb: 1, nrpnLsb: 100, highres: false, scale: "raw", min: 0, max: 127, init: 100, hint: "Track fader, separate from the sound volume." }),
  fltTrig: P({ id: "fltTrig", label: "Filter trig", short: "FLT.T", group: "trig", bus: "track", ccMsb: 13, ccLsb: null, nrpnMsb: 3, nrpnLsb: 5, nrpnOnly: true, highres: false, scale: "onoff", min: 0, max: 1, init: 1, hint: "CC 13 collides with delay send, so this is sent as NRPN 3:5." }),
  lfoTrig: P({ id: "lfoTrig", label: "LFO trig", short: "LFO.T", group: "trig", bus: "track", ccMsb: 14, ccLsb: null, nrpnMsb: 3, nrpnLsb: 6, nrpnOnly: true, highres: false, scale: "onoff", min: 0, max: 1, init: 1, hint: "CC 14 collides with reverb send. NRPN 3:6." }),
  portTime: P({ id: "portTime", label: "Portamento time", short: "PTIM", group: "trig", bus: "track", ccMsb: 15, ccLsb: null, nrpnMsb: 3, nrpnLsb: 7, highres: false, scale: "raw", min: 0, max: 127, init: 0, hint: "Glide time, 1–127 on the machine." }),
  portOn: P({ id: "portOn", label: "Portamento", short: "PORT", group: "trig", bus: "track", ccMsb: 16, ccLsb: null, nrpnMsb: 3, nrpnLsb: 8, nrpnOnly: true, highres: false, scale: "onoff", min: 0, max: 1, init: 0, hint: "CC 16 is also Ratio B’s MSB. Portamento is NRPN 3:8 only." }),
  algo: P({ id: "algo", label: "Algorithm", short: "ALGO", group: "syn", bus: "track", ccMsb: 90, ccLsb: null, nrpnMsb: 1, nrpnLsb: 72, highres: true, scale: "index", count: 8, min: 0, max: 7, init: 1, hint: "Eight operator routings. The machine wants the index itself: CC 0 is algorithm 1, CC 7 is algorithm 8. NRPN 1:72 is that index times 128." }),
  ratioC: P({ id: "ratioC", label: "Ratio C", short: "C", group: "syn", bus: "track", ccMsb: 91, ccLsb: null, nrpnMsb: 1, nrpnLsb: 73, highres: true, scale: "ratioC", count: RATIO_C.length, min: 0, max: RATIO_C.length - 1, init: 3, hint: "Carrier C. The CC is the step number, 0–18, not a 0–127 spread. NRPN 1:73 is the step times 128." }),
  ratioA: P({ id: "ratioA", label: "Ratio A", short: "A", group: "syn", bus: "track", ccMsb: 92, ccLsb: null, nrpnMsb: 1, nrpnLsb: 74, highres: true, scale: "ratioA", count: RATIO_A.length, min: 0, max: RATIO_A.length - 1, init: 3, hint: "Modulator A, 37 steps. CC 0–36 selects the step. NRPN 1:74 runs 0–4608 in jumps of 128." }),
  ratioB: P({ id: "ratioB", label: "Ratio B", short: "B", group: "syn", bus: "track", ccMsb: 16, ccLsb: 48, nrpnMsb: 1, nrpnLsb: 75, nrpnOnly: true, highres: true, scale: "ratioB", min: 0, max: RATIO_C.length * RATIO_C.length - 1, init: 3 * RATIO_C.length + 3, hint: "B1 and B2 share one encoder. Sent as a single count, 0–360: B2’s step times 19 plus B1’s step. CC 16 is the high byte, CC 48 the low byte. Above 360 the Digitone prints ERR." }),
  harm: P({ id: "harm", label: "Harmonics", short: "HARM", group: "syn", bus: "track", ccMsb: 17, ccLsb: 49, nrpnMsb: 1, nrpnLsb: 76, highres: true, scale: "harm", min: 0, max: 127, init: 64, hint: "Bipolar −26 to +26. Negative reshapes operator C. Positive reshapes A and B1." }),
  detune: P({ id: "detune", label: "Detune", short: "DTUN", group: "syn", bus: "track", ccMsb: 18, ccLsb: 50, nrpnMsb: 1, nrpnLsb: 77, highres: true, scale: "raw", min: 0, max: 127, init: 0, hint: "Offsets A and B2. Gentle until about 64, then it pulls hard." }),
  feedback: P({ id: "feedback", label: "Feedback", short: "FDBK", group: "syn", bus: "track", ccMsb: 19, ccLsb: 51, nrpnMsb: 1, nrpnLsb: 78, highres: true, scale: "feedback", min: 0, max: 127, init: 0, hint: "0–120 on the screen. Around 35 the feedback operator turns saw-like. Higher collapses toward noise." }),
  mix: P({ id: "mix", label: "Mix", short: "MIX", group: "syn", bus: "track", ccMsb: 20, ccLsb: 52, nrpnMsb: 1, nrpnLsb: 79, highres: true, scale: "bipolar", min: 0, max: 127, init: 64, hint: "Crossfade of the two carrier outputs. −64 is X, +63 is Y, 0 is both." }),
  offC: P({ id: "offC", label: "C offset", short: "C.OF", group: "syn", bus: "track", ccMsb: null, ccLsb: null, nrpnMsb: 1, nrpnLsb: 95, nrpnOnly: true, highres: false, scale: "bipolar", min: 0, max: 127, init: 64, hint: "Fine ratio offset. NRPN only — the manual gives this no CC." }),
  offA: P({ id: "offA", label: "A offset", short: "A.OF", group: "syn", bus: "track", ccMsb: null, ccLsb: null, nrpnMsb: 1, nrpnLsb: 96, nrpnOnly: true, highres: false, scale: "bipolar", min: 0, max: 127, init: 64, hint: "Fine ratio offset for operator A. NRPN 1:96." }),
  offB1: P({ id: "offB1", label: "B1 offset", short: "B1.OF", group: "syn", bus: "track", ccMsb: null, ccLsb: null, nrpnMsb: 1, nrpnLsb: 97, nrpnOnly: true, highres: false, scale: "bipolar", min: 0, max: 127, init: 64, hint: "Fine ratio offset for B1. NRPN 1:97." }),
  offB2: P({ id: "offB2", label: "B2 offset", short: "B2.OF", group: "syn", bus: "track", ccMsb: null, ccLsb: null, nrpnMsb: 1, nrpnLsb: 98, nrpnOnly: true, highres: false, scale: "bipolar", min: 0, max: 127, init: 64, hint: "Fine ratio offset for B2. NRPN 1:98." }),
  aAtk: P({ id: "aAtk", label: "A attack", short: "ATK A", group: "syn", bus: "track", ccMsb: 75, ccLsb: null, nrpnMsb: 1, nrpnLsb: 80, highres: false, scale: "raw", min: 0, max: 127, init: 0, hint: "Operator A envelope attack." }),
  aDec: P({ id: "aDec", label: "A decay", short: "DEC A", group: "syn", bus: "track", ccMsb: 76, ccLsb: null, nrpnMsb: 1, nrpnLsb: 81, highres: false, scale: "raw", min: 0, max: 127, init: 40, hint: "Operator A decay toward the end level." }),
  aEnd: P({ id: "aEnd", label: "A end", short: "END A", group: "syn", bus: "track", ccMsb: 77, ccLsb: null, nrpnMsb: 1, nrpnLsb: 82, highres: false, scale: "raw", min: 0, max: 127, init: 0, hint: "Level A rests at after the decay. Not a sustain." }),
  aLev: P({ id: "aLev", label: "A level", short: "LEV A", group: "syn", bus: "track", ccMsb: 78, ccLsb: null, nrpnMsb: 1, nrpnLsb: 83, highres: false, scale: "raw", min: 0, max: 127, init: 64, hint: "How hard A modulates. This is the FM index." }),
  bAtk: P({ id: "bAtk", label: "B attack", short: "ATK B", group: "syn", bus: "track", ccMsb: 79, ccLsb: null, nrpnMsb: 1, nrpnLsb: 84, highres: false, scale: "raw", min: 0, max: 127, init: 0, hint: "Shared envelope for B1 and B2." }),
  bDec: P({ id: "bDec", label: "B decay", short: "DEC B", group: "syn", bus: "track", ccMsb: 80, ccLsb: null, nrpnMsb: 1, nrpnLsb: 85, highres: false, scale: "raw", min: 0, max: 127, init: 32, hint: "Decay of the B operator envelope." }),
  bEnd: P({ id: "bEnd", label: "B end", short: "END B", group: "syn", bus: "track", ccMsb: 81, ccLsb: null, nrpnMsb: 1, nrpnLsb: 86, highres: false, scale: "raw", min: 0, max: 127, init: 0, hint: "End level of the B envelope." }),
  bLev: P({ id: "bLev", label: "B level", short: "LEV B", group: "syn", bus: "track", ccMsb: 82, ccLsb: null, nrpnMsb: 1, nrpnLsb: 87, highres: false, scale: "raw", min: 0, max: 127, init: 40, hint: "Macro for B1 and B2. B2 rises first; B1 joins after about 43." }),
  aDel: P({ id: "aDel", label: "A delay", short: "DEL A", group: "syn", bus: "track", ccMsb: 83, ccLsb: null, nrpnMsb: 1, nrpnLsb: 88, highres: false, scale: "raw", min: 0, max: 127, init: 0, hint: "Delay before the A envelope starts." }),
  aTrig: P({ id: "aTrig", label: "A trig", short: "ATRG", group: "syn", bus: "track", ccMsb: 84, ccLsb: null, nrpnMsb: 1, nrpnLsb: 89, highres: false, scale: "onoff", min: 0, max: 1, init: 1, hint: "ON is an ADE envelope. OFF is gated: sustain at the level, decay to end on note-off." }),
  aRst: P({ id: "aRst", label: "A reset", short: "ARST", group: "syn", bus: "track", ccMsb: 85, ccLsb: null, nrpnMsb: 1, nrpnLsb: 90, highres: false, scale: "onoff", min: 0, max: 1, init: 1, hint: "Restart the A envelope on every trig." }),
  bDel: P({ id: "bDel", label: "B delay", short: "DEL B", group: "syn", bus: "track", ccMsb: 86, ccLsb: null, nrpnMsb: 1, nrpnLsb: 91, highres: false, scale: "raw", min: 0, max: 127, init: 0, hint: "Delay before the B envelope starts." }),
  bTrig: P({ id: "bTrig", label: "B trig", short: "BTRG", group: "syn", bus: "track", ccMsb: 87, ccLsb: null, nrpnMsb: 1, nrpnLsb: 92, highres: false, scale: "onoff", min: 0, max: 1, init: 1, hint: "ON trigs the B envelope. OFF gates it." }),
  bRst: P({ id: "bRst", label: "B reset", short: "BRST", group: "syn", bus: "track", ccMsb: 88, ccLsb: null, nrpnMsb: 1, nrpnLsb: 93, highres: false, scale: "onoff", min: 0, max: 1, init: 1, hint: "Restart the B envelope on every trig." }),
  phaseRst: P({ id: "phaseRst", label: "Phase reset", short: "PHRT", group: "syn", bus: "track", ccMsb: 89, ccLsb: null, nrpnMsb: 1, nrpnLsb: 94, highres: false, scale: "onoff", min: 0, max: 1, init: 1, hint: "Restart operator phase on each note. Off lets them free-run." }),
  fltAtk: P({ id: "fltAtk", label: "Filter attack", short: "ATK", group: "flt", bus: "track", ccMsb: 70, ccLsb: null, nrpnMsb: 1, nrpnLsb: 16, highres: false, scale: "raw", min: 0, max: 127, init: 0, hint: "Filter envelope attack." }),
  fltDec: P({ id: "fltDec", label: "Filter decay", short: "DEC", group: "flt", bus: "track", ccMsb: 71, ccLsb: null, nrpnMsb: 1, nrpnLsb: 17, highres: false, scale: "raw", min: 0, max: 127, init: 40, hint: "Filter envelope decay." }),
  fltSus: P({ id: "fltSus", label: "Filter sustain", short: "SUS", group: "flt", bus: "track", ccMsb: 72, ccLsb: null, nrpnMsb: 1, nrpnLsb: 18, highres: false, scale: "raw", min: 0, max: 127, init: 64, hint: "Filter envelope sustain." }),
  fltRel: P({ id: "fltRel", label: "Filter release", short: "REL", group: "flt", bus: "track", ccMsb: 73, ccLsb: null, nrpnMsb: 1, nrpnLsb: 19, highres: false, scale: "release", min: 0, max: 127, init: 32, hint: "0–126, and 127 is INF." }),
  fltFreq: P({ id: "fltFreq", label: "Frequency", short: "FREQ", group: "flt", bus: "track", ccMsb: 23, ccLsb: 55, nrpnMsb: 1, nrpnLsb: 20, highres: true, scale: "raw", min: 0, max: 127, init: 100, hint: "Multimode cutoff. 14-bit via CC 23+55." }),
  fltReso: P({ id: "fltReso", label: "Resonance", short: "RESO", group: "flt", bus: "track", ccMsb: 24, ccLsb: 56, nrpnMsb: 1, nrpnLsb: 21, highres: true, scale: "raw", min: 0, max: 127, init: 16, hint: "Peak at the cutoff. 14-bit via CC 24+56." }),
  fltType: P({ id: "fltType", label: "Filter type", short: "TYPE", group: "flt", bus: "track", ccMsb: 74, ccLsb: null, nrpnMsb: 1, nrpnLsb: 22, highres: false, scale: "index", count: FILTER_TYPES.length, min: 0, max: FILTER_TYPES.length - 1, init: 1, hint: "OFF, 2-pole lowpass, 2-pole highpass, 4-pole lowpass." }),
  fltEnv: P({ id: "fltEnv", label: "Env depth", short: "ENV", group: "flt", bus: "track", ccMsb: 25, ccLsb: 57, nrpnMsb: 1, nrpnLsb: 23, highres: true, scale: "bipolar", min: 0, max: 127, init: 64, hint: "Bipolar −64 to +63. Positive opens the filter with the envelope." }),
  fltEnvDly: P({ id: "fltEnvDly", label: "Env delay", short: "FDLY", group: "flt", bus: "track", ccMsb: 43, ccLsb: null, nrpnMsb: 1, nrpnLsb: 66, highres: false, scale: "raw", min: 0, max: 127, init: 0, hint: "NRPN 1:66. Present on the current MIDI map; early OS ignores it." }),
  fltBase: P({ id: "fltBase", label: "Base", short: "BASE", group: "flt", bus: "track", ccMsb: 26, ccLsb: 58, nrpnMsb: 1, nrpnLsb: 24, highres: true, scale: "raw", min: 0, max: 127, init: 0, hint: "Bottom of the base-width filter. 0 plus width 127 means the filter is open." }),
  fltWidth: P({ id: "fltWidth", label: "Width", short: "WDTH", group: "flt", bus: "track", ccMsb: 27, ccLsb: 59, nrpnMsb: 1, nrpnLsb: 25, highres: true, scale: "raw", min: 0, max: 127, init: 127, hint: "How far above the base the window reaches. 127 with base 0 bypasses it." }),
  ampAtk: P({ id: "ampAtk", label: "Amp attack", short: "ATK", group: "amp", bus: "track", ccMsb: 104, ccLsb: null, nrpnMsb: 1, nrpnLsb: 32, highres: false, scale: "raw", min: 0, max: 127, init: 0, hint: "Amplitude attack." }),
  ampDec: P({ id: "ampDec", label: "Amp decay", short: "DEC", group: "amp", bus: "track", ccMsb: 105, ccLsb: null, nrpnMsb: 1, nrpnLsb: 33, highres: false, scale: "raw", min: 0, max: 127, init: 48, hint: "Amplitude decay." }),
  ampSus: P({ id: "ampSus", label: "Amp sustain", short: "SUS", group: "amp", bus: "track", ccMsb: 106, ccLsb: null, nrpnMsb: 1, nrpnLsb: 34, highres: false, scale: "raw", min: 0, max: 127, init: 96, hint: "Amplitude sustain." }),
  ampRel: P({ id: "ampRel", label: "Amp release", short: "REL", group: "amp", bus: "track", ccMsb: 107, ccLsb: null, nrpnMsb: 1, nrpnLsb: 35, highres: false, scale: "release", min: 0, max: 127, init: 28, hint: "0–126, 127 is INF." }),
  drive: P({ id: "drive", label: "Overdrive", short: "DRV", group: "amp", bus: "track", ccMsb: 9, ccLsb: 41, nrpnMsb: 1, nrpnLsb: 36, highres: true, scale: "raw", min: 0, max: 127, init: 12, hint: "Drive into the filter. CC 9+41." }),
  pan: P({ id: "pan", label: "Pan", short: "PAN", group: "amp", bus: "track", ccMsb: 10, ccLsb: 42, nrpnMsb: 1, nrpnLsb: 37, highres: true, scale: "bipolar", min: 0, max: 127, init: 64, hint: "L64 to R63. Center is 0." }),
  vol: P({ id: "vol", label: "Volume", short: "VOL", group: "amp", bus: "track", ccMsb: 7, ccLsb: 39, nrpnMsb: 1, nrpnLsb: 38, highres: true, scale: "raw", min: 0, max: 127, init: 100, hint: "Sound volume, not the track fader. CC 7+39." }),
  chorus: P({ id: "chorus", label: "Chorus send", short: "CHR", group: "amp", bus: "track", ccMsb: 12, ccLsb: 44, nrpnMsb: 1, nrpnLsb: 41, highres: true, scale: "send", min: 0, max: 127, init: 0, hint: "0 is OFF. NRPN 1:41." }),
  delay: P({ id: "delay", label: "Delay send", short: "DEL", group: "amp", bus: "track", ccMsb: 13, ccLsb: 45, nrpnMsb: 1, nrpnLsb: 40, nrpnOnly: true, highres: true, scale: "send", min: 0, max: 127, init: 0, hint: "NRPN 1:40. CC 13 is shared with filter trig, so the pair is not sent." }),
  reverb: P({ id: "reverb", label: "Reverb send", short: "REV", group: "amp", bus: "track", ccMsb: 14, ccLsb: 46, nrpnMsb: 1, nrpnLsb: 39, nrpnOnly: true, highres: true, scale: "send", min: 0, max: 127, init: 8, hint: "NRPN 1:39. CC 14 is shared with LFO trig." }),
  ampRst: P({ id: "ampRst", label: "Amp reset", short: "AENR", group: "amp", bus: "track", ccMsb: 102, ccLsb: null, nrpnMsb: 1, nrpnLsb: 42, highres: false, scale: "onoff", min: 0, max: 1, init: 1, hint: "ON restarts the amp envelope on each trig." }),
  lfo1Spd: P({ id: "lfo1Spd", label: "LFO1 speed", short: "SPD1", group: "lfo", bus: "track", ccMsb: 28, ccLsb: 60, nrpnMsb: 1, nrpnLsb: 48, highres: true, scale: "speed", min: 0, max: 127, init: 64, hint: "Bipolar −64 to +63. 8, 16 and 32 lock to straight divisions. Negative runs the cycle backward." }),
  lfo1Mult: P({ id: "lfo1Mult", label: "LFO1 multiply", short: "MULT1", group: "lfo", bus: "track", ccMsb: 108, ccLsb: null, nrpnMsb: 1, nrpnLsb: 49, highres: false, scale: "index", count: LFO_MULTS.length, min: 0, max: LFO_MULTS.length - 1, init: 0, hint: "1, 2, 4 … 2K. Multiplies speed. High multiples reach audio rate." }),
  lfo1Fade: P({ id: "lfo1Fade", label: "LFO1 fade", short: "FADE1", group: "lfo", bus: "track", ccMsb: 109, ccLsb: null, nrpnMsb: 1, nrpnLsb: 50, highres: false, scale: "bipolar", min: 0, max: 127, init: 64, hint: "Negative fades in. Positive fades out. 0 is none." }),
  lfo1Dest: P({ id: "lfo1Dest", label: "LFO1 destination", short: "DEST1", group: "lfo", bus: "track", ccMsb: 110, ccLsb: null, nrpnMsb: 1, nrpnLsb: 51, highres: false, scale: "index", count: LFO_DESTS.length, min: 0, max: LFO_DESTS.length - 1, init: 29, hint: "Appendix C order, from algorithm through chorus send." }),
  lfo1Wave: P({ id: "lfo1Wave", label: "LFO1 wave", short: "WAVE1", group: "lfo", bus: "track", ccMsb: 111, ccLsb: null, nrpnMsb: 1, nrpnLsb: 52, highres: false, scale: "index", count: LFO_WAVES.length, min: 0, max: LFO_WAVES.length - 1, init: 1, hint: "Triangle, sine, square, saw, exponential, ramp, random." }),
  lfo1Ph: P({ id: "lfo1Ph", label: "LFO1 phase", short: "SPH1", group: "lfo", bus: "track", ccMsb: 112, ccLsb: null, nrpnMsb: 1, nrpnLsb: 53, highres: false, scale: "raw", min: 0, max: 127, init: 0, hint: "0 starts at the beginning of the cycle. 64 starts in the middle." }),
  lfo1Mode: P({ id: "lfo1Mode", label: "LFO1 mode", short: "MODE1", group: "lfo", bus: "track", ccMsb: 113, ccLsb: null, nrpnMsb: 1, nrpnLsb: 54, highres: false, scale: "index", count: LFO_MODES.length, min: 0, max: LFO_MODES.length - 1, init: 1, hint: "Free, trig, hold, one cycle, half cycle." }),
  lfo1Dep: P({ id: "lfo1Dep", label: "LFO1 depth", short: "DEP1", group: "lfo", bus: "track", ccMsb: 29, ccLsb: 61, nrpnMsb: 1, nrpnLsb: 55, highres: true, scale: "bipolar", min: 0, max: 127, init: 64, hint: "Bipolar depth. 0 is off. Negative flips the wave." }),
  lfo2Spd: P({ id: "lfo2Spd", label: "LFO2 speed", short: "SPD2", group: "lfo", bus: "track", ccMsb: 30, ccLsb: 62, nrpnMsb: 1, nrpnLsb: 57, highres: true, scale: "speed", min: 0, max: 127, init: 64, hint: "Same bipolar speed law as LFO 1." }),
  lfo2Mult: P({ id: "lfo2Mult", label: "LFO2 multiply", short: "MULT2", group: "lfo", bus: "track", ccMsb: 114, ccLsb: null, nrpnMsb: 1, nrpnLsb: 58, highres: false, scale: "index", count: LFO_MULTS.length, min: 0, max: LFO_MULTS.length - 1, init: 0, hint: "Multiplier for LFO 2." }),
  lfo2Fade: P({ id: "lfo2Fade", label: "LFO2 fade", short: "FADE2", group: "lfo", bus: "track", ccMsb: 115, ccLsb: null, nrpnMsb: 1, nrpnLsb: 59, highres: false, scale: "bipolar", min: 0, max: 127, init: 64, hint: "Fade in or out for LFO 2." }),
  lfo2Dest: P({ id: "lfo2Dest", label: "LFO2 destination", short: "DEST2", group: "lfo", bus: "track", ccMsb: 116, ccLsb: null, nrpnMsb: 1, nrpnLsb: 60, highres: false, scale: "index", count: LFO_DESTS.length, min: 0, max: LFO_DESTS.length - 1, init: 4, hint: "Same destination list as LFO 1. Depth 0 keeps it silent." }),
  lfo2Wave: P({ id: "lfo2Wave", label: "LFO2 wave", short: "WAVE2", group: "lfo", bus: "track", ccMsb: 117, ccLsb: null, nrpnMsb: 1, nrpnLsb: 61, highres: false, scale: "index", count: LFO_WAVES.length, min: 0, max: LFO_WAVES.length - 1, init: 0, hint: "Waveform for LFO 2." }),
  lfo2Ph: P({ id: "lfo2Ph", label: "LFO2 phase", short: "SPH2", group: "lfo", bus: "track", ccMsb: 118, ccLsb: null, nrpnMsb: 1, nrpnLsb: 62, highres: false, scale: "raw", min: 0, max: 127, init: 0, hint: "Start phase for LFO 2." }),
  lfo2Mode: P({ id: "lfo2Mode", label: "LFO2 mode", short: "MODE2", group: "lfo", bus: "track", ccMsb: 119, ccLsb: null, nrpnMsb: 1, nrpnLsb: 63, highres: false, scale: "index", count: LFO_MODES.length, min: 0, max: LFO_MODES.length - 1, init: 0, hint: "Trig mode for LFO 2." }),
  lfo2Dep: P({ id: "lfo2Dep", label: "LFO2 depth", short: "DEP2", group: "lfo", bus: "track", ccMsb: 31, ccLsb: 63, nrpnMsb: 1, nrpnLsb: 64, highres: true, scale: "bipolar", min: 0, max: 127, init: 64, hint: "Bipolar depth for LFO 2." }),
  chrDepth: P({ id: "chrDepth", label: "Chorus depth", short: "DPTH", group: "fx", bus: "fx", ccMsb: 3, ccLsb: 35, nrpnMsb: 2, nrpnLsb: 0, highres: true, scale: "raw", min: 0, max: 127, init: 40, hint: "Global chorus. Sent on the FX channel." }),
  chrSpeed: P({ id: "chrSpeed", label: "Chorus speed", short: "SPD", group: "fx", bus: "fx", ccMsb: 9, ccLsb: 41, nrpnMsb: 2, nrpnLsb: 1, highres: true, scale: "raw", min: 0, max: 127, init: 30, hint: "Global chorus rate." }),
  chrHpf: P({ id: "chrHpf", label: "Chorus HPF", short: "HPF", group: "fx", bus: "fx", ccMsb: 70, ccLsb: null, nrpnMsb: 2, nrpnLsb: 2, highres: false, scale: "raw", min: 0, max: 127, init: 20, hint: "Chorus high-pass." }),
  chrWidth: P({ id: "chrWidth", label: "Chorus width", short: "WDTH", group: "fx", bus: "fx", ccMsb: 71, ccLsb: null, nrpnMsb: 2, nrpnLsb: 3, highres: false, scale: "raw", min: 0, max: 127, init: 80, hint: "Chorus stereo width." }),
  chrDel: P({ id: "chrDel", label: "Chorus → delay", short: "DEL", group: "fx", bus: "fx", ccMsb: 12, ccLsb: 44, nrpnMsb: 2, nrpnLsb: 4, highres: true, scale: "raw", min: 0, max: 127, init: 0, hint: "Chorus output into the delay." }),
  chrRev: P({ id: "chrRev", label: "Chorus → reverb", short: "REV", group: "fx", bus: "fx", ccMsb: 13, ccLsb: 45, nrpnMsb: 2, nrpnLsb: 5, highres: true, scale: "raw", min: 0, max: 127, init: 0, hint: "Chorus output into the reverb." }),
  chrVol: P({ id: "chrVol", label: "Chorus volume", short: "VOL", group: "fx", bus: "fx", ccMsb: 14, ccLsb: null, nrpnMsb: 2, nrpnLsb: 6, highres: false, scale: "raw", min: 0, max: 127, init: 100, hint: "Chorus return level." }),
  dlyTime: P({ id: "dlyTime", label: "Delay time", short: "TIME", group: "fx", bus: "fx", ccMsb: 15, ccLsb: 47, nrpnMsb: 2, nrpnLsb: 10, highres: true, scale: "raw", min: 0, max: 127, init: 32, hint: "Global delay time." }),
  dlyPing: P({ id: "dlyPing", label: "Ping-pong", short: "PING", group: "fx", bus: "fx", ccMsb: 16, ccLsb: 48, nrpnMsb: 2, nrpnLsb: 11, highres: true, scale: "bipolar", min: 0, max: 127, init: 64, hint: "Centered. Negative and positive swing the bounce opposite ways." }),
  dlyWidth: P({ id: "dlyWidth", label: "Delay width", short: "WDTH", group: "fx", bus: "fx", ccMsb: 17, ccLsb: 49, nrpnMsb: 2, nrpnLsb: 12, highres: true, scale: "raw", min: 0, max: 127, init: 80, hint: "Delay stereo width." }),
  dlyFb: P({ id: "dlyFb", label: "Delay feedback", short: "FB", group: "fx", bus: "fx", ccMsb: 18, ccLsb: 50, nrpnMsb: 2, nrpnLsb: 13, highres: true, scale: "raw", min: 0, max: 127, init: 48, hint: "Delay repeats." }),
  dlyHpf: P({ id: "dlyHpf", label: "Delay HPF", short: "HPF", group: "fx", bus: "fx", ccMsb: 72, ccLsb: null, nrpnMsb: 2, nrpnLsb: 14, highres: false, scale: "raw", min: 0, max: 127, init: 20, hint: "High-pass inside the delay." }),
  dlyLpf: P({ id: "dlyLpf", label: "Delay LPF", short: "LPF", group: "fx", bus: "fx", ccMsb: 73, ccLsb: null, nrpnMsb: 2, nrpnLsb: 15, highres: false, scale: "raw", min: 0, max: 127, init: 100, hint: "Low-pass inside the delay." }),
  dlyRev: P({ id: "dlyRev", label: "Delay → reverb", short: "REV", group: "fx", bus: "fx", ccMsb: 19, ccLsb: 51, nrpnMsb: 2, nrpnLsb: 16, highres: true, scale: "raw", min: 0, max: 127, init: 16, hint: "Delay send into reverb." }),
  dlyVol: P({ id: "dlyVol", label: "Delay volume", short: "VOL", group: "fx", bus: "fx", ccMsb: 20, ccLsb: null, nrpnMsb: 2, nrpnLsb: 17, highres: false, scale: "raw", min: 0, max: 127, init: 90, hint: "Delay return level." }),
  revPre: P({ id: "revPre", label: "Pre-delay", short: "PRE", group: "fx", bus: "fx", ccMsb: 21, ccLsb: 53, nrpnMsb: 2, nrpnLsb: 20, highres: true, scale: "raw", min: 0, max: 127, init: 16, hint: "Reverb pre-delay." }),
  revDec: P({ id: "revDec", label: "Reverb decay", short: "DEC", group: "fx", bus: "fx", ccMsb: 74, ccLsb: null, nrpnMsb: 2, nrpnLsb: 21, highres: false, scale: "release", min: 0, max: 127, init: 70, hint: "1–127, 127 is INF." }),
  revFreq: P({ id: "revFreq", label: "Shelf freq", short: "FREQ", group: "fx", bus: "fx", ccMsb: 75, ccLsb: null, nrpnMsb: 2, nrpnLsb: 22, highres: false, scale: "raw", min: 0, max: 127, init: 80, hint: "Reverb shelving frequency." }),
  revGain: P({ id: "revGain", label: "Shelf gain", short: "GAIN", group: "fx", bus: "fx", ccMsb: 22, ccLsb: 54, nrpnMsb: 2, nrpnLsb: 23, highres: true, scale: "raw", min: 0, max: 127, init: 70, hint: "High-frequency damping. Lower is darker." }),
  revHpf: P({ id: "revHpf", label: "Reverb HPF", short: "HPF", group: "fx", bus: "fx", ccMsb: 76, ccLsb: null, nrpnMsb: 2, nrpnLsb: 24, highres: false, scale: "raw", min: 0, max: 127, init: 30, hint: "High-pass into the reverb." }),
  revLpf: P({ id: "revLpf", label: "Reverb LPF", short: "LPF", group: "fx", bus: "fx", ccMsb: 77, ccLsb: null, nrpnMsb: 2, nrpnLsb: 25, highres: false, scale: "raw", min: 0, max: 127, init: 100, hint: "Low-pass into the reverb." }),
  revVol: P({ id: "revVol", label: "Reverb volume", short: "VOL", group: "fx", bus: "fx", ccMsb: 23, ccLsb: null, nrpnMsb: 2, nrpnLsb: 26, highres: false, scale: "raw", min: 0, max: 127, init: 90, hint: "Reverb return level." }),
  inL: P({ id: "inL", label: "Input L", short: "IN L", group: "fx", bus: "fx", ccMsb: 24, ccLsb: 56, nrpnMsb: 2, nrpnLsb: 30, highres: true, scale: "raw", min: 0, max: 127, init: 0, hint: "External input left. Global." }),
  inR: P({ id: "inR", label: "Input R", short: "IN R", group: "fx", bus: "fx", ccMsb: 25, ccLsb: 57, nrpnMsb: 2, nrpnLsb: 32, highres: true, scale: "raw", min: 0, max: 127, init: 0, hint: "External input right. Global." }),
  panL: P({ id: "panL", label: "Pan L", short: "LPAN", group: "fx", bus: "fx", ccMsb: 78, ccLsb: null, nrpnMsb: 2, nrpnLsb: 31, highres: false, scale: "bipolar", min: 0, max: 127, init: 0, hint: "Input L pan, L64–R63." }),
  panR: P({ id: "panR", label: "Pan R", short: "RPAN", group: "fx", bus: "fx", ccMsb: 79, ccLsb: null, nrpnMsb: 2, nrpnLsb: 33, highres: false, scale: "bipolar", min: 0, max: 127, init: 127, hint: "Input R pan." }),
  mstCho: P({ id: "mstCho", label: "Input chorus", short: "CHO", group: "fx", bus: "fx", ccMsb: 26, ccLsb: 58, nrpnMsb: 2, nrpnLsb: 34, highres: true, scale: "raw", min: 0, max: 127, init: 0, hint: "Input send to chorus." }),
  mstDel: P({ id: "mstDel", label: "Input delay", short: "DEL", group: "fx", bus: "fx", ccMsb: 27, ccLsb: 59, nrpnMsb: 2, nrpnLsb: 35, highres: true, scale: "raw", min: 0, max: 127, init: 0, hint: "Input send to delay." }),
  mstRev: P({ id: "mstRev", label: "Input reverb", short: "REV", group: "fx", bus: "fx", ccMsb: 28, ccLsb: 60, nrpnMsb: 2, nrpnLsb: 36, highres: true, scale: "raw", min: 0, max: 127, init: 0, hint: "Input send to reverb." }),
  overdrive: P({ id: "overdrive", label: "Master overdrive", short: "OVR", group: "fx", bus: "fx", ccMsb: 29, ccLsb: 61, nrpnMsb: 2, nrpnLsb: 37, highres: true, scale: "raw", min: 0, max: 127, init: 0, hint: "Overdrive at the end of the master chain." }),
  patVol: P({ id: "patVol", label: "Pattern volume", short: "VOL", group: "fx", bus: "fx", ccMsb: 95, ccLsb: null, nrpnMsb: 2, nrpnLsb: 38, highres: false, scale: "raw", min: 0, max: 127, init: 100, hint: "Pattern level on the FX channel. Not the track fader." }),
};

export const PARAM_LIST = Object.values(PARAMS);

export type Patch = Record<ParamId, number>;

export function initPatch(): Patch {
  const patch = {} as Patch;
  for (const def of PARAM_LIST) patch[def.id] = def.init;
  return patch;
}

export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

/** CC that satisfies both Elektron-style quantizers. */
export function enumToCc(index: number, count: number): number {
  if (count <= 1) return 0;
  const i = clamp(index | 0, 0, count - 1);
  const span = count - 1;
  const floorLo = Math.ceil((i * 128) / count);
  const floorHi = Math.min(127, Math.floor(((i + 1) * 128) / count) - 1);
  const linLo = i === 0 ? 0 : Math.ceil(((i - 0.5) * 127) / span);
  const linHi = i === count - 1 ? 127 : Math.floor(((i + 0.5) * 127) / span - 1e-9);
  let lo = Math.max(floorLo, linLo, 0);
  let hi = Math.min(floorHi, linHi, 127);
  if (i === 0) lo = 0;
  if (i === count - 1) hi = 127;
  if (lo > hi) return Math.round((i * 127) / span);
  return Math.round((lo + hi) / 2);
}

export function ratioBParts(index: number): { b1: number; b2: number } {
  const n = RATIO_C.length;
  const i = clamp(Math.round(index), 0, n * n - 1);
  return { b1: Math.floor(i / n), b2: i % n };
}

export function ratioBIndex(b1: number, b2: number): number {
  const n = RATIO_C.length;
  return clamp(b1, 0, n - 1) * n + clamp(b2, 0, n - 1);
}

/** Ratio B wire value. The machine stores the 19×19 clock as 0–360, not a 14-bit ramp.
 *  B1 is the fast slot: value = B2step * 19 + B1step. 361 and above prints ERR.
 *  Checked against NRPN 1:75: 44 is 4.00/0.75, 190 is 0.25/8.00, 360 is 16/16. */
export function ratioB14(index: number): number {
  const { b1, b2 } = ratioBParts(index);
  const n = RATIO_C.length;
  return b2 * n + b1;
}

export function wireOf(def: ParamDef, stored: number): { v7: number; v14: number } {
  if (def.scale === "ratioB") {
    const v14 = ratioB14(stored);
    return { v7: (v14 >> 7) & 127, v14 };
  }
  if (def.scale === "ratioC" || def.scale === "ratioA" || def.id === "algo") {
    const i = clamp(Math.round(stored), def.min, def.max);
    return { v7: i, v14: i << 7 };
  }
  if (def.scale === "index") {
    const v7 = enumToCc(stored, def.count ?? 1);
    return { v7, v14: v7 << 7 };
  }
  if (def.scale === "onoff") {
    const v7 = stored > 0 ? 127 : 0;
    return { v7, v14: v7 << 7 };
  }
  const v7 = clamp(Math.round(stored), 0, 127);
  return { v7, v14: v7 << 7 };
}

export function fmtRatio(n: number): string {
  const t = Math.round(n * 100) / 100;
  return Number.isInteger(t) ? t.toFixed(2) : t.toFixed(2);
}

export function signed(cc: number): number {
  return clamp(Math.round(cc), 0, 127) - 64;
}

export function harmDisplay(cc: number): number {
  return (signed(cc) / 64) * 26;
}

export function feedbackDisplay(cc: number): number {
  return (clamp(cc, 0, 127) / 127) * 120;
}

export function lfoWholeNotes(speedCc: number, multIndex: number): number | null {
  const spd = signed(speedCc);
  if (spd === 0) return null;
  const mult = LFO_MULTS[clamp(multIndex, 0, LFO_MULTS.length - 1)] ?? 1;
  return 128 / (Math.abs(spd) * mult);
}

export function formatDivision(whole: number): string {
  if (!Number.isFinite(whole) || whole <= 0) return "—";
  if (whole >= 1) {
    const r = Math.round(whole * 100) / 100;
    return Number.isInteger(r) ? `${r}` : r.toFixed(2);
  }
  const inv = Math.round(1 / whole);
  return `1/${inv}`;
}

export function formatValue(def: ParamDef, stored: number): string {
  switch (def.scale) {
    case "onoff":
      return stored > 0 ? "ON" : "OFF";
    case "index": {
      if (def.id === "algo") return String(stored + 1);
      if (def.id === "fltType") return FILTER_TYPES[stored] ?? "—";
      if (def.id === "lfo1Wave" || def.id === "lfo2Wave") return LFO_WAVES[stored] ?? "—";
      if (def.id === "lfo1Mode" || def.id === "lfo2Mode") return LFO_MODES[stored] ?? "—";
      if (def.id === "lfo1Mult" || def.id === "lfo2Mult") {
        const m = LFO_MULTS[stored] ?? 1;
        return m >= 1024 ? `${m / 1024}K` : `×${m}`;
      }
      if (def.id === "lfo1Dest" || def.id === "lfo2Dest") return LFO_DESTS[stored] ?? "—";
      return String(stored);
    }
    case "ratioC":
      return fmtRatio(RATIO_C[clamp(stored, 0, RATIO_C.length - 1)] ?? 1);
    case "ratioA":
      return fmtRatio(RATIO_A[clamp(stored, 0, RATIO_A.length - 1)] ?? 1);
    case "ratioB": {
      const { b1, b2 } = ratioBParts(stored);
      return `${fmtRatio(RATIO_C[b1] ?? 1)} / ${fmtRatio(RATIO_C[b2] ?? 1)}`;
    }
    case "bipolar": {
      const s = signed(stored);
      if (def.id === "pan" || def.id === "panL" || def.id === "panR") {
        if (s === 0) return "C";
        return s < 0 ? `L${Math.abs(s)}` : `R${s}`;
      }
      return s > 0 ? `+${s}` : String(s);
    }
    case "harm": {
      const h = harmDisplay(stored);
      const t = Math.round(h * 100) / 100;
      return t > 0 ? `+${t.toFixed(2)}` : t.toFixed(2);
    }
    case "feedback":
      return feedbackDisplay(stored).toFixed(1);
    case "send":
      return stored <= 0 ? "OFF" : String(Math.round(stored));
    case "release":
      return stored >= 127 ? "INF" : String(Math.round(stored));
    case "speed": {
      const s = signed(stored);
      return s > 0 ? `+${s.toFixed(0)}` : s.toFixed(0);
    }
    default:
      return String(Math.round(stored));
  }
}

export function ccLabel(def: ParamDef, stored: number): string {
  const { v7, v14 } = wireOf(def, stored);
  const nrpn =
    def.nrpnMsb != null && def.nrpnLsb != null ? `NRPN ${def.nrpnMsb}:${def.nrpnLsb}` : "NRPN —";
  if (def.nrpnOnly || def.ccMsb == null) {
    return def.highres && def.scale === "ratioB"
      ? `${nrpn} · 14-bit ${v14} (CC 16+48 held — portamento shares 16)`
      : `${nrpn} = ${v7}`;
  }
  if (def.ccLsb != null) {
    const msb = def.scale === "ratioB" ? (v14 >> 7) & 127 : v7;
    const lsb = def.scale === "ratioB" ? v14 & 127 : 0;
    return `CC ${def.ccMsb}+${def.ccLsb} = ${msb}/${lsb} · ${nrpn}`;
  }
  return `CC ${def.ccMsb} = ${v7} · ${nrpn}`;
}

export const SOUND_IDS: ParamId[] = PARAM_LIST.filter((p) => p.bus === "track" && p.id !== "mute").map(
  (p) => p.id,
);

export const FX_IDS: ParamId[] = PARAM_LIST.filter((p) => p.bus === "fx").map((p) => p.id);

export function bMacro(level: number): { b1: number; b2: number } {
  const v = clamp(level, 0, 127);
  const b2 = clamp(v / 85, 0, 1);
  const b1 = clamp((v - 43) / (127 - 43), 0, 1);
  return { b1, b2 };
}
