import { useRef, useState } from "react";
import { useCarrier } from "@/lib/digitone/store";
import {
  degreesFor,
  euclid,
  mulberry32,
  noteName,
  randomScalePitch,
  scalePitches,
  type RotaryStep,
} from "@/lib/digitone/pattern";
import { cn } from "@/lib/cn";

const DIVS = [
  { label: "1/32", mul: 0.5 },
  { label: "1/16", mul: 1 },
  { label: "1/8", mul: 2 },
  { label: "1/4", mul: 4 },
  { label: "1/2", mul: 8 },
];

function bandFor(root: number, degrees: number[]) {
  const lo = Math.max(0, root - 12);
  const hi = Math.min(127, root + 24);
  const band = scalePitches(root, degrees).filter((pitch) => pitch >= lo && pitch <= hi);
  if (band.length >= 2) return band;
  return scalePitches(root, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]).filter((pitch) => pitch >= lo && pitch <= hi);
}

function nearestIndex(pitch: number, pitches: number[]) {
  let idx = 0;
  let err = Infinity;
  pitches.forEach((p, i) => {
    const d = Math.abs(p - pitch);
    if (d < err) {
      err = d;
      idx = i;
    }
  });
  return idx;
}

function angleFor(pitch: number, pitches: number[]) {
  if (pitches.length < 2) return 0;
  const t = nearestIndex(pitch, pitches) / (pitches.length - 1);
  return -135 + t * 270;
}

function Dial({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}) {
  const drag = useRef<{ y: number; v: number } | null>(null);
  const norm = (value - min) / (max - min || 1);
  const angle = -135 + Math.max(0, Math.min(1, norm)) * 270;
  return (
    <div className="flex flex-col items-center gap-0.5">
      <div
        role="slider"
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        tabIndex={0}
        onPointerDown={(e) => {
          (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          drag.current = { y: e.clientY, v: value };
        }}
        onPointerMove={(e) => {
          if (!drag.current || e.buttons !== 1) return;
          const next = drag.current.v + (drag.current.y - e.clientY) / 3;
          onChange(Math.max(min, Math.min(max, Math.round(next))));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowRight") onChange(Math.min(max, value + 1));
          if (e.key === "ArrowDown" || e.key === "ArrowLeft") onChange(Math.max(min, value - 1));
        }}
        className="relative size-9 touch-none"
      >
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background: "radial-gradient(circle at 50% 32%, #6a3038 0%, #2a1216 55%, #10080a 80%)",
            boxShadow: "0 2px 0 #1a0608, inset 0 1px 0 rgba(255,210,210,0.25)",
          }}
        >
          <div className="absolute inset-0" style={{ transform: `rotate(${angle}deg)` }}>
            <span className="absolute top-[12%] left-1/2 h-[28%] w-[2px] -translate-x-1/2 rounded-full bg-[#f0d0d4]" />
          </div>
        </div>
      </div>
      <span className="font-mono text-[9px] tracking-wide text-[#c9a0a6] uppercase">{label}</span>
      <span className="font-mono text-[10px] text-fg tabular-nums">{value}</span>
    </div>
  );
}

