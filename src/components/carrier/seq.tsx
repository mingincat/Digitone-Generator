import { useRef, useState } from "react";
import { useCarrier } from "@/lib/digitone/store";
import {
  SCALE_OPTIONS,
  cloneSteps,
  degreesFor,
  euclid,
  nearestPitch,
  noteName,
  pitchClassName,
  randomScalePitch,
  scalePitches,
  type Step,
} from "@/lib/digitone/pattern";
import { cn } from "@/lib/cn";

const DIVS = [
  { label: "1/32", mul: 0.5 },
  { label: "1/16", mul: 1 },
  { label: "1/8", mul: 2 },
  { label: "1/4", mul: 4 },
  { label: "1/2", mul: 8 },
];

const BLACK = new Set([1, 3, 6, 8, 10]);

function hitIndex(x: number, y: number, attr: "data-step" | "data-vel", rowAttr: string) {
  const pick = (px: number, py: number) => {
    const node = document.elementFromPoint(px, py)?.closest(`[${attr}]`);
    if (!(node instanceof HTMLElement)) return null;
    const n = Number(node.getAttribute(attr));
    if (!Number.isFinite(n)) return null;
    return { index: n, el: node };
  };
  const direct = pick(x, y);
  if (direct) return direct;
  const row = document.querySelector(`[${rowAttr}]`);
  if (!(row instanceof HTMLElement)) return null;
  const rect = row.getBoundingClientRect();
  const py = Math.min(rect.bottom - 1, Math.max(rect.top + 1, y));
  const px = Math.min(rect.right - 1, Math.max(rect.left + 1, x));
  return pick(px, py);
}

function rangeOf(sel: [number, number] | null, fallback: number): [number, number] {
  if (!sel) return [0, Math.max(0, fallback - 1)];
  return [Math.min(sel[0], sel[1]), Math.max(sel[0], sel[1])];
}

