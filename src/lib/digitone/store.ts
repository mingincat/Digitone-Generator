import { create } from "zustand";
import { engine } from "./engine";
import {
  ARCHETYPES,
  CHARACTERS,
  GENRES,
  ROLES,
  archetypeRecipe,
  varyPatch,
  type GenreId,
  type RoleId,
} from "./generate";
import { midi, type Protocol } from "./midi";
import {
  ROLE_TAG,
  bankVeins,
  originalFromBank,
  prepareSound,
  presetAt,
  resetVeins,
  saveVote,
  savedVeins,
  voteFrom,
  type SourceId,
} from "./season";
import {
  bytesToB64,
  decodeSound,
  decodeSyx,
  encodeSound,
  isDigitoneSound,
  markdbBytes,
  patchFromDump,
  soundNameFromSysex,
  storeMarkdb,
  tagsFromDecoded,
} from "./sysex";
import { FX_IDS, PARAMS, SOUND_IDS, initPatch, type ParamId, type Patch } from "./params";
import { emptySteps, extendSteps, generatePattern, mulberry32, defaultRotary, type RotaryStep, type ScaleId, type Step } from "./pattern";

const history: Patch[] = [];
let gesture = { id: "", at: 0 };
let restoring = false;

function remember(patch: Patch) {
  if (restoring) return history.length;
  history.push({ ...patch });
  if (history.length > 30) history.shift();
  return history.length;
}

export type PageId = "syn1" | "syn2" | "fltr" | "amp" | "lfo" | "fx";

export type SavedPatch = {
  id: string;
  name: string;
  notes: string;
  patch: Patch;
  role: RoleId;
  genre: GenreId;
};

type State = {
  patch: Patch;
  name: string;
  notes: string;
  role: string;
  genre: GenreId;
  characters: string[];
  seed: number;
  page: PageId;
  sub: 1 | 2;
  track: 1 | 2 | 3 | 4;
  channels: [number, number, number, number];
  fxChannel: number;
  autoChannel: number;
  useAuto: boolean;
  protocol: Protocol;
  sendNotes: boolean;
  sendClock: boolean;
  audition: boolean;
  tempo: number;
  swing: number;
  playing: boolean;
  playhead: number;
  length: number;
  steps: Step[];
  root: number;
  scale: ScaleId;
  customDegrees: number[];
  prob: number;
  division: number;
  oct: number;
  gate: number;
  rotary: RotaryStep[];
  rotaryPlaying: boolean;
  rotaryHead: number;
  rotaryDivision: number;
  rotaryGate: number;
  rotaryOct: number;
  rotaryProb: number;
  density: number;
  viewBottom: number;
  status: string;
  writing: boolean;
  library: SavedPatch[];
  pushFx: boolean;
  midiOpen: boolean;
  macros: ParamId[];
  knobUses: Record<string, number>;
  knobUsedAt: Record<string, number>;
  currentSoundId: number | null;
  currentSyx: string | null;
  receiving: boolean;
  likesOn: boolean;
  source: SourceId;
  character: string;
  pack: string;
  origin: string;
  freedom: number;
  presetIndex: number | null;
  undoLeft: number;
  markedFav: boolean;
  libraryRev: number;
  set: (p: Partial<State>) => void;
  setParam: (id: ParamId, value: number) => void;
  noteKnob: (id: ParamId) => void;
  setMacro: (slot: number, id: ParamId) => void;
  channel: () => number;
  generate: () => Promise<void>;
  myPresets: () => Promise<void>;
  loadBankPreset: (index: number) => Promise<void>;
  undo: () => Promise<void>;
  saveCurrent: (favourite?: boolean) => Promise<void>;
  exportMarkdb: () => void;
  scramble: (ids: ParamId[]) => Promise<void>;
  surprise: () => Promise<void>;
  sendCurrentSysex: () => void;
  toggleReceive: () => void;
  ingestSysex: (bytes: number[]) => void;
  randomize: () => Promise<void>;
  likeCurrent: () => void;
  dislikeCurrent: () => void;
  loadArchetype: (index: number) => Promise<void>;
  vary: () => Promise<void>;
  resend: () => Promise<void>;
  sendFx: () => Promise<void>;
  applyFx: (values: Partial<Patch>, label: string) => Promise<void>;
  applyExternal: (patch: Patch, name: string, notes: string) => Promise<void>;
  save: () => void;
  loadSaved: (id: string) => Promise<void>;
  setLength: (n: number) => void;
  rollPattern: () => void;
  duplicateRoll: () => void;
  toggleNote: (step: number, pitch: number) => void;
};

