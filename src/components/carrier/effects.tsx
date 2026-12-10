import { useState } from "react";
import { Knob } from "@/components/carrier/fader";
import { type Patch } from "@/lib/digitone/params";
import { useCarrier } from "@/lib/digitone/store";
import { cn } from "@/lib/cn";

type FxPreset = { name: string; values: Partial<Patch> };

export function Performance() {
  const macros = useCarrier((s) => s.macros);
  const knobUses = useCarrier((s) => s.knobUses);
  return (
    <div className="mt-4">
      <p className="font-mono text-[10px] tracking-[0.18em] text-dim uppercase">Macros · most used first</p>
      <p className="mt-1 max-w-3xl text-sm text-muted">Each time you turn a knob yourself it scores a point. Presets do not. The eight you use most stay here, and a higher score moves left.</p>
      <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
        {macros.map((id, slot) => {
          const uses = knobUses[id] ?? 0;
          return (
            <div key={id} className="flex w-16 shrink-0 flex-col items-center gap-0.5">
              <span className="font-mono text-[10px] text-accent">
                {slot + 1}
                {uses ? ` · ${uses}` : ""}
              </span>
              <Knob id={id} compact />
            </div>
          );
        })}
      </div>
    </div>
  );
}

const DELAYS: FxPreset[] = [
  { name: "Off", values: { delay: 0, dlyVol: 0, dlyFb: 0 } },
  { name: "Slap", values: { delay: 28, dlyTime: 22, dlyFb: 18, dlyPing: 64, dlyWidth: 40, dlyHpf: 28, dlyLpf: 96, dlyVol: 100, dlyRev: 0 } },
  { name: "Dub", values: { delay: 42, dlyTime: 68, dlyFb: 84, dlyPing: 96, dlyWidth: 100, dlyHpf: 36, dlyLpf: 64, dlyVol: 108, dlyRev: 28 } },
  { name: "Ping-pong", values: { delay: 32, dlyTime: 48, dlyFb: 56, dlyPing: 110, dlyWidth: 120, dlyHpf: 24, dlyLpf: 90, dlyVol: 100, dlyRev: 12 } },
  { name: "Short", values: { delay: 22, dlyTime: 14, dlyFb: 24, dlyPing: 64, dlyWidth: 30, dlyHpf: 20, dlyLpf: 100, dlyVol: 96, dlyRev: 0 } },
];

const REVERBS: FxPreset[] = [
  { name: "Off", values: { reverb: 0, revVol: 0 } },
  { name: "Room", values: { reverb: 26, revDec: 38, revPre: 8, revHpf: 42, revLpf: 96, revGain: 70, revVol: 100 } },
  { name: "Hall", values: { reverb: 40, revDec: 96, revPre: 28, revHpf: 24, revLpf: 78, revGain: 58, revVol: 104 } },
  { name: "Plate", values: { reverb: 32, revDec: 58, revPre: 4, revHpf: 48, revLpf: 110, revFreq: 96, revGain: 80, revVol: 108 } },
  { name: "Dark", values: { reverb: 36, revDec: 84, revPre: 16, revHpf: 18, revLpf: 46, revGain: 28, revVol: 100 } },
];

const CHORUSES: FxPreset[] = [
  { name: "Off", values: { chorus: 0, chrVol: 0 } },
  { name: "Wide", values: { chorus: 36, chrDepth: 70, chrSpeed: 28, chrWidth: 110, chrHpf: 30, chrVol: 100 } },
  { name: "Slow", values: { chorus: 28, chrDepth: 48, chrSpeed: 12, chrWidth: 80, chrHpf: 24, chrVol: 96 } },
];

export function Effects() {
  const applyFx = useCarrier((s) => s.applyFx);
  const [open, setOpen] = useState(false);
  const [delay, setDelay] = useState("Off");
  const [reverb, setReverb] = useState("Off");
  const [chorus, setChorus] = useState("Off");

  const pick = (group: FxPreset[], name: string, setName: (n: string) => void) => {
    const preset = group.find((p) => p.name === name);
    if (!preset) return;
    setName(name);
    void applyFx(preset.values, `${name} FX.`);
  };

  return (
    <section className="mx-auto max-w-3xl border-b border-line px-4">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex h-14 w-full items-center justify-between text-left">
        <span className="font-mono text-sm tracking-widest text-fg uppercase">Effects</span>
        <span className="font-mono text-xs text-accent">{open ? "Hide" : "Show"}</span>
      </button>
      {open ? (
        <div className="pb-5">
          <PresetRow label="Delay" items={DELAYS} current={delay} onPick={(name) => pick(DELAYS, name, setDelay)} />
          <PresetRow label="Reverb" items={REVERBS} current={reverb} onPick={(name) => pick(REVERBS, name, setReverb)} />
          <PresetRow label="Chorus" items={CHORUSES} current={chorus} onPick={(name) => pick(CHORUSES, name, setChorus)} />
          <p className="mt-2 text-xs text-muted">Presets set the track send and the global FX bus. They are shared by every track.</p>
        </div>
      ) : null}
    </section>
  );
}

function PresetRow({
  label,
  items,
  current,
  onPick,
}: {
  label: string;
  items: FxPreset[];
  current: string;
  onPick: (name: string) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2">
      <span className="w-16 text-sm text-muted">{label}</span>
      {items.map((item) => (
        <button
          key={item.name}
          type="button"
          onClick={() => onPick(item.name)}
          className={cn(
            "h-9 rounded-md border px-3 text-sm",
            current === item.name ? "border-[#6e2430] bg-[#6e2430] text-white" : "border-[#2a2a2a] bg-black text-fg",
          )}
        >
          {item.name}
        </button>
      ))}
    </div>
  );
}