function Dial({
  label,
  value,
  min,
  max,
  onStart,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onStart?: () => void;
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
          onStart?.();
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

export function Seq() {
  const [open, setOpen] = useState(false);
  const [sel, setSel] = useState<[number, number] | null>(null);
  const [mode, setMode] = useState<"edit" | "fill">("edit");
  const [rndV, setRndV] = useState(40);
  const [octPct, setOctPct] = useState(25);
  const [mutePct, setMutePct] = useState(25);
  const [notesPct, setNotesPct] = useState(50);
  const [vel, setVel] = useState(100);
  const [vSteps, setVSteps] = useState(16);
  const [euclidN, setEuclidN] = useState(0);
  const [rotate, setRotate] = useState(0);
  const [canUndo, setCanUndo] = useState(false);

  const playing = useCarrier((s) => s.playing);
  const playhead = useCarrier((s) => s.playhead);
  const length = useCarrier((s) => s.length);
  const steps = useCarrier((s) => s.steps);
  const root = useCarrier((s) => s.root);
  const scale = useCarrier((s) => s.scale);
  const customDegrees = useCarrier((s) => s.customDegrees);
  const prob = useCarrier((s) => s.prob);
  const division = useCarrier((s) => s.division);
  const oct = useCarrier((s) => s.oct);
  const gate = useCarrier((s) => s.gate);
  const set = useCarrier((s) => s.set);
  const rollPattern = useCarrier((s) => s.rollPattern);

  const hist = useRef<Step[][]>([]);
  const base = useRef<Step[] | null>(null);
  const rotStart = useRef(0);
  const velNow = useRef(vel);
  velNow.current = vel;
  const gesture = useRef<
    | {
        kind: "step";
        mode: "pending" | "paint" | "pitch";
        index: number;
        originX: number;
        originY: number;
        originPitch: number;
        added: boolean;
      }
    | { kind: "vel"; mode: "vel" | "select"; index: number; last: number }
    | null
  >(null);

  const degrees = degreesFor(scale, customDegrees);
  const rootPc = ((root % 12) + 12) % 12;

  const remember = () => {
    hist.current.push(cloneSteps(useCarrier.getState().steps));
    if (hist.current.length > 30) hist.current.shift();
    setCanUndo(true);
  };

  const write = (next: Step[]) => set({ steps: next });

  const begin = () => {
    remember();
    base.current = cloneSteps(useCarrier.getState().steps);
  };

  const putNote = (list: Step[], index: number, pitch: number, velocity = velNow.current) => {
    const step = list[index];
    if (!step) return;
    list[index] = {
      ...step,
      notes: [{ pitch: Math.max(0, Math.min(127, pitch)), vel: Math.max(1, Math.min(127, velocity)), len: useCarrier.getState().gate || 1 }],
    };
  };

  const paintRange = (from: number, to: number, pitch: number) => {
    const list = cloneSteps(useCarrier.getState().steps);
    const lo = Math.max(0, Math.min(from, to));
    const hi = Math.min(63, Math.max(from, to));
    for (let i = lo; i <= hi; i++) putNote(list, i, pitch, list[i]?.notes[0]?.vel || velNow.current);
    write(list);
  };

  const onStepDown = (index: number, e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const s = useCarrier.getState();
    const deg = degreesFor(s.scale, s.customDegrees);
    const existing = s.steps[index]?.notes[0];
    remember();
    let pitch: number;
    let added = false;
    if (!existing) {
      pitch = nearestPitch(s.root, s.root, deg);
      const list = cloneSteps(s.steps);
      putNote(list, index, pitch);
      write(list);
      added = true;
    } else {
      pitch = existing.pitch;
    }
    gesture.current = {
      kind: "step",
      mode: "pending",
      index,
      originX: e.clientX,
      originY: e.clientY,
      originPitch: pitch,
      added,
    };
  };

  const onStepMove = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || g.kind !== "step" || e.buttons !== 1) return;
    const dx = e.clientX - g.originX;
    const dy = e.clientY - g.originY;
    if (g.mode === "pending") {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      g.mode = Math.abs(dx) >= Math.abs(dy) ? "paint" : "pitch";
    }
    if (g.mode === "paint") {
      const at = hitIndex(e.clientX, e.clientY, "data-step", "data-step-grid");
      if (!at) return;
      paintRange(g.index, at.index, g.originPitch);
      return;
    }
    const s = useCarrier.getState();
    const deg = degreesFor(s.scale, s.customDegrees);
    const pitches = scalePitches(s.root, deg);
    const origin = nearestPitch(g.originPitch, s.root, deg);
    let at = pitches.indexOf(origin);
    if (at < 0) at = 0;
    const next = pitches[Math.max(0, Math.min(pitches.length - 1, at - Math.round(dy / 8)))] ?? origin;
    const list = cloneSteps(s.steps);
    putNote(list, g.index, next, list[g.index]?.notes[0]?.vel || velNow.current);
    write(list);
  };

  const onStepUp = () => {
    const g = gesture.current;
    if (g?.kind === "step" && g.mode === "pending" && !g.added) {
      const list = cloneSteps(useCarrier.getState().steps);
      if (list[g.index]) list[g.index] = { ...list[g.index], notes: [] };
      write(list);
    }
    gesture.current = null;
  };

  const setVelAt = (index: number, clientY: number) => {
    const row = document.querySelector("[data-vel-row]");
    const rect = row?.getBoundingClientRect();
    const height = Math.max(1, rect?.height ?? 40);
    const top = rect?.top ?? 0;
    const t = 1 - (clientY - top) / height;
    const value = Math.max(0, Math.min(127, Math.round(t * 127)));
    const s = useCarrier.getState();
    const list = cloneSteps(s.steps);
    const step = list[index];
    if (!step) return value;
    if (value <= 0) list[index] = { ...step, notes: [] };
    else if (!step.notes.length) putNote(list, index, nearestPitch(s.root, s.root, degreesFor(s.scale, s.customDegrees)), value);
    else list[index] = { ...step, notes: step.notes.map((n) => ({ ...n, vel: value })) };
    write(list);
    return value;
  };

  const onVelDown = (index: number, e: React.PointerEvent) => {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (e.ctrlKey || e.metaKey) {
      setSel([index, index]);
      gesture.current = { kind: "vel", mode: "select", index, last: index };
      return;
    }
    begin();
    setSel(null);
    gesture.current = { kind: "vel", mode: "vel", index, last: index };
    setVelAt(index, e.clientY);
  };

  const onVelMove = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || g.kind !== "vel" || e.buttons !== 1) return;
    const hit = hitIndex(e.clientX, e.clientY, "data-vel", "data-vel-row");
    const index = hit?.index ?? g.last;
    if (g.mode === "select") {
      setSel([g.index, index]);
      g.last = index;
      return;
    }
    const lo = Math.min(g.last, index);
    const hi = Math.max(g.last, index);
    for (let i = lo; i <= hi; i++) setVelAt(i, e.clientY);
    g.last = index;
  };

  const onVelUp = () => {
    gesture.current = null;
  };

  const selected = () => rangeOf(sel, vSteps);

  const randomizeVel = () => {
    const [lo, hi] = selected();
    const s = useCarrier.getState();
    const list = cloneSteps(s.steps);
    const span = Math.max(1, Math.round((rndV / 100) * 127));
    for (let i = lo; i <= hi && i < list.length; i++) {
      const note = list[i]?.notes[0];
      if (!note) continue;
      const next = rndV >= 100 ? 1 + Math.floor(Math.random() * 127) : note.vel + Math.floor((Math.random() * 2 - 1) * span);
      list[i] = { ...list[i], notes: [{ ...note, vel: Math.max(1, Math.min(127, next)) }] };
    }
    remember();
    write(list);
  };

  const ramp = () => {
    const [lo, hi] = selected();
    const s = useCarrier.getState();
    const list = cloneSteps(s.steps);
    const start = list[lo]?.notes[0]?.vel ?? 24;
    let end = list[hi]?.notes[0]?.vel ?? velNow.current;
    if (start === end) end = Math.min(127, start + 80);
    const deg = degreesFor(s.scale, s.customDegrees);
    const span = Math.max(1, hi - lo);
    for (let i = lo; i <= hi && i < list.length; i++) {
      const value = Math.round(start + ((end - start) * (i - lo)) / span);
      if (!list[i]?.notes.length) putNote(list, i, nearestPitch(s.root, s.root, deg), value);
      else list[i] = { ...list[i], notes: list[i]!.notes.map((n) => ({ ...n, vel: Math.max(1, Math.min(127, value)) })) };
    }
    remember();
    write(list);
  };

  const randomOctaves = () => {
    const s = useCarrier.getState();
    const list = cloneSteps(s.steps);
    const on = list.map((step, i) => (i < s.length && step.notes.length ? i : -1)).filter((i) => i >= 0);
    const count = Math.round((on.length * octPct) / 100);
    for (let n = on.length - 1; n > 0; n--) {
      const j = Math.floor(Math.random() * (n + 1));
      [on[n], on[j]] = [on[j]!, on[n]!];
    }
    for (const i of on.slice(0, count)) {
      const note = list[i]!.notes[0]!;
      const jump = (Math.random() < 0.5 ? -1 : 1) * (Math.random() < 0.75 ? 12 : 24);
      list[i] = { ...list[i], notes: [{ ...note, pitch: Math.max(0, Math.min(127, note.pitch + jump)) }] };
    }
    remember();
    write(list);
  };

  const applyMutes = () => {
    const s = useCarrier.getState();
    const list = cloneSteps(s.steps);
    for (let i = 0; i < s.length; i++) if (list[i]) list[i] = { ...list[i], mute: false };
    const idx = Array.from({ length: s.length }, (_, i) => i);
    for (let n = idx.length - 1; n > 0; n--) {
      const j = Math.floor(Math.random() * (n + 1));
      [idx[n], idx[j]] = [idx[j]!, idx[n]!];
    }
    const count = Math.round((s.length * mutePct) / 100);
    for (const i of idx.slice(0, count)) if (list[i]) list[i] = { ...list[i], mute: true };
    remember();
    write(list);
  };

  const applyNotes = () => {
    const s = useCarrier.getState();
    const deg = degreesFor(s.scale, s.customDegrees);
    const rng = () => Math.random();
    const list = cloneSteps(s.steps);
    if (mode === "fill") {
      for (let i = 0; i < list.length; i++) list[i] = { ...list[i], mute: false, notes: [] };
      for (let i = 0; i < s.length; i++) {
        if (rng() * 100 >= notesPct) continue;
        putNote(list, i, randomScalePitch(s.root, deg, rng), 40 + Math.floor(rng() * 80));
      }
    } else {
      const on = list.map((step, i) => (i < s.length && step.notes.length ? i : -1)).filter((i) => i >= 0);
      const count = Math.round((on.length * notesPct) / 100);
      for (let n = on.length - 1; n > 0; n--) {
        const j = Math.floor(Math.random() * (n + 1));
        [on[n], on[j]] = [on[j]!, on[n]!];
      }
      for (const i of on.slice(0, count)) {
        const note = list[i]!.notes[0]!;
        list[i] = { ...list[i], notes: [{ ...note, pitch: randomScalePitch(s.root, deg, rng) }] };
      }
    }
    remember();
    write(list);
  };

  const applyEuclid = (pulses: number) => {
    setEuclidN(pulses);
    const from = base.current ?? useCarrier.getState().steps;
    const s = useCarrier.getState();
    const hits = euclid(pulses, s.length);
    const list = cloneSteps(from);
    const deg = degreesFor(s.scale, s.customDegrees);
    for (let i = 0; i < s.length; i++) {
      if (!list[i]) continue;
      if (hits[i]) {
        if (!list[i]!.notes.length) putNote(list, i, nearestPitch(s.root, s.root, deg));
      } else list[i] = { ...list[i], notes: [] };
    }
    write(list);
  };

  const applyRotate = (next: number) => {
    setRotate(next);
    const from = base.current ?? useCarrier.getState().steps;
    const len = Math.max(1, useCarrier.getState().length);
    const delta = next - rotStart.current;
    const list = cloneSteps(from);
    const head = list.slice(0, len);
    for (let j = 0; j < len; j++) list[j] = head[((j - delta) % len + len) % len]!;
    write(list);
  };

  const applyVelKnob = (value: number) => {
    setVel(value);
    const from = base.current;
    if (!from) return;
    const [lo, hi] = rangeOf(sel, vSteps);
    const list = cloneSteps(from);
    for (let i = lo; i <= hi && i < list.length; i++) {
      if (!list[i]?.notes.length) continue;
      list[i] = { ...list[i], notes: list[i]!.notes.map((n) => ({ ...n, vel: value })) };
    }
    write(list);
  };

  const duplicate = () => {
    const s = useCarrier.getState();
    const list = cloneSteps(s.steps);
    const next = Math.min(64, s.length * 2);
    if (s.length >= 64) {
      for (let i = 0; i < 32; i++) list[32 + i] = cloneSteps([list[i]!])[0]!;
      remember();
      write(list);
      return;
    }
    for (let i = 0; i < s.length && s.length + i < next; i++) list[s.length + i] = cloneSteps([list[i]!])[0]!;
    remember();
    set({ steps: list, length: next });
    setVSteps(next);
  };

  const undo = () => {
    const prev = hist.current.pop();
    setCanUndo(hist.current.length > 0);
    if (prev) write(prev);
  };

  const clear = () => {
    remember();
    write(cloneSteps(Array.from({ length: 64 }, () => ({ notes: [] }))));
  };

  const toggle = () => setOpen((v) => !v);

  return (
    <section
      className={cn(
        "flex shrink-0 flex-col border-t border-[#4a242c] bg-[#0c0909] text-fg",
        open && "max-h-[42vh] min-h-0",
      )}
    >
      <div className="flex h-10 cursor-pointer items-center gap-2 px-3" onClick={toggle}>
        <span className="font-mono text-xs tracking-[0.22em] text-[#e7b4bc] uppercase">Seq</span>
        <button
          type="button"
          aria-label={playing ? "Stop" : "Play"}
          onClick={(e) => {
            e.stopPropagation();
            set({ playing: !playing });
          }}
          className={cn(
            "flex h-7 w-7 items-center justify-center rounded border text-xs",
            playing ? "border-[#6e2430] bg-[#6e2430] text-white" : "border-[#3a2428] bg-black text-fg",
          )}
        >
          {playing ? "■" : "▶"}
        </button>
        <span className="min-w-0 flex-1 font-mono text-xs text-muted tabular-nums">{length}</span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            rollPattern();
          }}
          className="h-7 rounded border border-[#3a2428] bg-black px-2 font-mono text-[10px] tracking-widest text-[#e7b4bc] uppercase"
        >
          Gen
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggle();
          }}
          className="h-7 rounded border border-[#3a2428] bg-black px-2 font-mono text-[10px] tracking-widest text-[#e7b4bc] uppercase"
        >
          {open ? "Hide" : "Open"}
        </button>
      </div>
      {open ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <label className="flex items-center gap-1 font-mono text-[10px] tracking-widest text-[#c9a0a6] uppercase">
              Steps
              <input
                type="number"
                min={1}
                max={64}
                value={length}
                onChange={(e) => {
                  const n = Math.max(1, Math.min(64, Number(e.target.value) || 1));
                  set({ length: n });
                  setVSteps(n);
                }}
                className="h-7 w-12 rounded border border-[#3a2428] bg-black text-center text-xs text-fg"
              />
            </label>
            <label className="flex items-center gap-1 font-mono text-[10px] tracking-widest text-[#c9a0a6] uppercase">
              Length
              <input
                type="number"
                min={1}
                max={16}
                value={gate}
                onChange={(e) => set({ gate: Math.max(1, Math.min(16, Number(e.target.value) || 1)) })}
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
                onChange={(e) => set({ prob: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
                className="h-7 w-12 rounded border border-[#3a2428] bg-black text-center text-xs text-fg"
              />
            </label>
            <label className="flex items-center gap-1 font-mono text-[10px] tracking-widest text-[#c9a0a6] uppercase">
              Div
              <select
                value={division}
                onChange={(e) => set({ division: Number(e.target.value) })}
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
              Oct
              <input
                type="number"
                min={-3}
                max={3}
                value={oct}
                onChange={(e) => set({ oct: Math.max(-3, Math.min(3, Number(e.target.value) || 0)) })}
                className="h-7 w-12 rounded border border-[#3a2428] bg-black text-center text-xs text-fg"
              />
            </label>
            <button type="button" onClick={duplicate} className="h-7 rounded border border-[#3a2428] bg-black px-2 text-xs text-fg">
              Dup
            </button>
            <label className="flex items-center gap-1 font-mono text-[10px] tracking-widest text-[#c9a0a6] uppercase">
              Scale
              <select
                value={scale}
                onChange={(e) => set({ scale: e.target.value as typeof scale })}
                className="h-7 rounded border border-[#3a2428] bg-black px-1 text-xs text-fg"
              >
                {SCALE_OPTIONS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1 font-mono text-[10px] tracking-widest text-[#c9a0a6] uppercase">
              Key
              <select
                value={rootPc}
                onChange={(e) => set({ root: 48 + Number(e.target.value) })}
                className="h-7 rounded border border-[#3a2428] bg-black px-1 text-xs text-fg"
              >
                {Array.from({ length: 12 }, (_, pc) => (
                  <option key={pc} value={pc}>
                    {pitchClassName(pc)}3
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-end gap-px">
              {Array.from({ length: 12 }, (_, pc) => {
                const lit = degrees.includes((pc - rootPc + 12) % 12);
                return (
                  <button
                    key={pc}
                    type="button"
                    aria-label={pitchClassName(pc)}
                    onClick={() => {
                      const rel = (pc - rootPc + 12) % 12;
                      const next = new Set(degrees);
                      if (next.has(rel)) next.delete(rel);
                      else next.add(rel);
                      if (!next.size) next.add(0);
                      set({ scale: "custom", customDegrees: [...next].sort((a, b) => a - b) });
                    }}
                    className={cn(
                      "w-4 rounded-sm font-mono text-[8px]",
                      BLACK.has(pc) ? "h-5" : "h-8",
                      lit ? "bg-[#6e2430] text-white" : "bg-[#1a1212] text-[#6a5458]",
                    )}
                  >
                    {pitchClassName(pc).replace("#", "")}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            data-step-grid
            className="mt-3 grid touch-none gap-1 select-none"
            style={{ gridTemplateColumns: "repeat(16, minmax(0, 1fr))" }}
          >
            {Array.from({ length: 64 }, (_, i) => {
              const note = steps[i]?.notes[0];
              const inside = i < length;
              const head = playing && playhead === i && inside;
              return (
                <button
                  key={i}
                  type="button"
                  data-step={i}
                  onPointerDown={(e) => onStepDown(i, e)}
                  onPointerMove={onStepMove}
                  onPointerUp={onStepUp}
                  onPointerCancel={onStepUp}
                  className={cn(
                    "flex h-8 items-center justify-center rounded-[2px] font-mono text-[9px] leading-none",
                    inside ? "border border-[#e7a0a8]" : "border border-[#2a2224] opacity-40",
                    head ? "bg-[#6e2430] text-white" : "bg-[#120c0c] text-[#f0d0d4]",
                    steps[i]?.mute && note ? "line-through opacity-70" : "",
                  )}
                >
                  {note ? noteName(note.pitch) : ""}
                </button>
              );
            })}
          </div>

          <div data-vel-row className="mt-2 flex h-10 touch-none gap-px select-none">
            {Array.from({ length: Math.max(1, vSteps) }, (_, i) => {
              const value = steps[i]?.notes[0]?.vel ?? 0;
              const [lo, hi] = sel ? rangeOf(sel, vSteps) : [-1, -1];
              const on = sel != null && i >= lo && i <= hi;
              return (
                <div
                  key={i}
                  data-vel={i}
                  onPointerDown={(e) => onVelDown(i, e)}
                  onPointerMove={onVelMove}
                  onPointerUp={onVelUp}
                  onPointerCancel={onVelUp}
                  className={cn("relative h-full min-w-0 flex-1 bg-[#3a3a3a]", on ? "outline outline-1 outline-[#e7a0a8]" : "")}
                >
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-[#6e2430]" style={{ height: `${(value / 127) * 100}%` }} />
                </div>
              );
            })}
          </div>

          <div className="mt-3 overflow-x-auto">
            <div className="grid min-w-[44rem] grid-cols-9 gap-1">
              <button type="button" onClick={randomizeVel} className="h-8 rounded border border-[#3a2428] bg-black text-xs">
                Rnd
              </button>
              <button type="button" onClick={ramp} className="h-8 rounded border border-[#3a2428] bg-black text-xs">
                Ramp
              </button>
              <button type="button" onClick={randomOctaves} className="h-8 rounded border border-[#3a2428] bg-black text-xs">
                R.Oct
              </button>
              <button type="button" onClick={applyMutes} className="h-8 rounded border border-[#3a2428] bg-black text-xs">
                Mutes
              </button>
              <div className="flex flex-col gap-0.5">
                <button type="button" onClick={applyNotes} className="h-7 rounded border border-[#3a2428] bg-black text-xs">
                  Notes
                </button>
                <div className="grid grid-cols-2 gap-0.5">
                  <button type="button" onClick={() => setMode("edit")} className={cn("h-5 rounded text-[9px]", mode === "edit" ? "bg-[#6e2430] text-white" : "bg-black text-muted")}>
                    Edit
                  </button>
                  <button type="button" onClick={() => setMode("fill")} className={cn("h-5 rounded text-[9px]", mode === "fill" ? "bg-[#6e2430] text-white" : "bg-black text-muted")}>
                    Fill
                  </button>
                </div>
              </div>
              <button type="button" disabled={!canUndo} onClick={undo} className="h-8 rounded border border-[#3a2428] bg-black text-xs disabled:opacity-40">
                Undo
              </button>
              <button type="button" onClick={clear} className="h-8 rounded border border-[#3a2428] bg-black text-xs">
                Clear
              </button>
              <span />
              <span />

              <Dial label="Rnd V" value={rndV} min={0} max={100} onChange={setRndV} />
              <span />
              <Dial label="Oct%" value={octPct} min={0} max={100} onChange={setOctPct} />
              <Dial label="Mute%" value={mutePct} min={0} max={100} onChange={setMutePct} />
              <Dial label="Notes%" value={notesPct} min={0} max={100} onChange={setNotesPct} />
              <Dial
                label="Vel"
                value={vel}
                min={1}
                max={127}
                onStart={begin}
                onChange={applyVelKnob}
              />
              <Dial label="VSteps" value={vSteps} min={1} max={64} onChange={setVSteps} />
              <Dial label="Euclid" value={euclidN} min={0} max={Math.max(1, length)} onStart={begin} onChange={applyEuclid} />
              <Dial
                label="Rotate"
                value={rotate}
                min={0}
                max={63}
                onStart={() => {
                  begin();
                  rotStart.current = rotate;
                }}
                onChange={applyRotate}
              />
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
