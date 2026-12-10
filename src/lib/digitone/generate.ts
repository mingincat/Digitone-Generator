import { algoByIndex } from "./algorithms";
import {
  FILTER_TYPES,
  LFO_DESTS,
  LFO_MODES,
  LFO_WAVES,
  RATIO_A,
  RATIO_C,
  bMacro,
  feedbackDisplay,
  formatDivision,
  harmDisplay,
  initPatch,
  lfoWholeNotes,
  ratioBIndex,
  ratioBParts,
  signed,
  type ParamId,
  type Patch,
} from "./params";
import { mulberry32, type ScaleId } from "./pattern";

export const ROLES = [
  { id: "bass", label: "Bass" },
  { id: "lead", label: "Lead" },
  { id: "pad", label: "Pad" },
  { id: "keys", label: "Keys" },
  { id: "piano", label: "Piano" },
  { id: "epiano", label: "E-piano" },
  { id: "bell", label: "Bell" },
  { id: "chime", label: "Chime" },
  { id: "organ", label: "Organ" },
  { id: "pluck", label: "Pluck" },
  { id: "chord", label: "Chord" },
  { id: "stab", label: "Stab" },
  { id: "brass", label: "Brass" },
  { id: "string", label: "String" },
  { id: "vocal", label: "Vocal" },
  { id: "drone", label: "Drone" },
  { id: "arp", label: "Arp" },
  { id: "sweep", label: "Sweep" },
  { id: "fx", label: "FX" },
  { id: "kick", label: "Kick" },
  { id: "snare", label: "Snare" },
  { id: "hat", label: "Hat" },
  { id: "perc", label: "Perc" },
  { id: "glass", label: "Glass" },
  { id: "metal", label: "Metal" },
  { id: "wood", label: "Wood" },
] as const;

export const GENRES = [
  { id: "techno", label: "Techno" },
  { id: "berlin", label: "Berlin" },
  { id: "dnb", label: "Drum & bass" },
  { id: "jungle", label: "Jungle" },
  { id: "ukbass", label: "UK bass" },
  { id: "house", label: "House" },
  { id: "garage", label: "Garage" },
  { id: "acid", label: "Acid" },
  { id: "electro", label: "Electro" },
  { id: "trance", label: "Trance" },
  { id: "synthwave", label: "Synthwave" },
  { id: "ambient", label: "Ambient" },
  { id: "cinematic", label: "Cinematic" },
  { id: "idm", label: "IDM" },
  { id: "breakbeat", label: "Breakbeat" },
  { id: "dub", label: "Dub" },
  { id: "industrial", label: "Industrial" },
  { id: "ebm", label: "EBM" },
  { id: "hiphop", label: "Hip hop" },
  { id: "minimal", label: "Minimal" },
  { id: "experimental", label: "Experimental" },
  { id: "pop", label: "Pop" },
  { id: "classical", label: "Classical" },
] as const;

export const CHARACTERS = [
  "Dark",
  "Bright",
  "Warm",
  "Cold",
  "Soft",
  "Hard",
  "Clean",
  "Dirty",
  "Wide",
  "Narrow",
  "Short",
  "Long",
  "Evolving",
  "Detuned",
  "Metallic",
  "Hollow",
  "Aggressive",
  "Mellow",
  "Airy",
  "Punchy",
  "Deep",
  "Fat",
  "Glassy",
  "Noisy",
] as const;

export type RoleId = (typeof ROLES)[number]["id"];
export type GenreId = (typeof GENRES)[number]["id"];

export type GenSpec = {
  role: RoleId;
  genre: GenreId;
  characters: string[];
  seed: number;
};

export type Recipe = {
  name: string;
  patch: Patch;
  notes: string;
  scale: ScaleId;
  root: number;
  density: number;
  pushFx: boolean;
};

type Rng = () => number;

function ri(rng: Rng, a: number, b: number) {
  return a + Math.floor(rng() * (b - a + 1));
}
function pick<T>(rng: Rng, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)]!;
}
function has(chars: string[], name: string) {
  return chars.some((c) => c.toLowerCase() === name.toLowerCase());
}

function idxOf(list: readonly number[], target: number): number {
  let best = 0;
  let d = Infinity;
  list.forEach((v, i) => {
    const dd = Math.abs(v - target);
    if (dd < d) {
      d = dd;
      best = i;
    }
  });
  return best;
}

const dest = (label: string) => {
  const i = LFO_DESTS.indexOf(label as (typeof LFO_DESTS)[number]);
  return i < 0 ? 0 : i;
};
const wave = (name: (typeof LFO_WAVES)[number]) => LFO_WAVES.indexOf(name);
const mode = (name: (typeof LFO_MODES)[number]) => LFO_MODES.indexOf(name);
const ftype = (name: (typeof FILTER_TYPES)[number]) => FILTER_TYPES.indexOf(name);

function speedCc(screen: number) {
  return Math.max(0, Math.min(127, Math.round(screen + 64)));
}

