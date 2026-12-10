import { PARAMS, wireOf, type ParamDef, type ParamId, type Patch } from "./params";

export type Protocol = "both" | "nrpn" | "cc";

type Listener = () => void;
type SysexListener = (bytes: number[]) => void;

class MidiBus {
  access: MIDIAccess | null = null;
  output: MIDIOutput | null = null;
  outputs: MIDIOutput[] = [];
  input: MIDIInput | null = null;
  inputs: MIDIInput[] = [];
  error: string | null = null;
  private listeners = new Set<Listener>();
  private sysexListeners = new Set<SysexListener>();
  private boundInputs = new Set<string>();

  subscribe(fn: Listener) {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  async connect(): Promise<boolean> {
    if (typeof navigator === "undefined" || !navigator.requestMIDIAccess) {
      this.error = "This browser has no Web MIDI. Chrome or Edge on a computer will see the Digitone.";
      this.emit();
      return false;
    }
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: true });
      this.outputs = [...this.access.outputs.values()];
      this.inputs = [...this.access.inputs.values()];
      const digitone =
        this.outputs.find((o) => /digitone/i.test(o.name ?? "")) ?? this.outputs[0] ?? null;
      this.output = digitone;
      this.input =
        this.inputs.find((i) => /digitone/i.test(i.name ?? "")) ?? this.inputs[0] ?? null;
      this.bindInputs();
      this.error = this.outputs.length ? null : "No MIDI outputs. Plug the Digitone in over USB and press Connect again.";
      this.access.onstatechange = () => {
        if (!this.access) return;
        this.outputs = [...this.access.outputs.values()];
        this.inputs = [...this.access.inputs.values()];
        if (this.output && ![...this.outputs].some((o) => o.id === this.output?.id)) {
          this.output = this.outputs[0] ?? null;
        }
        if (!this.input || ![...this.inputs].some((i) => i.id === this.input?.id)) {
          this.input = this.inputs[0] ?? null;
        }
        this.bindInputs();
        this.emit();
      };
      this.emit();
      return !!this.output;
    } catch {
      this.error = "MIDI permission was blocked. Allow it for this page and try again.";
      this.emit();
      return false;
    }
  }

  select(id: string) {
    this.output = this.outputs.find((o) => o.id === id) ?? null;
    this.emit();
  }

  onSysex(fn: SysexListener) {
    this.sysexListeners.add(fn);
    return () => {
      this.sysexListeners.delete(fn);
    };
  }

  private bindInputs() {
    for (const input of this.inputs) {
      if (this.boundInputs.has(input.id)) continue;
      this.boundInputs.add(input.id);
      input.onmidimessage = (ev) => {
        const data = ev.data;
        if (!data || data.length < 2 || data[0] !== 0xf0) return;
        const bytes = Array.from(data);
        for (const fn of this.sysexListeners) fn(bytes);
      };
    }
  }

  private send(bytes: number[], when?: number) {
    if (!this.output) return;
    const data = bytes.map((b) => b & 0xff);
    if (when != null) this.output.send(data, when);
    else this.output.send(data);
  }

  cc(channel: number, cc: number, value: number, when?: number) {
    const ch = Math.max(0, Math.min(15, channel - 1));
    this.send([0xb0 | ch, cc & 127, Math.max(0, Math.min(127, Math.round(value)))], when);
  }

  noteOn(channel: number, note: number, vel: number, when?: number) {
    const ch = Math.max(0, Math.min(15, channel - 1));
    this.send([0x90 | ch, note & 127, Math.max(1, Math.min(127, Math.round(vel)))], when);
  }

  noteOff(channel: number, note: number, when?: number) {
    const ch = Math.max(0, Math.min(15, channel - 1));
    this.send([0x80 | ch, note & 127, 0], when);
  }

  clock(when?: number) {
    this.send([0xf8], when);
  }

  start(when?: number) {
    this.send([0xfa], when);
  }

  stop(when?: number) {
    this.send([0xfc], when);
  }

  /** Send one complete SysEx message (must start with 0xF0 and end with 0xF7). */
  sendSysex(bytes: number[] | Uint8Array) {
    if (!this.output) return false;
    try {
      const raw = Array.from(bytes);
      const data = raw.map((b, i) => (i === 0 || i === raw.length - 1 ? b & 0xff : b & 0x7f));
      if (data[0] !== 0xf0 || data[data.length - 1] !== 0xf7) return false;
      this.output.send(data);
      return true;
    } catch {
      return false;
    }
  }

  param(def: ParamDef, stored: number, channel: number, protocol: Protocol) {
    for (const bytes of this.messagesFor(def, stored, channel, protocol)) this.send(bytes);
  }

  private messagesFor(def: ParamDef, stored: number, channel: number, protocol: Protocol): number[][] {
    if (def.nrpnMsb == null || def.nrpnLsb == null) return [];
    const { v7, v14 } = wireOf(def, stored);
    const out: number[][] = [];
    const push = (cc: number, value: number) => {
      const ch = Math.max(0, Math.min(15, channel - 1));
      out.push([0xb0 | ch, cc & 127, Math.max(0, Math.min(127, Math.round(value)))]);
    };
    const sendNrpn = protocol !== "cc";
    const sendCc = protocol !== "nrpn" && !def.nrpnOnly && def.ccMsb != null;
    if (sendCc && def.ccMsb != null) {
      if (def.ccLsb != null && def.highres) {
        push(def.ccMsb, (v14 >> 7) & 127);
        push(def.ccLsb, v14 & 127);
      } else {
        push(def.ccMsb, v7);
      }
    }
    if (protocol !== "nrpn" && def.scale === "ratioB" && def.ccMsb != null && def.ccLsb != null) {
      push(def.ccMsb, (v14 >> 7) & 127);
      push(def.ccLsb, v14 & 127);
    }
    if (sendNrpn) {
      push(99, def.nrpnMsb);
      push(98, def.nrpnLsb);
      if (def.highres) {
        push(6, (v14 >> 7) & 127);
        push(38, v14 & 127);
      } else {
        push(6, v7);
      }
    }
    return out;
  }

  async writePatch(patch: Patch, ids: ParamId[], channel: number, protocol: Protocol, gapMs = 8) {
    if (!this.output) return;
    const gap = Math.max(8, gapMs);
    let when = performance.now() + 30;
    for (const id of ids) {
      const def = PARAMS[id];
      const stored = patch[id];
      const { v7 } = wireOf(def, stored);
      const nudged = v7 <= 0 ? 1 : v7 - 1;
      const stepped =
        def.scale === "index" ||
        def.scale === "onoff" ||
        def.scale === "ratioA" ||
        def.scale === "ratioB" ||
        def.scale === "ratioC";
      const real = this.messagesFor(def, stored, channel, protocol);
      if (real.length === 0) continue;
      if (!stepped) {
        const paramCc = real.find((m) => m[1] !== 99 && m[1] !== 98 && m[1] !== 6 && m[1] !== 38);
        if (paramCc) {
          this.send([paramCc[0]!, paramCc[1]!, nudged], when);
          when += gap;
        } else {
          for (const bytes of real.filter((m) => m[1] === 99 || m[1] === 98)) {
            this.send(bytes, when);
            when += gap;
          }
          const data = real.find((m) => m[1] === 6);
          if (data) {
            this.send([data[0]!, 6, nudged], when);
            when += gap;
          }
        }
      }
      for (const bytes of real) {
        this.send(bytes, when);
        when += gap;
      }
      when += 4;
    }
    const wait = Math.max(0, when - performance.now() + 20);
    await new Promise((r) => setTimeout(r, wait));
  }
}

export const midi = new MidiBus();