export function Rotary() {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(0);
  const playing = useCarrier((s) => s.rotaryPlaying);
  const head = useCarrier((s) => s.rotaryHead);
  const steps = useCarrier((s) => s.rotary);
  const root = useCarrier((s) => s.root);
  const scale = useCarrier((s) => s.scale);
  const customDegrees = useCarrier((s) => s.customDegrees);
  const division = useCarrier((s) => s.rotaryDivision);
  const gate = useCarrier((s) => s.rotaryGate);
  const oct = useCarrier((s) => s.rotaryOct);
  const prob = useCarrier((s) => s.rotaryProb);
  const set = useCarrier((s) => s.set);
  const [pulses, setPulses] = useState(() => steps.filter((step) => step.on).length);

  const degrees = degreesFor(scale, customDegrees);
  const pitches = bandFor(root, degrees);
  const shown = playing ? head : selected;
  const shownStep = steps[shown] ?? steps[0];

  const drag = useRef<{ index: number; y: number; idx: number; moved: boolean } | null>(null);

  const write = (index: number, patch: Partial<RotaryStep>) => {
    const rotary = useCarrier.getState().rotary.map((step, i) => (i === index ? { ...step, ...patch } : step));
    set({ rotary });
  };

  const togglePlay = () => set({ rotaryPlaying: !useCarrier.getState().rotaryPlaying });

  const onDown = (index: number, e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const step = useCarrier.getState().rotary[index];
    setSelected(index);
    drag.current = {
      index,
      y: e.clientY,
      idx: nearestIndex(step?.pitch ?? root, pitches),
      moved: false,
    };
  };

  const onMove = (e: React.PointerEvent) => {
    const g = drag.current;
    if (!g || e.buttons !== 1 || pitches.length < 2) return;
    const delta = Math.round((g.y - e.clientY) / 8);
    if (delta !== 0) g.moved = true;
    const next = pitches[Math.max(0, Math.min(pitches.length - 1, g.idx + delta))];
    if (next == null) return;
    write(g.index, { pitch: next, on: true });
  };

  const onUp = () => {
    const g = drag.current;
    drag.current = null;
    if (!g || g.moved) return;
    const step = useCarrier.getState().rotary[g.index];
    if (!step) return;
    write(g.index, { on: !step.on });
    setPulses(useCarrier.getState().rotary.filter((item) => item.on).length);
  };

  const applyPulses = (n: number) => {
    const count = Math.max(0, Math.min(16, n));
    setPulses(count);
    const mask = euclid(count, 16);
    const rotary = useCarrier.getState().rotary.map((step, i) => ({ ...step, on: !!mask[i] }));
    set({ rotary });
  };

  const randomise = () => {
    const s = useCarrier.getState();
    const rel = degreesFor(s.scale, s.customDegrees);
    const rng = mulberry32((Date.now() ^ (s.seed * 997)) >>> 0);
    const count = Math.max(1, pulses);
    const mask = euclid(count, 16);
    const rotary = Array.from({ length: 16 }, (_, i) => ({
      on: !!mask[i],
      pitch: randomScalePitch(s.root, rel, rng),
      vel: 72 + Math.floor(rng() * 48),
    }));
    set({ rotary });
  };

  const rotate = () => {
    const rotary = useCarrier.getState().rotary;
    const first = rotary[0];
    if (!first) return;
    set({ rotary: [...rotary.slice(1), first] });
  };

  const clear = () => {
    setPulses(0);
    set({ rotary: useCarrier.getState().rotary.map((step) => ({ ...step, on: false })) });
  };

  const sweep = (head % 16) * 22.5;

  return (
    <section
      data-rotary-seq
      className={cn("flex shrink-0 flex-col border-t border-[#4a242c] bg-[#0c0909] text-fg", open && "max-h-[48vh] min-h-0")}
    >
      <div className="flex h-10 items-center gap-2 px-3">
        <button type="button" onClick={() => setOpen((v) => !v)} className="font-mono text-xs tracking-[0.22em] text-[#e7b4bc] uppercase">
          Rotary
        </button>
        <button
          type="button"
          aria-label={playing ? "Stop rotary" : "Play rotary"}
          onClick={togglePlay}
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded border text-xs",
            playing ? "border-[#6e2430] bg-[#6e2430] text-white" : "border-[#3a2428] bg-black text-fg",
          )}
        >
          {playing ? "■" : "▶"}
        </button>
        <span className="min-w-0 flex-1 font-mono text-xs text-muted tabular-nums">16</span>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="h-7 rounded border border-[#3a2428] bg-black px-2 font-mono text-[10px] tracking-widest text-[#e7b4bc] uppercase"
        >
          {open ? "Hide" : "Open"}
        </button>
      </div>
      {open ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:justify-center">
            <div className="relative aspect-square w-full max-w-64 shrink-0 select-none">
              <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
                <circle cx="50" cy="50" r="48" fill="#10080a" stroke="#3a2428" strokeWidth="0.6" />
                <circle cx="50" cy="50" r="36" fill="none" stroke="#2a161a" strokeWidth="8" />
                <circle cx="50" cy="50" r="36" fill="none" stroke="#4a242c" strokeWidth="0.4" />
                {Array.from({ length: 16 }, (_, i) => {
                  const a = ((i + 0.5) / 16) * Math.PI * 2 - Math.PI / 2;
                  return (
                    <line
                      key={i}
                      x1={50 + Math.cos(a) * 32}
                      y1={50 + Math.sin(a) * 32}
                      x2={50 + Math.cos(a) * 40}
                      y2={50 + Math.sin(a) * 40}
                      stroke="#5a3038"
                      strokeWidth="0.4"
                    />
                  );
                })}
                <line
                  x1="50"
                  y1="28"
                  x2="50"
                  y2="16"
                  stroke={playing ? "#f0d0d4" : "#6a4048"}
                  strokeWidth="0.9"
                  strokeLinecap="round"
                  transform={`rotate(${sweep} 50 50)`}
                />
                <circle cx="50" cy="50" r="14" fill="#0c0909" stroke="#4a242c" strokeWidth="0.5" />
              </svg>
              {steps.map((step, i) => {
                const theta = (i / 16) * Math.PI * 2 - Math.PI / 2;
                const x = 50 + Math.cos(theta) * 36;
                const y = 50 + Math.sin(theta) * 36;
                const live = playing && head === i;
                const angle = angleFor(step.pitch, pitches);
                return (
                  <button
                    key={i}
                    type="button"
                    data-rotary={i}
                    aria-label={`Step ${i + 1} ${step.on ? noteName(step.pitch) : "off"}`}
                    aria-pressed={step.on}
                    onPointerDown={(e) => onDown(i, e)}
                    onPointerMove={onMove}
                    onPointerUp={onUp}
                    onPointerCancel={onUp}
                    className="absolute size-8 -translate-x-1/2 -translate-y-1/2 touch-none"
                    style={{ left: `${x}%`, top: `${y}%` }}
                  >
                    <span
                      className={cn("absolute inset-0 rounded-full", live && "ring-2 ring-[#f0d0d4]", selected === i && !live && "ring-1 ring-[#e7a0a8]")}
                      style={{
                        background: step.on
                          ? "radial-gradient(circle at 50% 32%, #6a3038 0%, #2a1216 55%, #10080a 80%)"
                          : "radial-gradient(circle at 50% 32%, #2a2224 0%, #141012 60%, #0a0808 80%)",
                        boxShadow: "0 2px 0 #1a0608, inset 0 1px 0 rgba(255,210,210,0.22)",
                      }}
                    >
                      <span className="absolute inset-0" style={{ transform: `rotate(${angle}deg)` }}>
                        <span className={cn("absolute top-[12%] left-1/2 h-[28%] w-[2px] -translate-x-1/2 rounded-full", step.on ? "bg-[#f0d0d4]" : "bg-[#5a4044]")} />
                      </span>
                      <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 font-mono text-[8px] leading-none text-[#c9a0a6]">{i + 1}</span>
                    </span>
                  </button>
                );
              })}
              <div className="pointer-events-none absolute top-1/2 left-1/2 flex w-16 -translate-x-1/2 -translate-y-1/2 flex-col items-center">
                <span className={cn("font-mono text-lg leading-none tabular-nums", shownStep?.on ? "text-[#f0d0d4]" : "text-[#6a5458]")}>
                  {shownStep ? noteName(shownStep.pitch + oct * 12) : "—"}
                </span>
                <span className="mt-1 font-mono text-[9px] tracking-widest text-[#c9a0a6] uppercase">
                  {String(shown + 1).padStart(2, "0")}
                  {shownStep?.on ? "" : " rest"}
                </span>
              </div>
            </div>

            <div className="flex max-w-full flex-col gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={randomise} className="h-8 rounded border border-[#3a2428] bg-black px-3 text-xs">
                  Rnd
                </button>
                <button type="button" onClick={rotate} className="h-8 rounded border border-[#3a2428] bg-black px-3 text-xs">
                  Rotate
                </button>
                <button type="button" onClick={clear} className="h-8 rounded border border-[#3a2428] bg-black px-3 text-xs">
                  Clear
                </button>
                <label className="flex items-center gap-1 font-mono text-[10px] tracking-widest text-[#c9a0a6] uppercase">
                  Div
                  <select
                    value={division}
                    onChange={(e) => set({ rotaryDivision: Number(e.target.value) })}
                    className="h-7 rounded border border-[#3a2428] bg-black px-1 text-xs text-fg"
                  >
                    {DIVS.map((item) => (
                      <option key={item.label} value={item.mul}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-1 font-mono text-[10px] tracking-widest text-[#c9a0a6] uppercase">
                  Gate
                  <input
                    type="number"
                    min={1}
                    max={16}
                    value={gate}
                    onChange={(e) => set({ rotaryGate: Math.max(1, Math.min(16, Number(e.target.value) || 1)) })}
                    className="h-7 w-12 rounded border border-[#3a2428] bg-black text-center text-xs text-fg"
                  />
                </label>
                <label className="flex items-center gap-1 font-mono text-[10px] tracking-widest text-[#c9a0a6] uppercase">
                  Oct
                  <input
                    type="number"
                    min={-3}
                    max={3}
                    value={oct}
                    onChange={(e) => set({ rotaryOct: Math.max(-3, Math.min(3, Number(e.target.value) || 0)) })}
                    className="h-7 w-12 rounded border border-[#3a2428] bg-black text-center text-xs text-fg"
                  />
                </label>
                <label className="flex items-center gap-1 font-mono text-[10px] tracking-widest text-[#c9a0a6] uppercase">
                  Prob
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={prob}
                    onChange={(e) => set({ rotaryProb: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
                    className="h-7 w-14 rounded border border-[#3a2428] bg-black text-center text-xs text-fg"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <Dial label="Euclid" value={pulses} min={0} max={16} onChange={applyPulses} />
                <Dial
                  label="Vel"
                  value={steps[selected]?.vel ?? 100}
                  min={1}
                  max={127}
                  onChange={(vel) => write(selected, { vel })}
                />
                <p className="max-w-56 pb-1 font-mono text-[10px] leading-snug text-[#8a7074]">
                  Drag a knob to set the note. Tap it to rest. The ring follows the key on the step sequencer.
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