function frameFor(steps: Step[], length: number) {
  let lo = 127;
  let hi = 0;
  let any = false;
  for (let i = 0; i < length; i++) {
    for (const n of steps[i]?.notes ?? []) {
      any = true;
      if (n.pitch < lo) lo = n.pitch;
      if (n.pitch > hi) hi = n.pitch;
    }
  }
  if (!any) return 36;
  const bottom = Math.max(24, Math.min(84, lo - 3));
  if (hi > bottom + 22) return Math.max(24, Math.min(84, hi - 20));
  return bottom;
}

const DEFAULT_MACROS: ParamId[] = ["fltFreq", "fltReso", "fltEnv", "drive", "feedback", "harm", "delay", "reverb"];

function cleanUses(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (key in PARAMS && typeof value === "number" && value > 0 && Number.isFinite(value)) out[key] = Math.floor(value);
  }
  return out;
}

function cleanUsedAt(raw: unknown): Record<string, number> {
  if (!raw || typeof raw !== "object") return {};
  const out: Record<string, number> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (key in PARAMS && typeof value === "number" && value > 0 && Number.isFinite(value)) out[key] = value;
  }
  return out;
}

/** Most-used personal tweaks first. 101 uses sits above 100. Equal counts go to the knob touched last. */
export function rankMacros(uses: Record<string, number>, usedAt: Record<string, number>): ParamId[] {
  const ranked = (Object.keys(PARAMS) as ParamId[])
    .filter((id) => (uses[id] ?? 0) > 0)
    .sort((a, b) => (uses[b] ?? 0) - (uses[a] ?? 0) || (usedAt[b] ?? 0) - (usedAt[a] ?? 0));
  const out: ParamId[] = [];
  for (const id of ranked) {
    if (out.length === 8) break;
    out.push(id);
  }
  for (const id of DEFAULT_MACROS) {
    if (out.length === 8) break;
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

const KEY = "carrier.v1";
let sysexBurst = 0;

function cleanRotary(raw: unknown): RotaryStep[] | undefined {
  if (!Array.isArray(raw) || raw.length !== 16) return undefined;
  const out: RotaryStep[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") return undefined;
    const row = item as Record<string, unknown>;
    if (typeof row.pitch !== "number" || typeof row.vel !== "number") return undefined;
    out.push({
      on: row.on === true,
      pitch: Math.max(0, Math.min(127, Math.round(row.pitch))),
      vel: Math.max(1, Math.min(127, Math.round(row.vel))),
    });
  }
  return out;
}

function clampNum(value: unknown, min: number, max: number, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
}

function loadPersisted(): Partial<State> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return {};
    const data = JSON.parse(raw) as Partial<State> & { knobUses?: unknown; knobUsedAt?: unknown };
    return {
      library: data.library ?? [],
      channels: data.channels ?? [1, 2, 3, 4],
      fxChannel: data.fxChannel ?? 5,
      protocol: data.protocol ?? "both",
      tempo: data.tempo ?? 124,
      rotary: cleanRotary(data.rotary),
      rotaryDivision: clampNum(data.rotaryDivision, 0.5, 8, 1),
      rotaryGate: clampNum(data.rotaryGate, 1, 16, 1),
      rotaryOct: clampNum(data.rotaryOct, -3, 3, 0),
      rotaryProb: clampNum(data.rotaryProb, 0, 100, 100),
      knobUses: cleanUses(data.knobUses),
      knobUsedAt: cleanUsedAt(data.knobUsedAt),
    };
  } catch {
    return {};
  }
}

async function push(patch: Patch, ids: ParamId[], channel: number, protocol: Protocol) {
  if (!midi.output) return 0;
  await midi.writePatch(patch, ids, channel, protocol, 8);
  return ids.length;
}

function wroteStatus(n: number, channel: number, track: number) {
  return n
    ? `Wrote ${n} parameters to the Digitone, channel ${channel}, track ${track}.`
    : "The patch is on screen, but nothing was sent. Press Connect and choose the Digitone USB port.";
}