export function generateRecipe(spec: GenSpec): Recipe {
  const rng = mulberry32(spec.seed || 1);
  const p = initPatch();
  const role = spec.role;
  const genre = spec.genre;
  const ch = spec.characters;
  const reasons: string[] = [];

  const dark = has(ch, "Dark") || genre === "berlin" || genre === "industrial" || genre === "dub";
  const bright = has(ch, "Bright") || genre === "trance" || genre === "pop" || role === "bell";
  const dirty = has(ch, "Dirty") || has(ch, "Aggressive") || genre === "industrial" || genre === "ebm";
  const wide = has(ch, "Wide") || has(ch, "Detuned") || genre === "dnb" || genre === "trance";
  const soft = has(ch, "Soft") || has(ch, "Mellow") || genre === "ambient";
  const short = has(ch, "Short") || has(ch, "Punchy") || role === "pluck" || role === "stab";
  const long = has(ch, "Long") || role === "pad" || role === "drone" || role === "string";
  const evolving = has(ch, "Evolving") || genre === "ambient" || genre === "cinematic";
  const noisy = has(ch, "Noisy") || role === "fx" || role === "hat" || role === "snare";

  let algo = 1;
  let c = 1;
  let a = 1;
  let b1 = 1;
  let b2 = 1;
  let name = "Patch";

  const setEnv = (atk: number, dec: number, sus: number, rel: number) => {
    p.ampAtk = atk;
    p.ampDec = dec;
    p.ampSus = sus;
    p.ampRel = rel;
  };

  if (role === "bass") {
    name = genre === "dnb" || genre === "jungle" ? "Reese" : genre === "acid" ? "Acid line" : "Bass";
    algo = genre === "dnb" || genre === "ukbass" || wide ? 3 : genre === "acid" ? 1 : pick(rng, [1, 3, 4]);
    c = dark || genre === "techno" ? 0.5 : 1;
    a = genre === "acid" ? 1 : wide ? 1 : pick(rng, [1, 2, 1, 0.5]);
    b1 = 0.5;
    b2 = genre === "dnb" ? 1 : pick(rng, [1, 2, 0.5]);
    p.feedback = dirty ? ri(rng, 40, 70) : ri(rng, 18, 42);
    p.detune = wide ? ri(rng, 72, 100) : ri(rng, 0, 28);
    p.aLev = ri(rng, 70, 110);
    p.aDec = short ? ri(rng, 18, 36) : ri(rng, 28, 70);
    p.aEnd = genre === "dnb" ? ri(rng, 20, 50) : ri(rng, 0, 24);
    p.bLev = ri(rng, 20, 55);
    p.bDec = ri(rng, 12, 40);
    p.fltType = ftype(genre === "acid" ? "LP2" : "LP4");
    p.fltFreq = genre === "acid" ? ri(rng, 40, 70) : ri(rng, 28, 64);
    p.fltReso = genre === "acid" ? ri(rng, 70, 110) : ri(rng, 8, 36);
    p.fltEnv = genre === "acid" ? speedCc(ri(rng, 28, 48)) : speedCc(ri(rng, 8, 28));
    p.fltAtk = 0;
    p.fltDec = genre === "acid" ? ri(rng, 18, 40) : ri(rng, 20, 48);
    p.fltBase = 0;
    p.fltWidth = dirty ? ri(rng, 70, 100) : ri(rng, 90, 127);
    p.drive = dirty ? ri(rng, 40, 80) : ri(rng, 8, 28);
    setEnv(0, short ? ri(rng, 24, 40) : ri(rng, 40, 80), genre === "dnb" ? ri(rng, 70, 100) : ri(rng, 0, 40), ri(rng, 12, 32));
    p.chorus = wide ? ri(rng, 8, 24) : 0;
    p.delay = genre === "dub" ? ri(rng, 20, 40) : 0;
    p.reverb = soft ? ri(rng, 12, 28) : ri(rng, 0, 10);
    if (genre === "ukbass" || genre === "dnb") {
      p.lfo1Dest = dest("FLT Frequency");
      p.lfo1Wave = wave("SIN");
      p.lfo1Mode = mode("TRG");
      p.lfo1Spd = speedCc(pick(rng, [4, 8, 16]));
      p.lfo1Dep = speedCc(ri(rng, 10, 28));
      reasons.push("A trigged sine on the filter is the wobble. Speed is a straight division so it locks to the bar.");
    }
    reasons.push(
      c === 0.5
        ? "Ratio C is 0.50 so the carrier sits an octave under the note you play. That is the sub."
        : "Ratio C stays at 1.00 so the note you play is the fundamental.",
    );
    if (a === 1) reasons.push("Modulator A at 1.00 against the carrier is the saw-like FM spectrum. 2.00 would have been a hollower square.");
    if (a === 2) reasons.push("A at 2.00 against C pulls a square-like, hollow spectrum — more electro than sub.");
  } else if (role === "lead") {
    name = "Lead";
    algo = pick(rng, [0, 1, 5]);
    c = 1;
    a = pick(rng, [1, 2, 1, 3]);
    b1 = 1;
    b2 = pick(rng, [2, 1, 4]);
    p.feedback = ri(rng, 28, 55);
    p.detune = wide ? ri(rng, 40, 70) : ri(rng, 8, 30);
    p.aLev = ri(rng, 60, 100);
    p.aDec = ri(rng, 30, 70);
    p.aEnd = ri(rng, 10, 40);
    p.bLev = ri(rng, 20, 50);
    p.mix = speedCc(ri(rng, -20, 20));
    p.fltType = ftype("LP2");
    p.fltFreq = bright ? ri(rng, 80, 115) : ri(rng, 55, 90);
    p.fltReso = ri(rng, 10, 40);
    p.fltBase = ri(rng, 20, 48);
    p.fltWidth = ri(rng, 80, 120);
    p.drive = dirty ? ri(rng, 30, 60) : ri(rng, 6, 20);
    p.portOn = genre === "techno" || genre === "trance" || genre === "acid" ? 1 : 0;
    p.portTime = p.portOn ? ri(rng, 8, 28) : 0;
    setEnv(ri(rng, 0, 8), ri(rng, 40, 70), ri(rng, 70, 110), ri(rng, 16, 36));
    p.delay = ri(rng, 8, 28);
    p.reverb = ri(rng, 10, 30);
    reasons.push("Base of the base-width filter is lifted so the lead does not fight the bass. Portamento is on for lines that want to smear between notes.");
  } else if (role === "pad" || role === "string" || role === "vocal" || role === "drone") {
    name = role === "string" ? "String bed" : role === "vocal" ? "Formant" : role === "drone" ? "Drone" : "Pad";
    algo = role === "vocal" ? 2 : pick(rng, [1, 7, 2]);
    c = 1;
    a = role === "vocal" ? 3 : pick(rng, [1, 2, 1]);
    b1 = 1;
    b2 = role === "string" ? 2 : 1;
    p.feedback = soft ? ri(rng, 8, 24) : ri(rng, 20, 40);
    p.detune = wide || role === "string" ? ri(rng, 24, 55) : ri(rng, 10, 30);
    p.aLev = soft ? ri(rng, 20, 45) : ri(rng, 35, 70);
    p.aAtk = ri(rng, 40, 90);
    p.aDec = ri(rng, 60, 110);
    p.aEnd = ri(rng, 30, 80);
    p.aTrig = 0;
    p.bLev = ri(rng, 15, 40);
    p.bAtk = ri(rng, 20, 70);
    p.fltType = ftype("LP2");
    p.fltFreq = dark ? ri(rng, 40, 70) : ri(rng, 60, 95);
    p.fltReso = ri(rng, 6, 24);
    p.fltBase = role === "vocal" ? ri(rng, 40, 70) : 0;
    p.fltWidth = role === "vocal" ? ri(rng, 24, 50) : ri(rng, 90, 127);
    p.drive = 4;
    setEnv(ri(rng, 40, 90), ri(rng, 50, 90), ri(rng, 90, 120), ri(rng, 60, 110));
    p.chorus = ri(rng, 16, 50);
    p.delay = ri(rng, 12, 40);
    p.reverb = ri(rng, 30, 80);
    p.lfo1Dest = dest(role === "vocal" ? "FLT Base" : "SYN Pitch All");
    p.lfo1Wave = wave(evolving ? "RND" : "SIN");
    p.lfo1Mode = mode("FRE");
    p.lfo1Spd = speedCc(2);
    p.lfo1Dep = speedCc(ri(rng, 4, 12));
    p.lfo1Fade = speedCc(-ri(rng, 10, 30));
    reasons.push(
      role === "vocal"
        ? "The base-width window is narrow so it behaves like a formant. A slow LFO on base moves the vowel."
        : "Operator levels stay low. High modulation index is what makes FM harsh, and a pad cannot afford that.",
    );
    reasons.push("A fade-in on the pitch LFO keeps the first moment steady, then the drift arrives.");
  } else if (role === "bell" || role === "chime" || role === "glass" || role === "metal") {
    name = role === "metal" ? "Metal" : role === "glass" ? "Glass" : role === "chime" ? "Chime" : "Bell";
    algo = pick(rng, [0, 5, 1]);
    c = 1;
    a = pick(rng, [3.5, 1.5, 7, 2.75, 5.5, 3.25]);
    b1 = pick(rng, [1, 2, 3.5]);
    b2 = pick(rng, [7, 5, 3, 11]);
    p.feedback = role === "metal" ? ri(rng, 30, 60) : ri(rng, 4, 18);
    p.harm = bright ? ri(rng, 72, 96) : ri(rng, 64, 84);
    p.aLev = ri(rng, 70, 115);
    p.aAtk = 0;
    p.aDec = role === "chime" || role === "glass" ? ri(rng, 40, 80) : ri(rng, 16, 40);
    p.aEnd = 0;
    p.bLev = ri(rng, 30, 70);
    p.bDec = ri(rng, 10, 36);
    p.bEnd = 0;
    p.fltFreq = ri(rng, 80, 120);
    p.fltType = ftype("LP2");
    p.fltReso = role === "glass" ? ri(rng, 20, 50) : ri(rng, 4, 20);
    p.fltBase = ri(rng, 10, 40);
    p.fltWidth = 110;
    setEnv(0, ri(rng, 30, 70), 0, ri(rng, 30, 70));
    p.reverb = role === "metal" ? ri(rng, 8, 20) : ri(rng, 24, 60);
    p.delay = role === "chime" ? ri(rng, 10, 30) : 0;
    reasons.push(
      "Bell spectra want an inharmonic modulator. Integer 1:1 or 1:2 stays tonal. A ratio like 3.50 or 7.00 puts partials off the harmonic series, which is the strike.",
    );
    reasons.push("Both operator end levels are 0 so the clang dies and leaves the carrier. That is the difference between a bell and a drone.");
  } else if (role === "keys" || role === "epiano" || role === "piano") {
    name = role === "piano" ? "FM piano" : "Tines";
    algo = 1;
    c = 1;
    a = 1;
    b1 = 4;
    b2 = 1;
    p.feedback = ri(rng, 30, 42);
    p.aLev = ri(rng, 75, 105);
    p.aDec = ri(rng, 28, 50);
    p.aEnd = ri(rng, 0, 16);
    p.bLev = ri(rng, 40, 70);
    p.bDec = ri(rng, 6, 18);
    p.bEnd = 0;
    p.fltFreq = ri(rng, 70, 105);
    p.fltType = ftype("LP2");
    p.fltEnv = speedCc(ri(rng, 12, 28));
    p.fltDec = ri(rng, 20, 40);
    p.drive = ri(rng, 8, 22);
    setEnv(0, ri(rng, 40, 70), ri(rng, 20, 50), ri(rng, 18, 36));
    p.chorus = genre === "synthwave" ? ri(rng, 16, 36) : ri(rng, 0, 12);
    p.reverb = ri(rng, 10, 28);
    reasons.push("Feedback near 35 is the manual’s saw point. On a 1:1 stack that reads as a tine, not a sine.");
    reasons.push("B is a short, higher strike — the hammer — with a fast decay and end level 0. A is the body that blooms and falls.");
  } else if (role === "organ") {
    name = "Drawbars";
    algo = 7;
    c = 1;
    a = 2;
    b1 = 3;
    b2 = 4;
    p.feedback = ri(rng, 0, 12);
    p.aLev = ri(rng, 50, 90);
    p.aEnd = ri(rng, 80, 120);
    p.aTrig = 0;
    p.bLev = ri(rng, 40, 80);
    p.bEnd = ri(rng, 70, 110);
    p.bTrig = 0;
    p.fltFreq = ri(rng, 70, 110);
    p.fltType = ftype("LP2");
    p.drive = dirty ? 30 : 6;
    setEnv(ri(rng, 0, 10), 40, 120, ri(rng, 8, 20));
    p.chorus = ri(rng, 10, 30);
    reasons.push("Algorithm 8 is the additive layout: the ratios act like drawbars (1, 2, 3, 4) instead of a modulation cascade.");
    reasons.push("Envelopes are gated so the level holds for as long as the note is down, which is what an organ does.");
  } else if (role === "kick") {
    name = "FM kick";
    algo = 3;
    c = 0.5;
    a = 1;
    b1 = 1;
    b2 = 2;
    p.feedback = ri(rng, 6, 20);
    p.aLev = ri(rng, 40, 80);
    p.aDec = ri(rng, 8, 20);
    p.aEnd = 0;
    p.bLev = ri(rng, 10, 30);
    p.fltType = ftype("LP4");
    p.fltFreq = ri(rng, 30, 55);
    p.fltEnv = speedCc(ri(rng, 20, 40));
    p.fltDec = ri(rng, 10, 24);
    p.fltBase = 0;
    p.fltWidth = 100;
    p.drive = ri(rng, 20, 50);
    setEnv(0, ri(rng, 16, 32), 0, ri(rng, 8, 18));
    p.lfo1Dest = dest("SYN Pitch All");
    p.lfo1Wave = wave("EXP");
    p.lfo1Mode = mode("ONE");
    p.lfo1Spd = speedCc(ri(rng, 24, 48));
    p.lfo1Dep = speedCc(-ri(rng, 30, 55));
    p.lfo1Ph = 0;
    p.reverb = 0;
    p.delay = 0;
    reasons.push("There is no dedicated pitch envelope. LFO 1 in ONE mode with the exponential wave is the pitch envelope: it restarts on the note, runs once, and drops.");
    reasons.push("Depth is negative so the pitch falls. Ratio C at 0.50 keeps the body low after the click is gone.");
  } else if (role === "snare" || role === "hat" || role === "perc") {
    name = role === "hat" ? "Hat" : role === "perc" ? "Perc" : "Snare";
    algo = pick(rng, [0, 5, 2]);
    c = role === "hat" ? 4 : 1;
    a = role === "hat" ? 11 : pick(rng, [1.5, 2.75, 3.5, 7]);
    b1 = pick(rng, [3, 5, 7]);
    b2 = pick(rng, [6, 8, 11, 16]);
    p.feedback = role === "hat" ? ri(rng, 70, 110) : ri(rng, 40, 80);
    p.harm = ri(rng, 80, 110);
    p.aLev = ri(rng, 80, 120);
    p.aDec = role === "hat" ? ri(rng, 4, 14) : ri(rng, 10, 28);
    p.aEnd = 0;
    p.bLev = ri(rng, 40, 90);
    p.bDec = ri(rng, 6, 20);
    p.fltType = ftype(role === "hat" ? "HP2" : "LP2");
    p.fltFreq = role === "hat" ? ri(rng, 70, 110) : ri(rng, 50, 90);
    p.fltBase = role === "snare" ? ri(rng, 30, 60) : ri(rng, 10, 40);
    p.fltWidth = role === "snare" ? ri(rng, 30, 60) : 100;
    p.drive = ri(rng, 20, 60);
    setEnv(0, role === "hat" ? ri(rng, 6, 16) : ri(rng, 14, 32), 0, ri(rng, 8, 20));
    p.reverb = role === "snare" ? ri(rng, 8, 24) : 0;
    reasons.push(
      role === "hat"
        ? "Hats are noise with a short envelope. High feedback past the saw point, a high ratio, and the 2-pole highpass remove the body."
        : "The snare is an inharmonic clang plus noise from feedback, windowed by the base-width filter so it is not a full-spectrum blast.",
    );
  } else if (role === "brass" || role === "stab") {
    name = role === "stab" ? "Stab" : "Brass";
    algo = 0;
    c = 1;
    a = 1;
    b1 = 1;
    b2 = 2;
    p.feedback = ri(rng, 32, 50);
    p.aLev = ri(rng, 70, 100);
    p.aAtk = role === "brass" ? ri(rng, 8, 28) : 0;
    p.aDec = ri(rng, 20, 40);
    p.aEnd = role === "stab" ? 0 : ri(rng, 20, 50);
    p.fltEnv = speedCc(ri(rng, 24, 45));
    p.fltAtk = role === "brass" ? ri(rng, 8, 24) : 0;
    p.fltDec = ri(rng, 16, 36);
    p.fltFreq = ri(rng, 40, 70);
    p.fltType = ftype("LP4");
    p.fltReso = ri(rng, 10, 30);
    p.drive = ri(rng, 16, 40);
    setEnv(role === "brass" ? ri(rng, 6, 20) : 0, ri(rng, 24, 48), role === "stab" ? ri(rng, 0, 30) : ri(rng, 60, 100), ri(rng, 12, 28));
    reasons.push("Brass is a filter opening onto a 1:1 saw-ish stack. The envelope depth is positive so the cutoff blooms with the note.");
  } else if (role === "pluck" || role === "arp" || role === "wood") {
    name = role === "wood" ? "Wood" : role === "arp" ? "Arp tone" : "Pluck";
    algo = role === "wood" ? 1 : 0;
    c = 1;
    a = role === "wood" ? 3 : pick(rng, [1, 2, 3]);
    b1 = 1;
    b2 = role === "wood" ? 5 : 2;
    p.feedback = role === "wood" ? ri(rng, 4, 16) : ri(rng, 16, 36);
    p.aLev = ri(rng, 60, 100);
    p.aDec = ri(rng, 12, 32);
    p.aEnd = 0;
    p.bLev = ri(rng, 20, 50);
    p.bDec = ri(rng, 8, 24);
    p.fltFreq = ri(rng, 60, 100);
    p.fltEnv = speedCc(ri(rng, 16, 36));
    p.fltDec = ri(rng, 12, 28);
    p.fltType = ftype("LP2");
    setEnv(0, ri(rng, 20, 40), ri(rng, 0, 20), ri(rng, 10, 24));
    p.delay = role === "arp" ? ri(rng, 8, 24) : 0;
    reasons.push(
      role === "wood"
        ? "Marimba and wood want a modest odd ratio (around 3) and almost no feedback. Too much feedback turns the bar into metal."
        : "Plucks are short modulator decays with end level 0, plus a positive filter envelope that snaps shut.",
    );
  } else if (role === "chord") {
    name = "Chord stack";
    algo = 7;
    c = 1;
    a = 2;
    b1 = 3;
    b2 = 4;
    p.feedback = ri(rng, 10, 28);
    p.aLev = ri(rng, 40, 70);
    p.aEnd = ri(rng, 30, 60);
    p.bLev = ri(rng, 30, 60);
    p.fltFreq = ri(rng, 60, 95);
    p.fltType = ftype("LP2");
    setEnv(ri(rng, 4, 20), 40, ri(rng, 80, 110), ri(rng, 20, 40));
    p.chorus = ri(rng, 8, 24);
    reasons.push("Additive routing plus low integer ratios gives a stable chord tone that does not beat itself to pieces when you stack notes.");
  } else if (role === "sweep" || role === "fx") {
    name = role === "fx" ? "FX" : "Sweep";
    algo = ri(rng, 0, 7);
    c = pick(rng, [1, 0.5, 2]);
    a = pick(rng, [1, 1.5, 2.75, 7, 3.5]);
    b1 = pick(rng, [1, 3, 5]);
    b2 = pick(rng, [2, 7, 11]);
    p.feedback = noisy ? ri(rng, 60, 110) : ri(rng, 20, 50);
    p.harm = ri(rng, 20, 110);
    p.aLev = ri(rng, 50, 120);
    p.aAtk = ri(rng, 10, 60);
    p.aDec = ri(rng, 40, 100);
    p.bLev = ri(rng, 30, 90);
    p.fltFreq = ri(rng, 30, 90);
    p.fltEnv = speedCc(ri(rng, -40, 40));
    p.lfo1Dest = dest("FLT Frequency");
    p.lfo1Wave = wave("TRI");
    p.lfo1Spd = speedCc(pick(rng, [2, 4, 8]));
    p.lfo1Dep = speedCc(ri(rng, 16, 40));
    p.lfo1Mode = mode("FRE");
    setEnv(ri(rng, 10, 50), ri(rng, 30, 80), ri(rng, 40, 100), ri(rng, 30, 80));
    p.reverb = ri(rng, 20, 70);
    p.delay = ri(rng, 10, 40);
    reasons.push("FX and sweeps lean on a free LFO into the filter and a modulator ratio that is allowed to be inharmonic.");
  } else {
    algo = 1;
    c = 1;
    a = 1;
  }

  if (dark && p.fltFreq > 40) p.fltFreq = Math.max(20, p.fltFreq - ri(rng, 10, 28));
  if (bright) p.fltFreq = Math.min(127, p.fltFreq + ri(rng, 8, 20));
  if (has(ch, "Cold")) p.harm = Math.min(127, 70 + ri(rng, 0, 20));
  if (has(ch, "Warm")) {
    p.harm = Math.max(0, 64 - ri(rng, 4, 16));
    p.drive = Math.min(127, p.drive + 8);
  }
  if (has(ch, "Hollow")) {
    a = 2;
    p.mix = speedCc(ri(rng, -10, 10));
  }
  if (has(ch, "Deep")) c = c >= 1 ? 0.5 : c;
  if (has(ch, "Fat")) p.detune = Math.max(p.detune, ri(rng, 30, 60));
  if (has(ch, "Glassy")) {
    a = pick(rng, [3.5, 5.5, 7]);
    p.fltFreq = Math.min(127, p.fltFreq + 15);
  }
  if (has(ch, "Metallic")) {
    a = pick(rng, [3.5, 7, 11, 2.75]);
    p.feedback = Math.max(p.feedback, 24);
  }
  if (has(ch, "Clean")) {
    p.drive = Math.min(p.drive, 8);
    p.feedback = Math.min(p.feedback, 28);
  }
  if (has(ch, "Airy")) {
    p.reverb = Math.max(p.reverb, ri(rng, 24, 50));
    p.fltBase = Math.max(p.fltBase, 20);
  }
  if (has(ch, "Narrow")) {
    p.detune = Math.min(p.detune, 12);
    p.pan = 64;
    p.chorus = 0;
  }
  if (short) {
    p.ampSus = Math.min(p.ampSus, 30);
    p.ampRel = Math.min(p.ampRel, 24);
  }
  if (long && role !== "kick" && role !== "hat") {
    p.ampSus = Math.max(p.ampSus, 80);
    p.ampRel = Math.max(p.ampRel, 50);
  }
  if (genre === "minimal") {
    p.delay = Math.min(p.delay, 8);
    p.reverb = Math.min(p.reverb, 12);
    p.drive = Math.min(p.drive, 14);
  }
  if (genre === "dub") {
    p.delay = Math.max(p.delay, ri(rng, 24, 48));
    p.reverb = Math.max(p.reverb, ri(rng, 16, 36));
  }
  if (genre === "industrial" || genre === "ebm") {
    p.drive = Math.max(p.drive, ri(rng, 36, 70));
    p.feedback = Math.max(p.feedback, 36);
  }
  if (genre === "classical") {
    p.drive = Math.min(p.drive, 6);
    p.reverb = Math.max(p.reverb, 30);
    p.detune = Math.min(p.detune, 16);
  }

  p.algo = algo;
  p.ratioC = idxOf(RATIO_C, c);
  p.ratioA = idxOf(RATIO_A, a);
  p.ratioB = ratioBIndex(idxOf(RATIO_C, b1), idxOf(RATIO_C, b2));
  p.vol = ri(rng, 96, 114);
  p.trackLevel = 108;
  p.phaseRst = role === "pad" || role === "drone" ? 0 : 1;

  if (genre === "experimental" || genre === "idm") {
    if (rng() > 0.5) p.offA = speedCc(ri(rng, -8, 8));
    if (rng() > 0.6) p.harm = ri(rng, 40, 100);
  }

  const pushFx = ["pad", "drone", "string", "vocal", "bell", "chime", "glass", "sweep"].includes(role) ||
    ["ambient", "cinematic", "dub", "synthwave"].includes(genre);

  if (pushFx) {
    p.chrDepth = ri(rng, 24, 60);
    p.chrSpeed = ri(rng, 16, 40);
    p.chrVol = 100;
    p.dlyTime = genre === "dub" ? ri(rng, 48, 72) : ri(rng, 28, 48);
    p.dlyFb = ri(rng, 36, 64);
    p.dlyVol = 90;
    p.dlyHpf = 24;
    p.dlyLpf = dark ? 80 : 108;
    p.revDec = genre === "cinematic" || role === "drone" ? ri(rng, 90, 120) : ri(rng, 60, 90);
    p.revVol = 96;
    p.revHpf = 28;
    p.revGain = dark ? 50 : 80;
  }

  const scale: ScaleId =
    genre === "classical"
      ? "major"
      : genre === "techno" || genre === "berlin" || genre === "ebm"
        ? "phrygian"
        : genre === "dnb" || genre === "jungle" || genre === "ukbass"
          ? "minor"
          : genre === "ambient" || genre === "cinematic"
            ? "dorian"
            : role === "bell" || role === "chime"
              ? "Mpent"
              : "minor";

  const root =
    role === "bass" || role === "kick"
      ? 36
      : role === "hat"
        ? 60
        : role === "bell" || role === "lead" || role === "chime"
          ? 60
          : 48;

  const density =
    role === "hat" ? 0.9 : role === "pad" || role === "drone" ? 0.25 : genre === "ambient" ? 0.3 : genre === "acid" ? 0.85 : 0.7;

  const notes = describe(p, { role, genre, reasons, name });
  const genreLabel = GENRES.find((g) => g.id === genre)?.label ?? genre;
  return {
    name: `${name} · ${genreLabel}`,
    patch: p,
    notes,
    scale,
    root,
    density,
    pushFx,
  };
}

