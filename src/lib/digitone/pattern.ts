export type ScaleId = "major" | "minor" | "dorian" | "phrygian" | "Mpent" | "chromatic" | "custom";

export type NoteEv = { pitch: number; vel: number; len: number };
export type Step = { notes: NoteEv[]; mute?: boolean };

const NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

const SCALES: Record<Exclude<ScaleId, "custom">, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phrygian: [0, 1, 3, 5, 7, 8, 10],
  Mpent: [0, 2, 4, 7, 9],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
};

export const SCALE_OPTIONS: { id: ScaleId; label: string }[] = [
  { id: "major", label: "Major" },
  { id: "minor", label: "Minor" },
  { id: "dorian", label: "Dorian" },
  { id: "phrygian", label: "Phrygian" },
  { id: "Mpent", label: "Pentatonic" },
  { id: "chromatic", label: "Chromatic" },
  { id: "custom", label: "Custom" },
];

export function degreesFor(scale: ScaleId, custom: number[]): number[] {
  if (scale === "custom") return custom.length ? [...custom].sort((a, b) => a - b) : [0];
  return SCALES[scale] ?? SCALES.major;
}

export function noteName(pitch: number): string {
  const p = Math.max(0, Math.min(127, Math.round(pitch)));
  return `${NAMES[p % 12]}${Math.floor(p / 12) - 1}`;
}

export function pitchClassName(pc: number): string {
  return NAMES[((pc % 12) + 12) % 12] ?? "C";
}

export function scalePitches(root: number, degrees: number[]): number[] {
  const rel = degrees.length ? degrees : [0];
  const rootPc = ((root % 12) + 12) % 12;
  const out: number[] = [];
  for (let p = 0; p < 128; p++) {
    if (rel.includes((p - rootPc + 12) % 12)) out.push(p);
  }
  return out;
}

export function nearestPitch(pitch: number, root: number, degrees: number[]): number {
  const pitches = scalePitches(root, degrees);
  let best = root;
  let err = Infinity;
  for (const p of pitches) {
    const d = Math.abs(p - pitch);
    if (d < err) {
      err = d;
      best = p;
    }
  }
  return best;
}

export function randomScalePitch(root: number, degrees: number[], rng: () => number): number {
  const deg = degrees[Math.floor(rng() * degrees.length)] ?? 0;
  const oct = Math.floor(rng() * 3) - 1;
  return nearestPitch(Math.max(0, Math.min(127, root + deg + oct * 12)), root, degrees);
}

export function euclid(pulses: number, steps: number): boolean[] {
  const n = Math.max(0, steps);
  const p = Math.max(0, Math.min(n, pulses));
  const out = Array.from({ length: n }, () => false);
  if (!n || !p) return out;
  let bucket = 0;
  for (let i = 0; i < n; i++) {
    bucket += p;
    if (bucket >= n) {
      bucket -= n;
      out[i] = true;
    }
  }
  return out;
}

export function cloneSteps(steps: Step[]): Step[] {
  return steps.map((step) => ({
    mute: step.mute,
    notes: step.notes.map((note) => ({ ...note })),
  }));
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function emptySteps(): Step[] {
  return Array.from({ length: 64 }, () => ({ notes: [] }));
}

export function extendSteps(steps: Step[], from: number, to: number, _rng: () => number): Step[] {
  const next = steps.slice(0, 64);
  while (next.length < 64) next.push({ notes: [] });
  if (from <= 0) return next;
  for (let i = from; i < to && i < 64; i++) {
    const src = next[i % from];
    next[i] = { notes: (src?.notes ?? []).map((n) => ({ ...n })) };
  }
  return next;
}

export function generatePattern(opts: {
  role: string;
  genre: string;
  root: number;
  scale: ScaleId;
  length: number;
  density: number;
  seed: number;
}): Step[] {
  const rng = mulberry32(opts.seed || 1);
  const steps = emptySteps();
  const scale = (opts.scale === "custom" ? SCALES.major : SCALES[opts.scale]) ?? SCALES.minor;
  const length = Math.max(1, Math.min(64, opts.length));
  for (let i = 0; i < length; i++) {
    if (rng() > opts.density) continue;
    const degree = scale[Math.floor(rng() * scale.length)] ?? 0;
    steps[i] = { notes: [{ pitch: Math.max(0, Math.min(127, opts.root + degree)), vel: 100, len: 1 }] };
  }
  return steps;
}

export type RotaryStep = { on: boolean; pitch: number; vel: number };

const ROTARY_PHRASE: RotaryStep[] = [
  { on: true, pitch: 48, vel: 112 },
  { on: false, pitch: 48, vel: 76 },
  { on: true, pitch: 55, vel: 96 },
  { on: false, pitch: 55, vel: 70 },
  { on: true, pitch: 52, vel: 104 },
  { on: false, pitch: 52, vel: 70 },
  { on: true, pitch: 55, vel: 90 },
  { on: true, pitch: 60, vel: 108 },
  { on: true, pitch: 48, vel: 116 },
  { on: false, pitch: 48, vel: 70 },
  { on: true, pitch: 57, vel: 100 },
  { on: false, pitch: 57, vel: 70 },
  { on: true, pitch: 55, vel: 96 },
  { on: true, pitch: 52, vel: 88 },
  { on: false, pitch: 50, vel: 70 },
  { on: true, pitch: 48, vel: 110 },
];

export function defaultRotary(): RotaryStep[] {
  return ROTARY_PHRASE.map((step) => ({ ...step }));
}
