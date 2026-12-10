import { useEffect, useRef, useState } from "react";
import { useCarrier } from "@/lib/digitone/store";
import { LIBRARIES, PACKS, listPresets, type PresetRow } from "@/lib/digitone/season";
import { cn } from "@/lib/cn";

export const CHARACTERS = [
  { label: "Deep", id: "deep" },
  { label: "Dark", id: "dark" },
  { label: "Bright", id: "bright" },
  { label: "Hard", id: "hard" },
  { label: "Soft", id: "soft" },
  { label: "Acid", id: "acid" },
  { label: "Vintage", id: "vintage" },
  { label: "Epic", id: "epic" },
  { label: "Noisy", id: "noisy" },
  { label: "Glitch", id: "glitch" },
  { label: "Atmosphere", id: "atmo" },
  { label: "Evolving", id: "evolving" },
  { label: "Expressive", id: "expressive" },
  { label: "Fail", id: "fail" },
];

export function Forge() {
  const characters = useCarrier((s) => s.characters);
  const source = useCarrier((s) => s.source);
  const notes = useCarrier((s) => s.notes);
  const name = useCarrier((s) => s.name);
  const writing = useCarrier((s) => s.writing);
  const set = useCarrier((s) => s.set);
  const generate = useCarrier((s) => s.generate);
  const randomSound = () => {
    const packs = PACKS.filter((item) => item.id !== "all");
    const instrument = packs[Math.floor(Math.random() * packs.length)]!;
    const character = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)]!;
    set({
      role: instrument.id,
      pack: instrument.id,
      characters: [character.id],
      character: character.id,
      source: "fresh",
    });
    void generate();
  };
  const myPresets = useCarrier((s) => s.myPresets);
  const sendCurrentSysex = useCarrier((s) => s.sendCurrentSysex);
  const likeCurrent = useCarrier((s) => s.likeCurrent);
  const dislikeCurrent = useCarrier((s) => s.dislikeCurrent);
  const likesOn = useCarrier((s) => s.likesOn);
  const freedom = useCarrier((s) => s.freedom);
  const status = useCarrier((s) => s.status);
  const [notesOpen, setNotesOpen] = useState(false);
  const [open, setOpen] = useState(true);
  useEffect(() => {
    if (characters.length > 1) set({ characters: characters.slice(0, 1), character: characters[0] ?? "" });
  }, [characters, set]);

  return (
    <section className="mx-auto max-w-3xl border-b border-line px-4 py-3">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex h-12 w-full items-center justify-between text-left">
        <h2 className="text-2xl font-semibold text-fg">SysEx Patch Generator</h2>
        <span className="font-mono text-xs text-accent">{open ? "Hide" : "Show"}</span>
      </button>
      {open ? (
        <>
          <div className="pb-4 text-left">
            <div className="mt-3 flex flex-wrap gap-2">
              {(["input", "mine", "favourite"] as const).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => set({ source: source === id ? "fresh" : id })}
                  className={cn(
                    "h-9 rounded-md border px-3 text-sm capitalize",
                    source === id ? "border-[#6e2430] bg-[#6e2430] text-white" : "border-[#2a2a2a] bg-black text-fg",
                  )}
                >
                  {id}
                </button>
              ))}
            </div>
            <div className="mt-4 flex items-center gap-4">
              <FreedomDial value={freedom} onChange={(value) => set({ freedom: value })} />
              <p className="max-w-sm text-sm text-muted">
                {freedom}% freedom. Each control can move by about this much. At 100% almost the whole patch can change.
              </p>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" disabled={writing} onClick={() => void generate()} className="h-11 rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] px-4 text-sm text-fg disabled:opacity-50">
                Generate
              </button>
              <button type="button" disabled={writing} onClick={randomSound} className="h-11 rounded-lg border border-[#6e2430] bg-[#6e2430] px-4 text-sm text-white disabled:opacity-50">
                Random
              </button>
              <button type="button" disabled={writing} onClick={() => void myPresets()} className="h-11 rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] px-4 text-sm text-fg disabled:opacity-50">
                My SysEx
              </button>
              <button type="button" disabled={writing} onClick={sendCurrentSysex} className="h-11 rounded-lg border border-[#2a2a2a] bg-[#1a1a1a] px-4 text-sm text-fg disabled:opacity-50">
                Send to Digitone
              </button>
            </div>
            <p className="mt-3 text-sm text-[#c45c68]">
              {name ? `${name}. ` : ""}
              {status}
            </p>
          </div>
          <PresetList />
          <div className="mt-5 border-t border-line pt-4">
            <p className="text-xs tracking-widest text-dim uppercase">Likes</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => set({ likesOn: !likesOn })}
                className={cn("h-10 rounded-md border px-3 text-sm", likesOn ? "border-[#6e2430] bg-[#6e2430] text-white" : "border-[#2a2a2a] bg-black text-fg")}
              >
                {likesOn ? "Likes on" : "Likes off"}
              </button>
              <button type="button" onClick={likeCurrent} className="h-10 rounded-md border border-[#2a2a2a] bg-black px-3 text-sm text-fg">
                Like
              </button>
              <button type="button" onClick={dislikeCurrent} className="h-10 rounded-md border border-[#2a2a2a] bg-black px-3 text-sm text-fg">
                Dislike
              </button>
            </div>
          </div>
          <div className="mt-4">
            <button type="button" onClick={() => setNotesOpen((v) => !v)} className="flex h-10 w-full items-center justify-between text-left text-sm text-dim">
              <span>Why this patch</span>
              <span>{notesOpen ? "Hide" : "Show"}</span>
            </button>
            {notesOpen ? <p className="text-sm text-muted">{notes}</p> : null}
          </div>
        </>
      ) : null}
    </section>
  );
}

