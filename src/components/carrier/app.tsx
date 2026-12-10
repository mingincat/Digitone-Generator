import { useEffect, useState } from "react";
import { Forge } from "@/components/carrier/forge";
import { Performance } from "@/components/carrier/effects";
import { Menus } from "@/components/carrier/menus";
import { Seq } from "@/components/carrier/seq";
import { Rotary } from "@/components/carrier/rotary";
import { engine } from "@/lib/digitone/engine";
import { midi } from "@/lib/digitone/midi";
import { useCarrier } from "@/lib/digitone/store";
import { cn } from "@/lib/cn";

function useMidiRev() {
  const [rev, setRev] = useState(0);
  useEffect(() => midi.subscribe(() => setRev((n) => n + 1)), []);
  return rev;
}

export function CarrierApp() {
  useMidiRev();
  useEffect(() => midi.onSysex((bytes) => useCarrier.getState().ingestSysex(bytes)), []);
  const audition = useCarrier((s) => s.audition);

  useEffect(() => {
    engine.setEnabled(audition);
  }, [audition]);

  useEffect(() => {
    let raf = 0;
    let rotRaf = 0;
    let timers: number[] = [];
    let rotTimers: number[] = [];
    let next = 0;
    let rotNext = 0;
    let step = 0;
    let rotStep = 0;
    const gridHeld = new Set<number>();
    const rotHeld = new Set<number>();

    const clearList = (list: number[]) => {
      for (const id of list) window.clearTimeout(id);
      list.length = 0;
    };

    const release = (held: Set<number>) => {
      const s = useCarrier.getState();
      for (const pitch of held) {
        engine.noteOff(pitch);
        if (s.sendNotes) midi.noteOff(s.channel(), pitch);
      }
      held.clear();
    };

    const schedule = (pitch: number, vel: number, when: number, now: number, gateSteps: number, base: number, bucket: number[], held: Set<number>) => {
      const s = useCarrier.getState();
      if (s.audition) engine.noteOn(pitch, vel, when);
      const perf = performance.now() + Math.max(0, (when - now) * 1000);
      if (s.sendNotes) {
        midi.noteOn(s.channel(), pitch, vel, perf);
        midi.noteOff(s.channel(), pitch, perf + Math.max(50, gateSteps * base * 900));
      }
      held.add(pitch);
      const wait = Math.max(0, (when + Math.max(0.05, gateSteps * base * 0.9) - now) * 1000);
      bucket.push(
        window.setTimeout(() => {
          held.delete(pitch);
          engine.noteOff(pitch);
        }, wait),
      );
    };

    const clocks = (when: number, now: number, dur: number, division: number) => {
      const count = Math.max(1, Math.round(6 * (division || 1)));
      for (let i = 0; i < count; i++) midi.clock(performance.now() + (when - now) * 1000 + (i * dur * 1000) / count);
    };

    const arm = () => {
      const s = useCarrier.getState();
      void engine.ensure().then(() => {
        if (!useCarrier.getState().playing) return;
        engine.bpm = s.tempo;
        engine.setPatch(s.patch);
        next = (engine.ctx?.currentTime ?? 0) + 0.06;
        step = 0;
        if (s.sendClock && !useCarrier.getState().rotaryPlaying) midi.start();
        cancelAnimationFrame(raf);
        tick();
      });
    };

    const armRotary = () => {
      const s = useCarrier.getState();
      void engine.ensure().then(() => {
        if (!useCarrier.getState().rotaryPlaying) return;
        engine.bpm = s.tempo;
        engine.setPatch(s.patch);
        rotNext = (engine.ctx?.currentTime ?? 0) + 0.06;
        rotStep = 0;
        if (s.sendClock && !useCarrier.getState().playing) midi.start();
        cancelAnimationFrame(rotRaf);
        tickRotary();
      });
    };

    const tick = () => {
      const s = useCarrier.getState();
      if (!s.playing || !engine.ctx) return;
      const now = engine.ctx.currentTime;
      const base = (60 / s.tempo / 4) * (s.division || 1);
      while (next < now + 0.1) {
        const pair = base * 2;
        const first = pair * (s.swing / 100);
        const dur = step % 2 === 0 ? first : Math.max(0.02, pair - first);
        const when = next;
        const cell = s.steps[step];
        const live = !!cell && !cell.mute && Math.random() * 100 < (s.prob ?? 100);
        if (live && cell) {
          for (const n of cell.notes) {
            const pitch = Math.max(0, Math.min(127, n.pitch + (s.oct || 0) * 12));
            const gate = Math.max(1, s.gate || n.len || 1);
            schedule(pitch, n.vel, when, now, gate, base, timers, gridHeld);
          }
        }
        if (s.sendClock) clocks(when, now, dur, s.division || 1);
        if (s.playhead !== step) useCarrier.setState({ playhead: step });
        next += dur;
        step = (step + 1) % Math.max(1, s.length);
      }
      raf = requestAnimationFrame(tick);
    };

    const tickRotary = () => {
      const s = useCarrier.getState();
      if (!s.rotaryPlaying || !engine.ctx) return;
      const now = engine.ctx.currentTime;
      const division = s.rotaryDivision || 1;
      const base = (60 / s.tempo / 4) * division;
      while (rotNext < now + 0.1) {
        const pair = base * 2;
        const first = pair * (s.swing / 100);
        const dur = rotStep % 2 === 0 ? first : Math.max(0.02, pair - first);
        const when = rotNext;
        const cell = s.rotary[rotStep];
        const live = !!cell?.on && Math.random() * 100 < (s.rotaryProb ?? 100);
        if (live && cell) {
          const pitch = Math.max(0, Math.min(127, cell.pitch + (s.rotaryOct || 0) * 12));
          schedule(pitch, cell.vel, when, now, Math.max(1, s.rotaryGate || 1), base, rotTimers, rotHeld);
        }
        if (s.sendClock && !s.playing) clocks(when, now, dur, division);
        if (s.rotaryHead !== rotStep) useCarrier.setState({ rotaryHead: rotStep });
        rotNext += dur;
        rotStep = (rotStep + 1) % 16;
      }
      rotRaf = requestAnimationFrame(tickRotary);
    };

    const unsub = useCarrier.subscribe((s, prev) => {
      if (s.tempo !== prev.tempo) engine.bpm = s.tempo;
      if (s.playing && !prev.playing) {
        arm();
        if (s.rotaryPlaying) useCarrier.setState({ rotaryPlaying: false });
      }
      if (s.rotaryPlaying && !prev.rotaryPlaying) {
        armRotary();
        if (s.playing) useCarrier.setState({ playing: false });
      }
      if (!s.playing && prev.playing) {
        cancelAnimationFrame(raf);
        clearList(timers);
        release(gridHeld);
        if (!useCarrier.getState().rotaryPlaying) {
          engine.allOff();
          if (prev.sendClock) midi.stop();
        }
        useCarrier.setState({ playhead: 0 });
      }
      if (!s.rotaryPlaying && prev.rotaryPlaying) {
        cancelAnimationFrame(rotRaf);
        clearList(rotTimers);
        release(rotHeld);
        if (!useCarrier.getState().playing) {
          engine.allOff();
          if (prev.sendClock) midi.stop();
        }
        useCarrier.setState({ rotaryHead: 0 });
      }
    });
    if (useCarrier.getState().playing) arm();
    engine.bpm = useCarrier.getState().tempo;
    return () => {
      unsub();
      cancelAnimationFrame(raf);
      cancelAnimationFrame(rotRaf);
      clearList(timers);
      clearList(rotTimers);
    };
  }, []);

  useEffect(() => {
    const down = new Set<string>();
    const map = "awsedftgyhujk";
    const onDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.code === "Space") {
        e.preventDefault();
        useCarrier.setState((s) => ({ playing: !s.playing }));
        return;
      }
      if (e.key === "z" || e.key === "x") {
        const s = useCarrier.getState();
        useCarrier.setState({ viewBottom: Math.max(24, Math.min(84, s.viewBottom + (e.key === "x" ? 12 : -12))) });
        return;
      }
      const i = map.indexOf(e.key.toLowerCase());
      if (i < 0 || e.repeat || down.has(e.key)) return;
      down.add(e.key);
      const s = useCarrier.getState();
      const pitch = Math.min(108, s.viewBottom + i);
      void engine.ensure().then(() => {
        engine.setPatch(s.patch);
        engine.noteOn(pitch, 110);
        if (s.sendNotes) midi.noteOn(s.channel(), pitch, 110);
      });
    };
    const onUp = (e: KeyboardEvent) => {
      if (!down.has(e.key)) return;
      down.delete(e.key);
      const i = map.indexOf(e.key.toLowerCase());
      if (i < 0) return;
      const s = useCarrier.getState();
      const pitch = Math.min(108, s.viewBottom + i);
      engine.noteOff(pitch);
      if (s.sendNotes) midi.noteOff(s.channel(), pitch);
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };
  }, []);

  return (
    <div className="flex h-dvh flex-col bg-bg text-fg">
      <header className="border-b border-line px-4 py-3">
        <div className="mx-auto max-w-6xl">
          <p className="font-mono text-xs tracking-widest text-accent uppercase">Digitone MK1</p>
          <h1 className="font-sans text-xl leading-none">CARRIER</h1>
          <ConnectBar />
          <Performance />
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Menus />
        <Forge />
      </div>
      <Rotary />
      <Seq />
    </div>
  );
}

