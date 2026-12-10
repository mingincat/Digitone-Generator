import { useEffect, useRef } from "react";
import { ccLabel, formatValue, PARAMS, ratioBIndex, ratioBParts, type ParamId } from "@/lib/digitone/params";
import { useCarrier } from "@/lib/digitone/store";
import { cn } from "@/lib/cn";

function pt(deg: number, r: number) {
  const a = ((deg - 90) * Math.PI) / 180;
  return [32 + r * Math.cos(a), 32 + r * Math.sin(a)] as const;
}

function arc(fromNorm: number, toNorm: number) {
  const a = -135 + Math.min(fromNorm, toNorm) * 270;
  const b = -135 + Math.max(fromNorm, toNorm) * 270;
  if (b - a < 1) return "";
  const [x1, y1] = pt(a, 24);
  const [x2, y2] = pt(b, 24);
  const large = b - a > 180 ? 1 : 0;
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A 24 24 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`;
}

export function Knob({ id, compact = false }: { id: ParamId; compact?: boolean }) {
  const def = PARAMS[id];
  const value = useCarrier((s) => s.patch[id]);
  const setParam = useCarrier((s) => s.setParam);
  const dial = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; v: number; changed: boolean } | null>(null);

  const span = def.max - def.min || 1;
  const norm = (value - def.min) / span;
  const bipolar = def.scale === "bipolar" || def.scale === "harm" || def.scale === "speed";
  const center = bipolar ? (64 - def.min) / span : 0;
  const angle = -135 + norm * 270;
  const pxPerStep = span > 32 ? 1.6 : span > 8 ? 8 : 22;

  const commit = (next: number) => setParam(id, Math.round(next));

  const changed = () => {
    const before = useCarrier.getState().patch[id];
    return (next: number) => {
      commit(next);
      return useCarrier.getState().patch[id] !== before;
    };
  };

  useEffect(() => {
    const el = dial.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const dir = e.deltaY < 0 ? 1 : -1;
      const cur = useCarrier.getState().patch[id];
      setParam(id, cur + dir);
      if (useCarrier.getState().patch[id] !== cur) useCarrier.getState().noteKnob(id);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [id, setParam]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (def.scale === "onoff") {
      const apply = changed();
      if (apply(value > 0 ? 0 : 1)) useCarrier.getState().noteKnob(id);
      return;
    }
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { y: e.clientY, v: value, changed: false };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current || e.buttons !== 1) return;
    const before = useCarrier.getState().patch[id];
    const dy = drag.current.y - e.clientY;
    const step = e.shiftKey ? pxPerStep * 4 : pxPerStep;
    commit(drag.current.v + dy / step);
    if (useCarrier.getState().patch[id] !== before) drag.current.changed = true;
  };

  return (
    <div className={cn("flex w-full max-w-20 flex-col items-center", compact ? "w-14 gap-1" : "gap-1.5")}>
      {compact ? null : (
        <span className="w-full truncate text-center font-mono text-xs tracking-widest text-dim uppercase" title={def.label}>
          {def.short}
        </span>
      )}
      <div
        ref={dial}
        role="slider"
        aria-label={def.label}
        aria-valuemin={def.min}
        aria-valuemax={def.max}
        aria-valuenow={value}
        aria-valuetext={formatValue(def, value)}
        tabIndex={0}
        title={ccLabel(def, value)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={() => {
          if (drag.current?.changed) useCarrier.getState().noteKnob(id);
          drag.current = null;
        }}
        onDoubleClick={() => {
          const apply = changed();
          if (apply(def.init)) useCarrier.getState().noteKnob(id);
        }}
        onKeyDown={(e) => {
          const apply = changed();
          let moved = false;
          if (e.key === "ArrowUp" || e.key === "ArrowRight") moved = apply(value + (e.shiftKey ? 8 : 1));
          if (e.key === "ArrowDown" || e.key === "ArrowLeft") moved = apply(value - (e.shiftKey ? 8 : 1));
          if (e.key === "Home") moved = apply(def.min);
          if (e.key === "End") moved = apply(def.max);
          if (moved) useCarrier.getState().noteKnob(id);
        }}
        className={cn("relative touch-none", compact ? "size-12" : "size-16")}
      >
        <svg viewBox="0 0 64 64" className="absolute inset-0 size-full">
          <path d={arc(0, 1)} className="stroke-surface-2" strokeWidth="3" fill="none" />
          <path
            d={bipolar ? arc(Math.min(norm, center), Math.max(norm, center)) : arc(0, norm)}
            className="stroke-accent"
            strokeWidth="3"
            fill="none"
            strokeLinecap="round"
          />
        </svg>
        <div
          className="absolute top-1/2 left-1/2 size-[74%] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            background:
              "radial-gradient(circle at 50% 30%, #3e5c60 0%, #1a3034 46%, #0a1618 78%)",
            boxShadow:
              "0 3px 0 #041012, 0 7px 12px rgba(0,0,0,0.55), inset 0 1px 0 rgba(210,245,242,0.28), inset 0 -8px 10px rgba(0,0,0,0.55)",
          }}
        >
          <div className="absolute inset-0" style={{ transform: `rotate(${angle}deg)` }}>
            <span className="absolute top-[12%] left-1/2 h-[28%] w-[3px] -translate-x-1/2 rounded-full bg-fg" />
          </div>
          <span className="absolute top-[18%] left-1/2 h-[18%] w-[34%] -translate-x-1/2 rounded-full bg-white/10" />
        </div>
      </div>
      <span className="w-full text-center font-mono text-xs leading-tight text-fg tabular-nums" title={formatValue(def, value)}>
        {compact ? def.short : formatValue(def, value)}
      </span>
      {compact ? (
        <span className="font-mono text-xs leading-none text-muted tabular-nums">{formatValue(def, value)}</span>
      ) : null}
      {id === "ratioB" && !compact ? <RatioB value={value} setParam={setParam} /> : null}
    </div>
  );
}

function RatioB({ value, setParam }: { value: number; setParam: (id: ParamId, v: number) => void }) {
  const { b1, b2 } = ratioBParts(value);
  const nudge = (which: "b1" | "b2", dir: number) => {
    const before = useCarrier.getState().patch.ratioB;
    const n = which === "b1" ? b1 + dir : b2 + dir;
    setParam("ratioB", which === "b1" ? ratioBIndex(n, b2) : ratioBIndex(b1, n));
    if (useCarrier.getState().patch.ratioB !== before) useCarrier.getState().noteKnob("ratioB");
  };
  return (
    <div className="grid w-full grid-cols-2 gap-1">
      <Step label="B1" onDec={() => nudge("b1", -1)} onInc={() => nudge("b1", 1)} />
      <Step label="B2" onDec={() => nudge("b2", -1)} onInc={() => nudge("b2", 1)} />
    </div>
  );
}

function Step({ label, onDec, onInc }: { label: string; onDec: () => void; onInc: () => void }) {
  return (
    <div className="flex items-center justify-between rounded-sm bg-bg">
      <button type="button" className="px-1.5 py-1 font-mono text-xs text-muted" onClick={onDec} aria-label={`${label} down`}>
        −
      </button>
      <span className="font-mono text-xs text-dim">{label}</span>
      <button type="button" className="px-1.5 py-1 font-mono text-xs text-muted" onClick={onInc} aria-label={`${label} up`}>
        +
      </button>
    </div>
  );
}