function describe(
  p: Patch,
  ctx: { role: string; genre: string; reasons: string[]; name: string },
): string {
  const algo = algoByIndex(p.algo);
  const c = RATIO_C[p.ratioC] ?? 1;
  const a = RATIO_A[p.ratioA] ?? 1;
  const { b1, b2 } = ratioBParts(p.ratioB);
  const br = bMacro(p.bLev);
  const fb = feedbackDisplay(p.feedback);
  const harm = harmDisplay(p.harm);
  const det = p.detune;
  const mix = signed(p.mix);
  const whole = lfoWholeNotes(p.lfo1Spd, p.lfo1Mult);
  const lines: string[] = [];
  lines.push(
    `${ctx.name} uses algorithm ${algo.n} (${algo.name}). ${algo.summary}`,
  );
  lines.push(...ctx.reasons);
  const rel = a / c;
  if (Math.abs(rel - 1) < 0.05) {
    lines.push(`A:C is about 1:1 (${formatNum(a)} over ${formatNum(c)}). That spectrum leans saw-like once feedback is involved.`);
  } else if (Math.abs(rel - 2) < 0.08) {
    lines.push(`A:C is about 1:2. Odd emphasis, hollower, closer to a square than a saw.`);
  } else if (Math.abs(rel - Math.round(rel)) > 0.08) {
    lines.push(`A sits at ${formatNum(a)} against C at ${formatNum(c)}, which is not an integer pair. Expect a bell, glass, or clang rather than a chord tone.`);
  } else {
    lines.push(`Ratios — C ${formatNum(c)}, A ${formatNum(a)}, B1 ${formatNum(RATIO_C[b1] ?? 1)}, B2 ${formatNum(RATIO_C[b2] ?? 1)}.`);
  }
  lines.push(
    `Feedback reads ${fb.toFixed(0)} on the machine’s 0–120 scale. The manual’s saw point is about 35; past that the feedback operator sheds pitch and heads for noise.`,
  );
  if (det < 8) lines.push("Detune is barely open, so A and B2 stay in tune. The gentle zone ends near 64.");
  else if (det < 64) lines.push(`Detune is ${det}, still under the knee at 64, so the beating stays slow and chorused.`);
  else lines.push(`Detune is ${det}, past the knee. A and B2 pull hard — this is how a Reese gets wide without a second oscillator.`);
  if (Math.abs(harm) < 0.4) lines.push("Harmonics are centered, so the operators stay close to sine.");
  else if (harm < 0)
    lines.push(`Harmonics at ${harm.toFixed(1)} reshape carrier C (negative is C, positive is A and B1).`);
  else lines.push(`Harmonics at +${harm.toFixed(1)} add partials to A and B1, the modulators, so the index sounds brighter before the filter.`);
  lines.push(
    mix === 0
      ? "Mix is centered, so both carrier outputs X and Y are in the sound."
      : `Mix is ${mix > 0 ? "+" : ""}${mix}. Negative favors X, positive favors Y.`,
  );
  lines.push(
    `B level ${p.bLev} is a macro: B2 is at about ${Math.round(br.b2 * 100)}% and B1 joins later, here about ${Math.round(br.b1 * 100)}%. That curve is in the manual — B2 climbs first.`,
  );
  const type = FILTER_TYPES[p.fltType] ?? "LP2";
  lines.push(
    `Filter is ${type} at ${p.fltFreq}, resonance ${p.fltReso}, envelope depth ${signed(p.fltEnv)}. Base ${p.fltBase} and width ${p.fltWidth}${
      p.fltBase === 0 && p.fltWidth >= 120 ? " — the base-width stage is effectively open." : "."
    }`,
  );
  if (Math.abs(signed(p.lfo1Dep)) > 2) {
    const div = whole == null ? "stopped" : `${formatDivision(whole)} whole-notes`;
    lines.push(
      `LFO 1 goes to ${LFO_DESTS[p.lfo1Dest] ?? "a destination"} with a ${LFO_WAVES[p.lfo1Wave] ?? ""} wave, mode ${LFO_MODES[p.lfo1Mode] ?? ""}, depth ${signed(p.lfo1Dep)}. At this speed and multiplier the cycle is about ${div}.`,
    );
  } else {
    lines.push("LFO 1 depth is at zero, so it will not move until you turn it up.");
  }
  if (p.portOn) lines.push(`Portamento is on, time ${p.portTime}. The Digitone’s legato behavior still depends on the voice menu on the machine.`);
  lines.push(
    "Sends are chorus / delay / reverb on this track only. The global FX bus is left alone unless you press Shape FX bus — that one rewrites chorus, delay and reverb for the whole project.",
  );
  return lines.join(" ");
}