async function applyDump(bytes: number[], channel: number, protocol: Protocol, base: Patch) {
  const sent = midi.sendSysex(bytes);
  const picked = patchFromDump(bytes);
  const patch = { ...base };
  const ids: ParamId[] = [];
  for (const [id, value] of Object.entries(picked)) {
    if (!(id in PARAMS)) continue;
    patch[id as ParamId] = value;
    ids.push(id as ParamId);
  }
  engine.setPatch(patch);
  const n = ids.length && midi.output ? await push(patch, ids, channel, protocol) : 0;
  return { sent, n, patch };
}

export const useCarrier = create<State>((set, get) => {
  const persisted = loadPersisted();
  const patch = initPatch();
  const knobUses = persisted.knobUses ?? {};
  const knobUsedAt = persisted.knobUsedAt ?? {};
  return {
    patch,
    name: "Init tone",
    notes:
      "Init is algorithm 2, ratios at 1.00, filter mostly open. Generate designs a sound here. Generate MIDI writes it to the Digitone.",
    role: "bass",
    genre: "techno",
    characters: [],
    seed: 11,
    page: "syn1",
    sub: 1,
    track: 1,
    channels: persisted.channels ?? [1, 2, 3, 4],
    fxChannel: persisted.fxChannel ?? 5,
    autoChannel: 16,
    useAuto: true,
    protocol: persisted.protocol ?? "both",
    sendNotes: true,
    sendClock: false,
    audition: true,
    tempo: persisted.tempo ?? 124,
    swing: 50,
    playing: false,
    playhead: 0,
    length: 16,
    steps: emptySteps(),
    root: 48,
    scale: "major",
    customDegrees: [0, 2, 4, 5, 7, 9, 11],
    prob: 100,
    division: 1,
    oct: 0,
    gate: 1,
    rotary: persisted.rotary ?? defaultRotary(),
    rotaryPlaying: false,
    rotaryHead: 0,
    rotaryDivision: persisted.rotaryDivision ?? 1,
    rotaryGate: persisted.rotaryGate ?? 1,
    rotaryOct: persisted.rotaryOct ?? 0,
    rotaryProb: persisted.rotaryProb ?? 100,
    density: 0.72,
    viewBottom: 48,
    status: "Audition is local. Generate MIDI writes CC and NRPN to the connected Digitone. Knobs still follow live once MIDI is connected.",
    writing: false,
    library: persisted.library ?? [],
    pushFx: false,
    midiOpen: false,
    macros: rankMacros(knobUses, knobUsedAt),
    knobUses,
    knobUsedAt,
    currentSoundId: null,
    currentSyx: null,
    receiving: false,
    likesOn: true,
    source: "fresh",
    character: "",
    pack: "all",
    origin: "all",
    freedom: 30,
    presetIndex: null,
    undoLeft: 0,
    markedFav: false,
    libraryRev: 0,
    set: (p) => set(p),
    channel: () => {
      const s = get();
      return s.useAuto ? s.autoChannel : s.channels[s.track - 1]!;
    },
    setParam: (id, value) => {
      const def = PARAMS[id];
      const v = Math.max(def.min, Math.min(def.max, value));
      const now = Date.now();
      let undoLeft = get().undoLeft;
      if (gesture.id !== id || now - gesture.at > 500) {
        undoLeft = remember(get().patch);
        gesture = { id, at: now };
      } else gesture.at = now;
      const patch = { ...get().patch, [id]: v };
      set({ patch, undoLeft });
      engine.setPatch(patch);
      if (!get().writing) {
        const s = get();
        const ch = def.bus === "fx" ? s.fxChannel : s.channel();
        midi.param(def, v, ch, s.protocol);
      }
    },
    noteKnob: (id) => {
      if (!(id in PARAMS)) return;
      const uses = { ...get().knobUses, [id]: (get().knobUses[id] ?? 0) + 1 };
      const usedAt = { ...get().knobUsedAt, [id]: Date.now() };
      set({ knobUses: uses, knobUsedAt: usedAt, macros: rankMacros(uses, usedAt) });
    },
    setMacro: (slot, id) => {
      const macros = [...get().macros];
      if (slot < 0 || slot >= macros.length) return;
      macros[slot] = id;
      set({ macros });
    },
    generate: async () => {
      const s = get();
      const undoLeft = remember(s.patch);
      const seed = (Math.floor(Math.random() * 9000) + 1) ^ (Date.now() & 1023);
      set({ writing: true, undoLeft, status: "Designing a Digitone sound…" });
      const made = await prepareSound({
        role: s.role,
        character: s.characters[0] ?? "",
        characters: s.characters,
        source: s.source,
        likesOn: s.likesOn,
        pack: s.pack,
        origin: s.origin,
        freedom: s.freedom,
        seed,
        current: s.patch,
        saved: savedVeins(s.library),
      });
      const low = made.role === "bass" || made.role === "acid" || made.role === "kick" ? 48 : made.role === "hat" ? 72 : 60;
      if (!made.bytes) {
        set({ writing: false, status: "Could not encode a Digitone dump from the template." });
        return;
      }
      set({
        name: made.name,
        notes: made.notes,
        seed,
        role: made.role,
        viewBottom: low,
        writing: true,
        currentSyx: bytesToB64(made.bytes),
        status: `Sending “${made.name}” on auto channel ${get().autoChannel}…`,
      });
      const applied = await applyDump(made.bytes, get().autoChannel, get().protocol, made.patch);
      set({
        patch: applied.patch,
        writing: false,
        status: applied.sent
          ? `${made.notes} Sent “${made.name}” and wrote ${applied.n} parameters on auto channel ${get().autoChannel}. The Digitone must be in SysEx Receive.`
          : `${made.notes} SysEx was blocked. Wrote ${applied.n} parameters as CC/NRPN on auto channel ${get().autoChannel}.`,
      });
    },
    myPresets: async () => {
      const s = get();
      const seed = (Math.floor(Math.random() * 9000) + 1) ^ (Date.now() & 1023);
      set({ writing: true, status: "Loading a sound from your SysEx import…" });
      const sound = await originalFromBank(s.role, s.characters, seed, s.pack, s.origin);
      if (!sound.bytes) {
        set({ writing: false, status: sound.notes });
        return;
      }
      set({
        name: sound.name,
        notes: sound.notes,
        seed,
        writing: true,
        currentSyx: bytesToB64(sound.bytes),
        status: `Sending “${sound.name}” from your import…`,
      });
      const applied = await applyDump(sound.bytes, get().autoChannel, get().protocol, get().patch);
      set({
        patch: applied.patch,
        writing: false,
        status: applied.sent
          ? `${sound.notes} Sent unchanged and wrote ${applied.n} parameters on auto channel ${get().autoChannel}.`
          : `${sound.notes} SysEx was blocked. Wrote ${applied.n} parameters as CC/NRPN on auto channel ${get().autoChannel}.`,
      });
    },
    loadBankPreset: async (index) => {
      const undoLeft = remember(get().patch);
      const vein = await presetAt(index);
      if (!vein?.bytes) {
        set({ status: "That preset has no Digitone dump." });
        return;
      }
      const notes = `${vein.name}. Tags: ${vein.tags.join(", ") || vein.role}.`;
      set({
        writing: true,
        presetIndex: index,
        name: vein.name,
        notes,
        markedFav: vein.tags.includes("FAV"),
        currentSyx: bytesToB64(vein.bytes),
        undoLeft,
        status: `Sending “${vein.name}”…`,
      });
      const applied = await applyDump(vein.bytes, get().autoChannel, get().protocol, get().patch);
      set({
        patch: applied.patch,
        writing: false,
        status: applied.sent
          ? `Loaded “${vein.name}” on auto channel ${get().autoChannel}.`
          : `“${vein.name}” is on screen. Connect the Digitone to load it on the machine.`,
      });
    },
    surprise: async () => {
      const { veins } = await bankVeins();
      const s = get();
      const pool = veins.filter((vein) => vein.bank && vein.bytes && (s.origin === "all" || vein.origin === s.origin));
      const bag = pool.length ? pool : veins.filter((vein) => vein.bank && vein.bytes);
      if (!bag.length) {
        set({ status: "No presets loaded to pick from." });
        return;
      }
      const pick = bag[Math.floor(Math.random() * bag.length)]!;
      const index = veins.indexOf(pick);
      await get().loadBankPreset(index);
    },
    undo: async () => {
      const prev = history.pop();
      if (!prev) {
        set({ undoLeft: 0, status: "Nothing to undo." });
        return;
      }
      const current = get().patch;
      const ids = (Object.keys(PARAMS) as ParamId[]).filter((id) => current[id] !== prev[id]);
      restoring = true;
      set({ patch: prev, undoLeft: history.length, writing: true, status: "Undoing…" });
      engine.setPatch(prev);
      const s = get();
      const trackIds = ids.filter((id) => PARAMS[id]?.bus !== "fx");
      const fxIds = ids.filter((id) => PARAMS[id]?.bus === "fx");
      if (trackIds.length) await push(prev, trackIds, s.channel(), s.protocol);
      if (fxIds.length) await push(prev, fxIds, s.fxChannel, s.protocol);
      restoring = false;
      set({ writing: false, status: ids.length ? `Undid ${ids.length} controls. ${history.length} left.` : "Undid that move." });
    },
    saveCurrent: async (favourite = false) => {
      const s = get();
      const { template } = await bankVeins();
      const base = s.currentSyx ? decodeSyx(s.currentSyx) : template;
      const decoded = decodeSound(base);
      if (!decoded) {
        set({ status: "Could not save. Generate or load a sound first." });
        return;
      }
      const tags = tagsFromDecoded(decoded).filter((tag) => tag !== "MINE" && tag !== "FAV");
      const roleTags = new Set(Object.values(ROLE_TAG));
      if (!tags.some((tag) => roleTags.has(tag)) && ROLE_TAG[s.role]) tags.push(ROLE_TAG[s.role]!);
      tags.push("MINE");
      const fav = favourite || s.markedFav;
      if (fav) tags.push("FAV");
      const name = (s.name || "MARK SOUND").replace(/[^\x20-\x7e]/g, "").trim().slice(0, 15) || "MARK SOUND";
      const bytes = encodeSound(base, s.patch, name, tags);
      if (!bytes) {
        set({ status: "Could not encode this sound." });
        return;
      }
      storeMarkdb({ id: 1_000_000 + (Date.now() % 1_000_000), name, tags, syx: bytesToB64(bytes), pack: "markdb" });
      resetVeins();
      const { veins } = await bankVeins();
      const index = veins.findIndex((vein) => vein.origin === "markdb" && vein.name === name);
      set({
        name,
        markedFav: fav,
        currentSyx: bytesToB64(bytes),
        libraryRev: s.libraryRev + 1,
        origin: "markdb",
        pack: "all",
        presetIndex: index >= 0 ? index : s.presetIndex,
        status: fav
          ? `Saved “${name}” to MarkDB Sounds, tagged Mine and Favourite.`
          : `Saved “${name}” to MarkDB Sounds, tagged Mine.`,
      });
    },
    exportMarkdb: () => {
      const bytes = markdbBytes();
      if (!bytes.length) {
        set({ status: "MarkDB Sounds is empty. Save a patch first." });
        return;
      }
      const blob = new Blob([Uint8Array.from(bytes)], { type: "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "MarkDB-Sounds.syx";
      a.click();
      URL.revokeObjectURL(url);
      set({ status: "Downloaded MarkDB-Sounds.syx." });
    },
    scramble: async (ids) => {
      const undoLeft = remember(get().patch);
      const patch = { ...get().patch };
      for (const id of ids) {
        const def = PARAMS[id];
        patch[id] = def.min + Math.floor(Math.random() * (def.max - def.min + 1));
      }
      set({ patch, undoLeft, writing: true, status: "Randomising this menu…" });
      engine.setPatch(patch);
      const s = get();
      const trackIds = ids.filter((id) => PARAMS[id]?.bus !== "fx");
      const fxIds = ids.filter((id) => PARAMS[id]?.bus === "fx");
      if (trackIds.length) await push(patch, trackIds, s.channel(), s.protocol);
      if (fxIds.length) await push(patch, fxIds, s.fxChannel, s.protocol);
      set({ writing: false, status: "Menu randomised. Undo puts it back." });
    },
    sendCurrentSysex: () => {
      const syx = get().currentSyx;
      if (!syx) {
        set({ status: "Nothing to send yet. Generate an original, pick one of your presets, or receive a dump first." });
        return;
      }
      void (async () => {
        const applied = await applyDump(decodeSyx(syx), get().channel(), get().protocol, get().patch);
        set({
          patch: applied.patch,
          status: applied.sent
            ? `Sent “${get().name}” and wrote ${applied.n} parameters on channel ${get().channel()}.`
            : "Not sent. Press Connect and allow SysEx for this page.",
        });
      })();
    },
    toggleReceive: () => {
      const on = !get().receiving;
      if (on) {
        sysexBurst = 0;
        if (!midi.access) void midi.connect();
      }
      set({
        receiving: on,
        status: on
          ? "Listening. On the Digitone: GLOBAL → SYSEX DUMP → SYSEX SEND → SOUNDS, then YES."
          : "Stopped listening for SysEx.",
      });
    },
    ingestSysex: (bytes) => {
      if (!get().receiving || !isDigitoneSound(bytes)) return;
      sysexBurst += 1;
      const name = soundNameFromSysex(bytes);
      set({
        name,
        currentSyx: bytesToB64(bytes),
        currentSoundId: null,
        notes: "Received from the Digitone. Send SysEx will write this dump back.",
        status: sysexBurst > 1 ? `Received ${sysexBurst} sounds. Showing “${name}”.` : `Received “${name}”.`,
      });
    },
    likeCurrent: () => {
      const s = get();
      saveVote("like", voteFrom(s.role, s.name, s.patch));
      set({ status: `Liked “${s.name}”. Later ${s.role} patches lean toward it.` });
    },
    dislikeCurrent: () => {
      const s = get();
      saveVote("dislike", voteFrom(s.role, s.name, s.patch));
      set({ status: `Disliked “${s.name}”. Later ${s.role} patches step away from this one. The bank sound stays.` });
    },
    randomize: async () => {
      const role = ROLES[Math.floor(Math.random() * ROLES.length)]!.id;
      const genre = GENRES[Math.floor(Math.random() * GENRES.length)]!.id;
      const characters = [CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)]!];
      set({ role, genre, characters });
      await get().generate();
    },
    loadArchetype: async (index) => {
      const a = ARCHETYPES[index];
      if (!a) return;
      const recipe = archetypeRecipe(index);
      set({
        patch: recipe.patch,
        name: recipe.name,
        notes: recipe.notes,
        role: a.role,
        genre: a.genre,
        characters: [...a.characters],
        seed: a.seed,
        root: recipe.root,
        scale: recipe.scale,
        density: recipe.density,
        pushFx: recipe.pushFx,
        writing: true,
        status: `Writing ${recipe.name} to the Digitone…`,
      });
      engine.setPatch(recipe.patch);
      const n = await push(recipe.patch, SOUND_IDS, get().channel(), get().protocol);
      set({ writing: false, status: wroteStatus(n, get().channel(), get().track) });
    },
    vary: async () => {
      const s = get();
      const seed = s.seed + 17;
      const patch = varyPatch(s.patch, seed);
      set({ patch, seed, writing: true, status: "Writing the variation to the Digitone…" });
      engine.setPatch(patch);
      const n = await push(patch, SOUND_IDS, get().channel(), s.protocol);
      set({ writing: false, status: wroteStatus(n, get().channel(), s.track) });
    },
    resend: async () => {
      const s = get();
      set({ writing: true, status: "Generating MIDI for the current sound…" });
      const n = await push(s.patch, SOUND_IDS, get().channel(), s.protocol);
      set({
        writing: false,
        status: n
          ? `Generated MIDI: ${n} parameters on channel ${get().channel()}, track ${s.track}.`
          : "Nothing sent. Connect the Digitone, then Generate MIDI.",
      });
    },
    sendFx: async () => {
      const s = get();
      set({ writing: true, status: "Writing the global FX bus…" });
      const n = await push(s.patch, FX_IDS, s.fxChannel, s.protocol);
      set({
        writing: false,
        status: n ? `FX bus written on channel ${s.fxChannel}. This is global.` : "FX changes are in the audition only until MIDI is connected.",
      });
    },
    applyFx: async (values, label) => {
      const s = get();
      const undoLeft = remember(s.patch);
      const patch = { ...s.patch, ...values };
      const ids = Object.keys(values) as ParamId[];
      const fxIds = ids.filter((id) => PARAMS[id]?.bus === "fx");
      const trackIds = ids.filter((id) => PARAMS[id]?.bus !== "fx");
      set({ patch, undoLeft, writing: true, status: label });
      engine.setPatch(patch);
      if (fxIds.length) await push(patch, fxIds, s.fxChannel, s.protocol);
      if (trackIds.length) await push(patch, trackIds, get().channel(), s.protocol);
      set({
        writing: false,
        status: midi.output
          ? fxIds.length && trackIds.length
            ? `${label} Sound on channel ${get().channel()}, FX on channel ${s.fxChannel}.`
            : fxIds.length
              ? `${label} Sent on FX channel ${s.fxChannel}.`
              : `${label} Sent on channel ${get().channel()}.`
          : `${label} Audition only until the Digitone is connected.`,
      });
    },
    applyExternal: async (patch, name, notes) => {
      const s = get();
      set({ patch, name, notes, writing: true, status: `Writing ${name} to the Digitone…` });
      engine.setPatch(patch);
      const n = await push(patch, SOUND_IDS, get().channel(), s.protocol);
      set({ writing: false, status: wroteStatus(n, get().channel(), s.track) });
    },
    save: () => {
      const s = get();
      const item: SavedPatch = {
        id: `${Date.now()}`,
        name: s.name,
        notes: s.notes,
        patch: s.patch,
        role: (ROLES.some((r) => r.id === s.role) ? s.role : "bass") as RoleId,
        genre: s.genre,
      };
      const library = [item, ...s.library].slice(0, 24);
      set({ library, status: `Saved “${s.name}” in this browser.` });
    },
    loadSaved: async (id) => {
      const s = get();
      const item = s.library.find((x) => x.id === id);
      if (!item) return;
      set({
        patch: item.patch,
        name: item.name,
        notes: item.notes,
        role: item.role,
        genre: item.genre,
        writing: true,
        status: `Writing ${item.name}…`,
      });
      engine.setPatch(item.patch);
      const n = await push(item.patch, SOUND_IDS, get().channel(), get().protocol);
      set({ writing: false, status: wroteStatus(n, get().channel(), get().track) });
    },
    setLength: (n) => {
      const s = get();
      const steps = extendSteps(s.steps, s.length, n, mulberry32(s.seed));
      set({ length: n, steps });
    },
    rollPattern: () => {
      const s = get();
      const seed = s.seed + 1;
      const steps = generatePattern({
        role: s.role,
        genre: s.genre,
        root: s.root,
        scale: s.scale,
        length: s.length,
        density: s.density,
        seed,
      });
      set({ steps, seed, viewBottom: frameFor(steps, s.length), status: "New pattern in the roll. The sound was left alone." });
    },
    duplicateRoll: () => {
      const s = get();
      const copy = (notes: Step["notes"]) => notes.map((n) => ({ ...n }));
      const steps = s.steps.map((st) => ({ notes: copy(st.notes) }));
      if (s.length >= 64) {
        for (let i = 0; i < 32; i++) steps[32 + i] = { notes: copy(steps[i]!.notes) };
        set({ steps, status: "Duplicated the first 32 steps onto the last 32." });
        return;
      }
      const next = Math.min(64, s.length * 2);
      for (let i = 0; i < s.length; i++) steps[s.length + i] = { notes: copy(steps[i]!.notes) };
      set({ steps, length: next, status: `Duplicated ${s.length} steps out to ${next}.` });
    },
    toggleNote: (step, pitch) => {
      const steps = get().steps.map((st, i) => {
        if (i !== step) return st;
        const exists = st.notes.some((n) => n.pitch === pitch);
        return {
          notes: exists ? st.notes.filter((n) => n.pitch !== pitch) : [...st.notes, { pitch, vel: 104, len: 1 }],
        };
      });
      set({ steps });
    },
  };
});

if (typeof window !== "undefined") {
  useCarrier.subscribe((s) => {
    const blob = {
      library: s.library,
      channels: s.channels,
      fxChannel: s.fxChannel,
      autoChannel: s.autoChannel,
      protocol: s.protocol,
      tempo: s.tempo,
      rotary: s.rotary,
      rotaryDivision: s.rotaryDivision,
      rotaryGate: s.rotaryGate,
      rotaryOct: s.rotaryOct,
      rotaryProb: s.rotaryProb,
      knobUses: s.knobUses,
      knobUsedAt: s.knobUsedAt,
    };
    localStorage.setItem(KEY, JSON.stringify(blob));
  });
  engine.setPatch(useCarrier.getState().patch);
}