function ConnectBar() {
  useMidiRev();
  const fxChannel = useCarrier((s) => s.fxChannel);
  const set = useCarrier((s) => s.set);
  const undo = useCarrier((s) => s.undo);
  const surprise = useCarrier((s) => s.surprise);
  const saveCurrent = useCarrier((s) => s.saveCurrent);
  const exportMarkdb = useCarrier((s) => s.exportMarkdb);
  const undoLeft = useCarrier((s) => s.undoLeft);
  const name = useCarrier((s) => s.name);
  const markedFav = useCarrier((s) => s.markedFav);
  const writing = useCarrier((s) => s.writing);
  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void midi.connect()}
          className="h-11 rounded-lg border border-[#3a3a3a] bg-[#1c1c1c] px-4 text-sm font-semibold text-fg"
        >
          Connect
        </button>
        <select
          value={midi.output?.id ?? ""}
          onFocus={() => {
            if (!midi.access) void midi.connect();
          }}
          onChange={(e) => {
            if (e.target.value) midi.select(e.target.value);
          }}
          className="h-11 min-w-52 flex-1 rounded-lg border border-[#2a2a2a] bg-black px-3 text-sm text-fg"
        >
          <option value="">{midi.outputs.length ? "Choose a port" : "No port yet"}</option>
          {midi.outputs.map((o) => (
            <option key={o.id} value={o.id}>
              {o.name || "MIDI port"}
            </option>
          ))}
        </select>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted">
        <span className="flex items-center gap-2">
          Auto ch
          <span className="flex h-9 w-12 items-center justify-center rounded-md border border-[#2a2a2a] bg-black text-fg">16</span>
        </span>
        <label className="flex items-center gap-2">
          FX ch
          <input
            type="number"
            min={1}
            max={16}
            value={fxChannel}
            onChange={(e) => set({ fxChannel: Math.max(1, Math.min(16, Number(e.target.value) || 5)) })}
            className="h-9 w-12 rounded-md border border-[#2a2a2a] bg-black text-center text-fg"
          />
        </label>
        <button type="button" disabled={!undoLeft || writing} onClick={() => void undo()} className="h-9 rounded-md border border-[#2a2a2a] bg-black px-3 text-sm text-fg disabled:opacity-40">
          Undo{undoLeft ? ` ${undoLeft}` : ""}
        </button>
        <button type="button" disabled={writing} onClick={() => void surprise()} className="h-9 rounded-md border border-[#6e2430] bg-[#6e2430] px-3 text-sm text-white disabled:opacity-40">
          Random preset
        </button>
        <button type="button" disabled={writing} onClick={() => void saveCurrent(false)} className="h-9 max-w-56 truncate rounded-md border border-[#2a2a2a] bg-black px-3 text-sm text-fg disabled:opacity-40" title={`Save ${name || "preset"} into MarkDB Sounds`}>
          Save “{name || "preset"}”
        </button>
        <button
          type="button"
          disabled={writing}
          onClick={() => void saveCurrent(true)}
          className={cn("h-9 rounded-md border px-3 text-sm disabled:opacity-40", markedFav ? "border-[#6e2430] bg-[#6e2430] text-white" : "border-[#2a2a2a] bg-black text-fg")}
        >
          Favourite
        </button>
        <button type="button" onClick={exportMarkdb} className="h-9 rounded-md border border-[#2a2a2a] bg-black px-3 text-sm text-fg">
          Export MarkDB
        </button>
      </div>
      <p className="mt-3 text-sm text-muted">Save stores the loaded sound in MarkDB Sounds with a Mine tag. Favourite adds Favourite. Undo keeps the last 30 moves.</p>
    </div>
  );
}
