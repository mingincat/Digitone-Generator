export type OpId = "a" | "b1" | "b2" | "c";

export type AlgoDef = {
  n: number;
  name: string;
  summary: string;
  feedback: OpId;
  mods: [OpId, OpId][];
  x: { op: OpId; env: boolean }[];
  y: { op: OpId; env: boolean }[];
};

/** Routings follow the Digitone manual (X/Y carriers, one feedback op)
 *  plus the Digitone Notebook and published Elektronauts breakdowns.
 *  The algorithm NUMBER sent to the machine is the hardware index.
 *  The diagram is the audition model of that routing.
 */
export const ALGORITHMS: AlgoDef[] = [
  {
    n: 1,
    name: "Branch",
    summary:
      "A and B1 both modulate C. B2 modulates B1, and B1 is also a carrier. Feedback sits on A. The init sound is flute-like.",
    feedback: "a",
    mods: [
      ["a", "c"],
      ["b1", "c"],
      ["b2", "b1"],
    ],
    x: [{ op: "c", env: false }],
    y: [{ op: "b1", env: false }],
  },
  {
    n: 2,
    name: "Twin stacks",
    summary:
      "Two separate two-operator stacks. A modulates C into X. B2 modulates B1 into Y, with feedback on B2. Crossfade two timbres.",
    feedback: "b2",
    mods: [
      ["a", "c"],
      ["b2", "b1"],
    ],
    x: [{ op: "c", env: false }],
    y: [{ op: "b1", env: false }],
  },
  {
    n: 3,
    name: "Root",
    summary:
      "A modulates C, B1 and B2 at once, so one modulator colors every operator. Useful when you want stacked timbres rather than a deep cascade.",
    feedback: "a",
    mods: [
      ["a", "c"],
      ["a", "b1"],
      ["a", "b2"],
    ],
    x: [{ op: "c", env: false }],
    y: [
      { op: "b1", env: true },
      { op: "b2", env: true },
    ],
  },
  {
    n: 4,
    name: "Full stack",
    summary:
      "B2 into B1 into A into C. Each modulator is only heard through the operator below it. The longest harmonic chain — Reese, growl, FM kick pitch.",
    feedback: "b2",
    mods: [
      ["b2", "b1"],
      ["b1", "a"],
      ["a", "c"],
    ],
    x: [{ op: "c", env: false }],
    y: [{ op: "a", env: true }],
  },
  {
    n: 5,
    name: "Stack + carrier",
    summary:
      "A three-operator stack on X (B2 → B1 → C) beside a plain carrier A on Y. Mix pulls a clean fundamental back under a complex tone.",
    feedback: "b2",
    mods: [
      ["b2", "b1"],
      ["b1", "c"],
    ],
    x: [{ op: "c", env: false }],
    y: [{ op: "a", env: true }],
  },
  {
    n: 6,
    name: "Shared modulators",
    summary:
      "A and B2 each modulate both carriers, C and B1. One gesture changes both outputs. Feedback is on A.",
    feedback: "a",
    mods: [
      ["a", "c"],
      ["b2", "c"],
      ["a", "b1"],
      ["b2", "b1"],
    ],
    x: [{ op: "c", env: false }],
    y: [{ op: "b1", env: false }],
  },
  {
    n: 7,
    name: "Summed pairs",
    summary:
      "A modulates C and is also summed with it at X. B2 modulates B1 and both sum at Y. Carriers and modulators occupy the same mix.",
    feedback: "a",
    mods: [
      ["a", "c"],
      ["b2", "b1"],
    ],
    x: [
      { op: "c", env: false },
      { op: "a", env: true },
    ],
    y: [
      { op: "b1", env: true },
      { op: "b2", env: true },
    ],
  },
  {
    n: 8,
    name: "Additive",
    summary:
      "Closest to four carriers. Little cascading modulation, so integer ratios read as drawbars. The organ, the chord, the clean layer.",
    feedback: "a",
    mods: [],
    x: [
      { op: "c", env: false },
      { op: "a", env: true },
    ],
    y: [
      { op: "b1", env: false },
      { op: "b2", env: true },
    ],
  },
];

export function algoByIndex(index: number): AlgoDef {
  return ALGORITHMS[Math.max(0, Math.min(7, index))] ?? ALGORITHMS[0]!;
}