function formatNum(n: number) {
  return (Math.round(n * 100) / 100).toFixed(2);
}

export function varyPatch(patch: Patch, seed: number): Patch {
  const rng = mulberry32(seed);
  const next = { ...patch };
  const nudge = (id: ParamId, amount: number, lo: number, hi: number) => {
    const d = Math.round((rng() * 2 - 1) * amount);
    next[id] = Math.max(lo, Math.min(hi, next[id] + d));
  };
  nudge("aLev", 12, 0, 127);
  nudge("bLev", 10, 0, 127);
  nudge("feedback", 8, 0, 127);
  nudge("fltFreq", 10, 0, 127);
  nudge("fltReso", 8, 0, 127);
  nudge("detune", 8, 0, 127);
  nudge("ampDec", 10, 0, 127);
  nudge("aDec", 10, 0, 127);
  if (rng() > 0.7) next.mix = Math.max(0, Math.min(127, next.mix + Math.round((rng() * 2 - 1) * 12)));
  return next;
}

export const ARCHETYPES: { name: string; role: RoleId; genre: GenreId; characters: string[]; seed: number }[] = [
  { name: "Sub floor", role: "bass", genre: "techno", characters: ["Deep", "Clean", "Short"], seed: 11 },
  { name: "Reese pressure", role: "bass", genre: "dnb", characters: ["Wide", "Detuned", "Fat"], seed: 22 },
  { name: "Acid mouth", role: "bass", genre: "acid", characters: ["Bright", "Aggressive"], seed: 33 },
  { name: "Berlin pulse", role: "bass", genre: "berlin", characters: ["Dark", "Narrow"], seed: 44 },
  { name: "UK wobble", role: "bass", genre: "ukbass", characters: ["Deep", "Wide"], seed: 55 },
  { name: "Hollow lead", role: "lead", genre: "electro", characters: ["Hollow", "Bright"], seed: 66 },
  { name: "Trance line", role: "lead", genre: "trance", characters: ["Wide", "Bright"], seed: 77 },
  { name: "Distant pad", role: "pad", genre: "ambient", characters: ["Soft", "Airy", "Evolving"], seed: 88 },
  { name: "String bed", role: "string", genre: "cinematic", characters: ["Warm", "Wide", "Long"], seed: 99 },
  { name: "Formant", role: "vocal", genre: "ambient", characters: ["Soft", "Evolving"], seed: 101 },
  { name: "Glass bell", role: "bell", genre: "ambient", characters: ["Glassy", "Bright"], seed: 111 },
  { name: "Temple chime", role: "chime", genre: "cinematic", characters: ["Airy", "Long"], seed: 121 },
  { name: "Tine keys", role: "epiano", genre: "synthwave", characters: ["Warm", "Clean"], seed: 131 },
  { name: "FM piano", role: "piano", genre: "pop", characters: ["Clean", "Bright"], seed: 141 },
  { name: "Drawbars", role: "organ", genre: "house", characters: ["Warm"], seed: 151 },
  { name: "House pluck", role: "pluck", genre: "house", characters: ["Short", "Bright"], seed: 161 },
  { name: "Marimba", role: "wood", genre: "idm", characters: ["Warm", "Short"], seed: 171 },
  { name: "Brass stab", role: "stab", genre: "electro", characters: ["Punchy", "Bright"], seed: 181 },
  { name: "Horn", role: "brass", genre: "synthwave", characters: ["Warm", "Fat"], seed: 191 },
  { name: "Chord glass", role: "chord", genre: "trance", characters: ["Bright", "Wide"], seed: 201 },
  { name: "FM kick", role: "kick", genre: "techno", characters: ["Punchy", "Deep"], seed: 211 },
  { name: "Metal snare", role: "snare", genre: "industrial", characters: ["Metallic", "Hard"], seed: 221 },
  { name: "Closed hat", role: "hat", genre: "techno", characters: ["Short", "Bright"], seed: 231 },
  { name: "IDM ping", role: "perc", genre: "idm", characters: ["Metallic", "Short"], seed: 241 },
  { name: "Drone mass", role: "drone", genre: "cinematic", characters: ["Dark", "Evolving", "Wide"], seed: 251 },
  { name: "Industrial bark", role: "fx", genre: "industrial", characters: ["Noisy", "Aggressive"], seed: 261 },
  { name: "Dub chord", role: "chord", genre: "dub", characters: ["Warm", "Airy"], seed: 271 },
  { name: "Jungle stab", role: "stab", genre: "jungle", characters: ["Short", "Dark"], seed: 281 },
];

export function archetypeRecipe(i: number): Recipe {
  const a = ARCHETYPES[i]!;
  const recipe = generateRecipe({
    role: a.role,
    genre: a.genre,
    characters: [...a.characters],
    seed: a.seed,
  });
  return { ...recipe, name: a.name };
}