function FreedomDial({ value, onChange }: { value: number; onChange: (value: number) => void }) {
  const dial = useRef<HTMLDivElement>(null);
  const drag = useRef<{ y: number; v: number } | null>(null);
  const norm = (Math.max(1, Math.min(100, value)) - 1) / 99;
  const angle = -135 + norm * 270;

  const commit = (next: number) => onChange(Math.max(1, Math.min(100, Math.round(next))));

  useEffect(() => {
    const el = dial.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const cur = useCarrier.getState().freedom;
      commit(cur + (e.deltaY < 0 ? 1 : -1) * (e.shiftKey ? 5 : 1));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [onChange]);

  return (
    <div className="flex w-16 flex-col items-center gap-1">
      <span className="font-mono text-[10px] tracking-widest text-dim uppercase">Free</span>
      <div
        ref={dial}
        role="slider"
        aria-label="Freedom"
        aria-valuemin={1}
        aria-valuemax={100}
        aria-valuenow={value}
        aria-valuetext={`${value}%`}
        tabIndex={0}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          drag.current = { y: e.clientY, v: value };
        }}
        onPointerMove={(e) => {
          if (!drag.current || e.buttons !== 1) return;
          const dy = drag.current.y - e.clientY;
          commit(drag.current.v + dy / (e.shiftKey ? 0.6 : 2.2));
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onDoubleClick={() => commit(30)}
        onKeyDown={(e) => {
          if (e.key === "ArrowUp" || e.key === "ArrowRight") commit(value + (e.shiftKey ? 10 : 1));
          if (e.key === "ArrowDown" || e.key === "ArrowLeft") commit(value - (e.shiftKey ? 10 : 1));
        }}
        className="relative size-16 touch-none"
      >
        <svg viewBox="0 0 64 64" className="absolute inset-0 size-full">
          <path d="M 15.03 48.97 A 24 24 0 1 1 48.97 48.97" className="stroke-[#2a2a2a]" strokeWidth="3" fill="none" />
          <line
            x1="32"
            y1="32"
            x2={32 + 18 * Math.cos(((angle - 90) * Math.PI) / 180)}
            y2={32 + 18 * Math.sin(((angle - 90) * Math.PI) / 180)}
            stroke="#d7c4b0"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
        <div
          className="absolute top-1/2 left-1/2 size-[74%] -translate-x-1/2 -translate-y-1/2 rounded-full"
          style={{
            background: "radial-gradient(circle at 50% 30%, #3e5c60 0%, #1a3034 46%, #0a1618 78%)",
            boxShadow: "0 3px 0 #041012, 0 7px 12px rgba(0,0,0,0.55), inset 0 1px 0 rgba(210,245,242,0.28), inset 0 -8px 10px rgba(0,0,0,0.55)",
          }}
        >
          <div className="absolute inset-0" style={{ transform: `rotate(${angle}deg)` }}>
            <span className="absolute top-[12%] left-1/2 h-[28%] w-[3px] -translate-x-1/2 rounded-full bg-fg" />
          </div>
        </div>
      </div>
      <span className="font-mono text-xs text-fg">{value}%</span>
    </div>
  );
}

function PresetList() {
  const role = useCarrier((s) => s.role);
  const characters = useCarrier((s) => s.characters);
  const pack = useCarrier((s) => s.pack);
  const origin = useCarrier((s) => s.origin);
  const writing = useCarrier((s) => s.writing);
  const presetIndex = useCarrier((s) => s.presetIndex);
  const libraryRev = useCarrier((s) => s.libraryRev);
  const loadBankPreset = useCarrier((s) => s.loadBankPreset);
  const [rows, setRows] = useState<PresetRow[]>([]);
  const [note, setNote] = useState("Loading presets…");
  const listRef = useRef<HTMLDivElement>(null);
  const mark = characters.join(",");
  const pickRandom = () => {
    if (!rows.length || writing) return;
    const row = rows[Math.floor(Math.random() * rows.length)]!;
    void loadBankPreset(row.index);
    requestAnimationFrame(() => {
      listRef.current?.querySelector(`[data-index="${row.index}"]`)?.scrollIntoView({ block: "nearest" });
    });
  };
  useEffect(() => {
    let cancel = false;
    void listPresets(role, characters, pack, origin).then((result) => {
      if (cancel) return;
      setRows(result.rows);
      setNote(result.note);
    });
    return () => {
      cancel = true;
    };
  }, [role, mark, pack, origin, characters, libraryRev]);
  return (
    <div className="mt-5 border-t border-line pt-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs tracking-widest text-dim uppercase">Presets</p>
        <button
          type="button"
          disabled={writing || rows.length === 0}
          onClick={pickRandom}
          className="h-9 rounded-md border border-[#2a2a2a] bg-black px-3 text-sm text-fg disabled:opacity-50"
        >
          Random
        </button>
      </div>
      <p className="mt-1 text-sm text-muted">{note}</p>
      <div ref={listRef} className="mt-2 max-h-72 overflow-y-auto rounded-md border border-[#2a2a2a]">
        {rows.length === 0 ? <p className="px-3 py-3 text-sm text-muted">Nothing matches this filter.</p> : null}
        {rows.map((row) => (
          <button
            key={row.index}
            data-index={row.index}
            type="button"
            disabled={writing}
            onClick={() => void loadBankPreset(row.index)}
            className={cn(
              "flex w-full items-baseline justify-between gap-3 border-b border-[#1c1c1c] px-3 py-2 text-left last:border-b-0 disabled:opacity-50",
              presetIndex === row.index ? "bg-[#6e2430] text-white" : "bg-black text-fg hover:bg-[#141414]",
            )}
          >
            <span className="truncate text-sm">{row.name}</span>
            <span className={cn("shrink-0 font-mono text-[10px] uppercase", presetIndex === row.index ? "text-white/70" : "text-dim")}>
              {LIBRARIES.find((item) => item.id === row.origin)?.label ?? row.origin}
              {row.tags.length ? ` · ${row.tags.slice(0, 4).join(" ")}` : ""}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
