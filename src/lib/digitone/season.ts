/** Digitone sound lab. A real preset is the sound. Envelopes, filter, and effects move a little. */
import { initPatch, RATIO_A, RATIO_C, type Patch } from "./params";
import {
  DN_TAGS,
  SOUND_BYTE,
  decodeSound,
  decodeSyx,
  encodeSound,
  loadLibrary,
  loadMarkdb,
  nameFromDecoded,
  tagsFromDecoded,
} from "./sysex";

export type SourceId = "fresh" | "input" | "mine" | "favourite";

export type Vein = {
  name: string;
  role: string;
  values: Record<string, number>;
  bank: boolean;
  tags: string[];
  favourite: boolean;
  named: boolean;
  bytes?: number[];
  roles: string[];
  pack: string;
  origin: string;
};

export type Vote = { role: string; name: string; values: Record<string, number> };

export const PACKS = [
  { id: "all", label: "All" },
  { id: "bass", label: "Bass" },
  { id: "lead", label: "Lead" },
  { id: "pad", label: "Pad" },
  { id: "keys", label: "Keys" },
  { id: "chord", label: "Chord" },
  { id: "brass", label: "Brass" },
  { id: "strings", label: "Strings" },
  { id: "texture", label: "Texture" },
  { id: "kick", label: "Kick" },
  { id: "snare", label: "Snare" },
  { id: "hat", label: "Hi-Hat" },
  { id: "perc", label: "Percussion" },
  { id: "fx", label: "Sound Fx" },
] as const;

export const LIBRARIES = [
  { id: "all", label: "All" },
  { id: "backup", label: "Backup" },
  { id: "tubefund", label: "Tubefund" },
  { id: "uncanny", label: "Uncanny Valley" },
  { id: "juno", label: "Juno" },
  { id: "unison", label: "Unison" },
  { id: "markdb", label: "MarkDB Sounds" },
] as const;

function packOf(role: string) {
  if (role === "acid" || role === "sub" || role === "reese") return "bass";
  return PACKS.some((p) => p.id === role) ? role : "fx";
}

function inOrigin(vein: Vein, origin: string) {
  if (!origin || origin === "all") return vein.origin !== "hand";
  return vein.origin === origin;
}

function inPack(vein: Vein, pack: string) {
  if (!pack || pack === "all") return vein.pack !== "hand";
  return vein.pack === pack;
}

const BLEND = [
  "feedback", "mix", "aLev", "bLev", "aAtk", "aDec", "aEnd", "bAtk", "bDec", "bEnd",
  "fltFreq", "fltReso", "fltEnv", "fltAtk", "fltDec", "fltSus", "fltRel",
  "ampAtk", "ampDec", "ampSus", "drive", "pan", "chorus", "delay", "reverb",
] as const;

const WEAK = new Set(["fltFreq"]);
const DRUMS = new Set(["kick", "snare", "hat", "perc"]);

const TAG_ROLE: Record<string, string> = {
  BASS: "bass",
  LEAD: "lead",
  PAD: "pad",
  TXTR: "texture",
  CRD: "chord",
  BRAS: "brass",
  STRI: "strings",
  KICK: "kick",
  SNAR: "snare",
  HHAT: "hat",
  CYMB: "hat",
  PERC: "perc",
  SFX: "fx",
  ATMO: "pad",
  EVOL: "pad",
  ARP: "lead",
};

export const ROLE_TAG: Record<string, string> = {
  bass: "BASS",
  sub: "BASS",
  acid: "BASS",
  reese: "BASS",
  lead: "LEAD",
  pad: "PAD",
  strings: "STRI",
  keys: "CRD",
  chord: "CRD",
  brass: "BRAS",
  texture: "TXTR",
  fx: "SFX",
  kick: "KICK",
  snare: "SNAR",
  hat: "HHAT",
  perc: "PERC",
};

const CHAR_TAG: Record<string, string> = {
  deep: "DEEP",
  dark: "DARK",
  bright: "BRGT",
  hard: "HARD",
  soft: "SOFT",
  vintage: "VNTG",
  epic: "EPIC",
  noisy: "NOIS",
  glitch: "GLCH",
  atmo: "ATMO",
  evolving: "EVOL",
  expressive: "EXPR",
  fail: "FAIL",
  sync: "LOOP",
};

const UI_TAG: Record<string, { role?: string; source?: SourceId; character?: string }> = {
  Bass: { role: "bass" },
  Lead: { role: "lead" },
  Pad: { role: "pad" },
  Texture: { role: "texture" },
  Chord: { role: "chord" },
  Keys: { role: "keys" },
  Brass: { role: "brass" },
  Strings: { role: "strings" },
  Transient: { role: "perc" },
  "Sound Fx": { role: "fx" },
  Kick: { role: "kick" },
  Snare: { role: "snare" },
  "Hi-Hat": { role: "hat" },
  Percussion: { role: "perc" },
  Atmosphere: { role: "pad", character: "atmo" },
  Evolving: { role: "pad", character: "evolving" },
  Noisy: { role: "fx", character: "noisy" },
  Glitch: { role: "fx", character: "glitch" },
  Hard: { character: "hard" },
  Soft: { character: "soft" },
  Expressive: { character: "expressive" },
  Deep: { character: "deep" },
  Dark: { character: "dark" },
  Bright: { character: "bright" },
  Vintage: { character: "vintage" },
  Acid: { role: "acid", character: "acid" },
  Epic: { character: "epic" },
  Fail: { character: "fail" },
  "Tempo Sync": { character: "sync" },
  Input: { source: "input" },
  Mine: { source: "mine" },
  Favourite: { source: "favourite" },
};

const ROLE_WORD: Record<string, string> = {
  bass: "bass",
  lead: "lead",
  pad: "pad",
  keys: "keys",
  chord: "chord",
  brass: "brass",
  strings: "strings",
  kick: "kick",
  snare: "snare",
  hat: "hat",
  perc: "perc",
  fx: "fx",
  acid: "acid",
  texture: "texture",
};

export function interpretTag(tag: string): { role?: string; source?: SourceId; character?: string } {
  return UI_TAG[tag] ?? {};
}

const LIKE_KEY = "carrier.gen.likes";
const DISLIKE_KEY = "carrier.gen.dislikes";

export function loadVotes(kind: "like" | "dislike"): Vote[] {
  try {
    const raw = localStorage.getItem(kind === "like" ? LIKE_KEY : DISLIKE_KEY);
    const list = raw ? (JSON.parse(raw) as Vote[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function saveVote(kind: "like" | "dislike", vote: Vote) {
  const list = loadVotes(kind).filter((v) => v.name !== vote.name);
  list.unshift(vote);
  localStorage.setItem(kind === "like" ? LIKE_KEY : DISLIKE_KEY, JSON.stringify(list.slice(0, 40)));
}

function mulberry(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function nearestRatio(table: readonly number[], target: number) {
  let best = 0;
  let err = Infinity;
  table.forEach((n, i) => {
    const d = Math.abs(n - target);
    if (d < err) {
      err = d;
      best = i;
    }
  });
  return best;
}

function rolesOf(tags: string[], name: string): string[] {
  const roles = new Set<string>();
  for (const tag of tags) {
    const role = TAG_ROLE[tag];
    if (role) roles.add(role);
  }
  const n = name.toLowerCase();
  if (/\bkick\b|\bbd\b/.test(n)) roles.add("kick");
  if (/snare|\bsnr\b/.test(n)) roles.add("snare");
  if (/hat|hh\b|cym/.test(n)) roles.add("hat");
  if (/perc|tom|rim/.test(n)) roles.add("perc");
  if (/bass|\bsub\b/.test(n)) roles.add("bass");
  if (/lead/.test(n)) roles.add("lead");
  if (/pad|atmo/.test(n)) roles.add("pad");
  if (/acid/.test(n)) roles.add("acid");
  if (/string/.test(n)) roles.add("strings");
  if (/brass|horn|trumpet/.test(n)) roles.add("brass");
  if (/piano|keys|organ|\bep\b/.test(n)) roles.add("keys");
  if (/chord/.test(n)) roles.add("chord");
  if (/\bfx\b|noise/.test(n)) roles.add("fx");
  return [...roles];
}

function roleOf(tags: string[], name: string): string {
  for (const tag of ["KICK", "SNAR", "HHAT", "CYMB", "PERC", "BASS", "LEAD", "PAD", "CRD", "BRAS", "STRI", "TXTR", "SFX"]) {
    if (tags.includes(tag) && TAG_ROLE[tag]) return TAG_ROLE[tag]!;
  }
  return rolesOf([], name)[0] ?? "unknown";
}

function silent(values: Record<string, number>) {
  const level = (values.aLev ?? 0) + (values.bLev ?? 0);
  const amp = values.ampSus ?? 0;
  return level < 12 && amp < 8;
}

let veinCache: Vein[] | null = null;
let templateCache: number[] | null = null;

export function resetVeins() {
  veinCache = null;
  templateCache = null;
}

export async function bankVeins(): Promise<{ veins: Vein[]; template: number[] }> {
  if (veinCache && templateCache) return { veins: veinCache, template: templateCache };
  const lib = [...(await loadLibrary()), ...loadMarkdb()];
  const veins: Vein[] = [];
  const seen = new Set<string>();
  let template: number[] | null = null;
  for (const sound of lib) {
    const bytes = decodeSyx(sound.syx);
    const data = decodeSound(bytes);
    if (!data) continue;
    if (!template) template = bytes;
    const tags = tagsFromDecoded(data);
    const name = nameFromDecoded(data) || sound.name;
    const roles = rolesOf(tags, name);
    let role = roleOf(tags, name);
    const values: Record<string, number> = {};
    for (const key of BLEND) {
      const at = SOUND_BYTE[key];
      if (at != null) values[key] = data[at] ?? 0;
    }
    values.algo = Math.min(7, data[SOUND_BYTE.algo] ?? 0);
    values.fltType = Math.min(3, data[SOUND_BYTE.fltType] ?? 1);
    values.ratioC = Math.min(18, data[SOUND_BYTE.ratioC] ?? 0);
    values.ratioA = Math.min(36, data[SOUND_BYTE.ratioA] ?? 0);
    const mark = sound.pack === "markdb";
    if (!mark && (role === "unknown" || (!name && silent(values)))) continue;
    if (role === "unknown") role = "fx";
    const sig = mark ? `markdb|${sound.id}|${name}` : `${role}|${name}|${values.algo}|${values.aLev}|${values.ampSus}`;
    if (seen.has(sig)) continue;
    seen.add(sig);
    veins.push({
      name,
      role,
      roles: roles.length ? roles : [role],
      values,
      bank: true,
      tags,
      favourite: tags.includes("FAV"),
      named: /^MG\b/i.test(name),
      bytes,
      pack: packOf(role),
      origin: sound.pack || "backup",
    });
  }
  veins.push(...HAND);
  veinCache = veins;
  templateCache = template ?? (lib[0] ? decodeSyx(lib[0].syx) : []);
  return { veins, template: templateCache };
}

const HAND: Vein[] = [
  { name: "Hand bass", role: "bass", roles: ["bass"], bank: false, tags: ["BASS"], favourite: false, named: false, pack: "hand", origin: "hand", values: { feedback: 22, mix: 64, aLev: 96, bLev: 36, aAtk: 0, aDec: 48, aEnd: 20, bAtk: 0, bDec: 36, bEnd: 0, fltAtk: 0, fltDec: 40, fltSus: 48, fltRel: 28, ampAtk: 0, ampDec: 36, ampSus: 90, pan: 64, algo: 1, fltType: 1 } },
  { name: "Hand lead", role: "lead", roles: ["lead"], bank: false, tags: ["LEAD"], favourite: false, named: false, pack: "hand", origin: "hand", values: { feedback: 40, mix: 80, aLev: 100, bLev: 48, aAtk: 0, aDec: 28, aEnd: 10, bAtk: 0, bDec: 24, bEnd: 0, fltAtk: 8, fltDec: 24, fltSus: 40, fltRel: 20, ampAtk: 0, ampDec: 30, ampSus: 70, pan: 64, algo: 2, fltType: 1 } },
  { name: "Hand pad", role: "pad", roles: ["pad"], bank: false, tags: ["PAD"], favourite: false, named: false, pack: "hand", origin: "hand", values: { feedback: 8, mix: 70, aLev: 70, bLev: 60, aAtk: 40, aDec: 70, aEnd: 50, bAtk: 50, bDec: 80, bEnd: 40, fltAtk: 36, fltDec: 64, fltSus: 70, fltRel: 60, ampAtk: 48, ampDec: 70, ampSus: 100, pan: 64, algo: 4, fltType: 1 } },
  { name: "Hand kick", role: "kick", roles: ["kick"], bank: false, tags: ["KICK"], favourite: false, named: false, pack: "hand", origin: "hand", values: { feedback: 12, mix: 64, aLev: 120, bLev: 20, aAtk: 0, aDec: 16, aEnd: 0, bAtk: 0, bDec: 12, bEnd: 0, fltAtk: 0, fltDec: 14, fltSus: 0, fltRel: 10, ampAtk: 0, ampDec: 18, ampSus: 0, pan: 64, algo: 0, fltType: 1 } },
];

function designPatch(role: string, characters: string[], seed: number): Patch {
  const rand = mulberry(seed);
  const p = initPatch();
  const n = (a: number, b: number) => a + Math.floor(rand() * (b - a + 1));
  const has = (id: string) => characters.includes(id);
  const acid = has("acid") || role === "acid";
  p.ratioC = 3;
  p.ratioA = nearestRatio(RATIO_A, role === "keys" ? 5 : role === "lead" ? 4 : role === "pad" || role === "strings" ? 1.5 : 2);
  p.feedback = role === "keys" ? n(24, 40) : role === "lead" ? n(32, 52) : role === "pad" ? n(4, 16) : n(14, 28);
  p.mix = 64;
  p.aLev = role === "kick" ? 120 : n(80, 110);
  p.bLev = role === "pad" || role === "strings" ? n(50, 80) : n(24, 55);
  p.aAtk = role === "pad" || role === "strings" ? n(28, 60) : 0;
  p.aDec = n(24, 64);
  p.aEnd = role === "pad" ? n(30, 60) : n(0, 24);
  p.bAtk = p.aAtk;
  p.bDec = p.aDec;
  p.bEnd = p.aEnd;
  p.ampAtk = p.aAtk;
  p.ampDec = role === "kick" || role === "hat" || role === "snare" ? n(8, 22) : n(28, 50);
  p.ampSus = role === "keys" ? n(24, 70) : DRUMS.has(role) ? 0 : n(70, 110);
  p.ampRel = role === "keys" ? n(30, 60) : DRUMS.has(role) ? n(8, 20) : n(24, 48);
  p.fltType = 1;
  p.fltAtk = role === "lead" ? n(4, 16) : role === "pad" ? n(24, 48) : 0;
  p.fltDec = acid ? n(10, 24) : n(28, 56);
  p.fltSus = acid ? n(8, 24) : n(40, 70);
  p.fltRel = n(16, 40);
  p.pan = 64;
  p.fltFreq = role === "keys" ? n(92, 114) : role === "kick" ? n(28, 48) : acid ? n(40, 68) : role === "lead" ? n(78, 112) : role === "pad" || role === "strings" ? n(48, 78) : n(58, 92);
  p.fltReso = acid || has("hard") ? n(84, 118) : role === "kick" ? n(8, 28) : role === "pad" ? n(6, 24) : n(16, 48);
  p.fltEnv = acid ? n(90, 118) : role === "pad" ? n(70, 96) : n(64, 88);
  p.drive = acid || has("hard") ? n(28, 64) : role === "bass" ? n(12, 36) : n(0, 18);
  p.chorus = role === "pad" || role === "strings" || has("vintage") ? n(18, 52) : 0;
  p.delay = DRUMS.has(role) ? 0 : role === "pad" || role === "lead" ? n(8, 32) : n(0, 14);
  p.reverb = role === "keys" ? n(16, 44) : role === "kick" || role === "hat" ? 0 : role === "pad" || role === "strings" ? n(28, 72) : role === "snare" ? n(8, 24) : n(6, 28);
  p.algo = role === "keys" ? 1 : role === "pad" ? 4 : role === "kick" ? 0 : 1;
  if (acid) {
    p.feedback = n(24, 40);
    p.aLev = n(100, 120);
    p.fltType = 1;
  }
  if (has("bright") || role === "lead") p.ratioA = nearestRatio(RATIO_A, 4);
  if (has("dark") || has("deep")) p.feedback = n(8, 18);
  if (has("soft")) p.reverb = Math.max(p.reverb, n(24, 48));
  return p;
}

function valuesOf(patch: Patch): Record<string, number> {
  const out: Record<string, number> = {};
  for (const key of [...BLEND, "algo", "fltType", "ratioC", "ratioA"] as const) out[key] = patch[key];
  return out;
}

function applyValues(patch: Patch, values: Record<string, number>, keys: readonly string[]) {
  for (const key of keys) {
    if (values[key] == null) continue;
    (patch as Record<string, number>)[key] = values[key]!;
  }
}

function blendInto(patch: Patch, vein: Record<string, number>, amount: number) {
  for (const key of BLEND) {
    const from = patch[key as keyof Patch] as number;
    const to = vein[key];
    if (to == null) continue;
    const strength = WEAK.has(key) ? amount * 0.45 : amount;
    const mixed = Math.round(from * (1 - strength) + to * strength);
    (patch as Record<string, number>)[key] = Math.max(0, Math.min(127, mixed));
  }
}

function distance(a: Record<string, number>, b: Record<string, number>) {
  let sum = 0;
  for (const key of BLEND) sum += Math.abs((a[key] ?? 0) - (b[key] ?? 0));
  return sum;
}

function pushAway(patch: Patch, other: Record<string, number>) {
  for (const key of BLEND) {
    const cur = patch[key as keyof Patch] as number;
    const step = cur >= (other[key] ?? cur) ? 6 : -6;
    (patch as Record<string, number>)[key] = Math.max(0, Math.min(127, cur + step));
  }
}

function poolFor(veins: Vein[], role: string) {
  const pack = packOf(role);
  return veins.filter((v) => v.bank && v.pack === pack);
}

function kitSeason(patch: Patch, veins: Vein[], role: string, seed: number, dislikes: Vote[], pack: string) {
  const rand = mulberry(seed ^ 0x51f);
  const bank = poolFor(veins, role);
  const hand = pack === "all" ? HAND.filter((v) => v.role === role || v.pack === packOf(role)) : [];
  let chosen: Vein | null = null;
  for (let i = 0; i < 8; i++) {
    const useBank = bank.length > 0 && (hand.length === 0 || rand() < 0.75);
    const bag = useBank ? bank : hand.length ? hand : bank;
    if (!bag.length) break;
    const vein = bag[Math.floor(rand() * bag.length)]!;
    const trial = { ...valuesOf(patch) };
    for (const key of BLEND) {
      if (vein.values[key] == null) continue;
      trial[key] = Math.round((trial[key] ?? 0) * 0.6 + vein.values[key]! * 0.4);
    }
    const close = dislikes.some((d) => d.role === role && distance(trial, d.values) < 220);
    chosen = vein;
    if (!close) break;
  }
  if (!chosen) return { note: "no vein for this role" };
  blendInto(patch, chosen.values, 0.4);
  if (chosen.values.ratioC != null) patch.ratioC = chosen.values.ratioC;
  if (chosen.values.ratioA != null) patch.ratioA = chosen.values.ratioA;
  if (chosen.bank && rand() < 0.5 && chosen.values.algo != null && chosen.values.algo <= 7) patch.algo = chosen.values.algo;
  if (chosen.bank && rand() < 0.5 && chosen.values.fltType != null) patch.fltType = chosen.values.fltType;
  return { note: `vein ${chosen.name}`, bytes: chosen.bytes, name: chosen.name };
}

function ensureAudible(patch: Patch, role: string, park: boolean) {
  if (role === "keys") {
    if (patch.fltType === 0) patch.fltType = 1;
    if (patch.aLev < 40) patch.aLev = 90;
    if (patch.ampAtk > 48) patch.ampAtk = 6;
    if (patch.ampSus < 16) patch.ampSus = 28;
    if (patch.fltFreq < 70) patch.fltFreq = 96;
  } else if (!DRUMS.has(role)) {
    if (patch.fltType === 0) patch.fltType = 1;
    if (patch.aLev < 48 && patch.bLev < 48) patch.aLev = 84;
    if (patch.ampSus < 36) patch.ampSus = 72;
    if (patch.ampAtk > 96) patch.ampAtk = 24;
    if (patch.fltFreq < 34) patch.fltFreq = 52;
  } else {
    if (patch.aLev < 70) patch.aLev = 110;
    if (patch.ampDec < 8) patch.ampDec = 16;
    if (patch.ampSus > 40) patch.ampSus = 0;
  }
  if (park && (role === "bass" || role === "sub" || role === "acid" || role === "reese")) {
    const c = RATIO_C[patch.ratioC] ?? 1;
    const a = RATIO_A[patch.ratioA] ?? 1;
    if (c < 0.9 || c > 1.2) {
      const interval = a / Math.max(0.25, c);
      patch.ratioC = 3;
      const kept = Math.min(5, Math.max(1, interval));
      if (Math.abs(kept - 1) > 0.2) patch.ratioA = nearestRatio(RATIO_A, kept);
    }
  }
}

function tasteSeason(patch: Patch, veins: Vein[], role: string, seed: number, likes: Vote[], dislikes: Vote[]) {
  const rand = mulberry(seed ^ 0x9e3);
  const roll = Math.floor(rand() * 10);
  const sameLikes = likes.filter((v) => v.role === role);
  const named = veins.filter((v) => v.named && (v.role === role || v.roles.includes(role)));
  const fav = veins.filter((v) => v.favourite && (v.role === role || v.roles.includes(role)));
  let toward: { name: string; values: Record<string, number> } | null = null;
  if (sameLikes.length) {
    if (roll <= 4) toward = sameLikes[Math.floor(rand() * sameLikes.length)]!;
    else if (roll <= 6 && named.length) toward = named[Math.floor(rand() * named.length)]!;
    else if (roll <= 8 && fav.length) toward = fav[Math.floor(rand() * fav.length)]!;
  } else if (roll <= 3 && named.length) toward = named[Math.floor(rand() * named.length)]!;
  else if (roll <= 7 && fav.length) toward = fav[Math.floor(rand() * fav.length)]!;
  if (!toward) return "no extra skew";
  blendInto(patch, toward.values, 0.5);
  const bad = dislikes.find((d) => d.role === role && distance(valuesOf(patch), d.values) < 240);
  if (bad) {
    pushAway(patch, bad.values);
    return `not ${bad.name}`;
  }
  return `toward ${toward.name}`;
}

function learnSeason(patch: Patch, saved: Vein[], role: string, seed: number) {
  const mine = saved.filter((v) => v.role === role || v.roles.includes(role));
  if (!mine.length) return "no saved sounds of this role";
  const vein = mine[Math.floor(mulberry(seed)() * mine.length)]!;
  blendInto(patch, vein.values, 0.4);
  return `learned ${vein.name}`;
}

function nudge(patch: Patch, seed: number) {
  const rand = mulberry(seed);
  for (const key of BLEND) {
    const cur = patch[key as keyof Patch] as number;
    (patch as Record<string, number>)[key] = Math.max(0, Math.min(127, cur + Math.floor(rand() * 17) - 8));
  }
}

const ACID_NAMES = ["ACID FOREVER", "ACID 2009", "ACID DJ ASSAULT", "ACID LINE", "ACID BOOTH"];
const NAMES: Record<string, string[]> = {
  bass: ["DIRTY BASS", "TECHNO BASS", "JAM JAM BASS", "BOOTH BASS", "SPEAK BASS", "NIGHT BASS"],
  acid: ACID_NAMES,
  lead: ["SILVER LEAD", "JAM LEAD", "ROOM LEAD", "LATE LEAD"],
  pad: ["LONG PAD", "AIR PAD", "SLOW PAD", "CHOIR PAD"],
  keys: ["ROOM KEYS", "SOFT KEYS"],
  kick: ["ROOM KICK", "DRY KICK", "BOOTH KICK"],
  snare: ["CLAP SNARE", "TAPE SNARE"],
  hat: ["TIGHT HAT", "OPEN HAT"],
  perc: ["WOOD PERC", "METAL PERC"],
  fx: ["NOISE FX", "BURST FX"],
};

function christen(role: string, characters: string[], seed: number) {
  const bag = characters.includes("acid") || role === "acid" ? ACID_NAMES : NAMES[role] ?? NAMES.lead!;
  return bag[seed % bag.length]!.slice(0, 15);
}

function charScore(vein: Vein, characters: string[]) {
  let n = 0;
  for (const c of characters) {
    if (c === "acid" && /acid/i.test(vein.name)) n++;
    else if (CHAR_TAG[c] && vein.tags.includes(CHAR_TAG[c])) n++;
  }
  return n;
}

function refine(veins: Vein[], characters: string[]) {
  if (!characters.length || !veins.length) return { veins, matched: characters.length };
  const scored = veins.map((vein) => ({ vein, n: charScore(vein, characters) }));
  const full = scored.filter((s) => s.n === characters.length);
  if (full.length) return { veins: full.map((s) => s.vein), matched: characters.length };
  const best = Math.max(...scored.map((s) => s.n));
  if (best <= 0) return { veins, matched: 0 };
  return { veins: scored.filter((s) => s.n === best).map((s) => s.vein), matched: best };
}

function fitsRole(vein: Vein, role: string) {
  if (vein.role === role || vein.roles.includes(role)) return true;
  const tag = ROLE_TAG[role];
  if (tag && vein.tags.includes(tag)) return true;
  const word = ROLE_WORD[role];
  return word ? vein.name.toLowerCase().includes(word) : false;
}

function clamp127(n: number) {
  return Math.max(0, Math.min(127, Math.round(n)));
}

const NUDGE = [
  "aAtk", "aDec", "aEnd", "bAtk", "bDec", "bEnd", "ampAtk", "ampDec", "ampSus",
  "fltFreq", "fltReso", "fltEnv", "fltDec", "chorus", "delay", "reverb",
] as const;

function variationName(name: string, seed: number) {
  const mark = String((Math.abs(seed) % 9) + 1);
  const base = name.replace(/\s+\d$/, "").trim() || "SOUND";
  return `${base.slice(0, 13)} ${mark}`.slice(0, 15);
}

function loadVein(patch: Patch, vein: Vein) {
  applyValues(patch, vein.values, [...BLEND, "algo", "fltType", "ratioC", "ratioA"]);
}

function nudgeByFreedom(patch: Patch, seed: number, freedom: number) {
  const amount = Math.max(1, Math.min(100, freedom)) / 100;
  const rand = mulberry(seed);
  const bag = patch as Record<string, number>;
  const keys = [...NUDGE, "aLev", "bLev", "drive", "feedback", "mix", "pan", "fltAtk", "fltSus", "fltRel"];
  for (const key of keys) {
    const cur = bag[key] ?? 0;
    const span = Math.max(1, Math.round(127 * amount));
    bag[key] = clamp127(cur + Math.floor(rand() * (span * 2 + 1)) - span);
  }
  patch.ratioC = Math.max(0, Math.min(18, Math.round(patch.ratioC + (rand() * 2 - 1) * 18 * amount)));
  patch.ratioA = Math.max(0, Math.min(36, Math.round(patch.ratioA + (rand() * 2 - 1) * 36 * amount)));
  patch.algo = Math.max(0, Math.min(7, Math.round(patch.algo + (rand() * 2 - 1) * 7 * amount)));
  if (rand() < amount) patch.fltType = Math.max(0, Math.min(3, Math.round(patch.fltType + (rand() * 2 - 1) * 3 * amount)));
}

function applyCharacter(patch: Patch, id: string, freedom: number) {
  const s = Math.max(1, Math.min(100, freedom)) / 100;
  const by = (n: number) => Math.max(1, Math.round(n * s));
  if (id === "dark" || id === "deep") {
    patch.fltFreq = clamp127(patch.fltFreq - by(26));
    patch.bLev = clamp127(patch.bLev - by(12));
  } else if (id === "bright") {
    patch.fltFreq = clamp127(patch.fltFreq + by(24));
  } else if (id === "acid") {
    patch.fltType = 1;
    patch.fltReso = clamp127(Math.max(patch.fltReso, Math.round(104 * s)));
    patch.fltEnv = clamp127(Math.max(patch.fltEnv, Math.round(108 * s)));
    patch.fltDec = clamp127(Math.min(patch.fltDec, Math.max(8, Math.round(16 + (1 - s) * 40))));
    patch.fltSus = clamp127(Math.min(patch.fltSus, Math.max(8, Math.round(18 + (1 - s) * 40))));
  } else if (id === "hard") {
    patch.drive = clamp127(Math.max(patch.drive, Math.round(42 * s)));
    patch.ampDec = clamp127(patch.ampDec - by(14));
    patch.fltReso = clamp127(patch.fltReso + by(18));
  } else if (id === "soft") {
    patch.reverb = clamp127(Math.max(patch.reverb, Math.round(42 * s)));
    patch.ampAtk = clamp127(Math.max(patch.ampAtk, Math.round(28 * s)));
    patch.drive = clamp127(Math.min(patch.drive, Math.round(6 + (1 - s) * 40)));
  } else if (id === "vintage") {
    patch.chorus = clamp127(Math.max(patch.chorus, Math.round(28 * s)));
    patch.fltFreq = clamp127(patch.fltFreq - by(8));
  } else if (id === "noisy" || id === "fail") {
    patch.feedback = clamp127(Math.max(patch.feedback, Math.round(48 * s)));
    patch.drive = clamp127(Math.max(patch.drive, Math.round(28 * s)));
  } else if (id === "glitch") {
    patch.ampDec = clamp127(Math.min(patch.ampDec, Math.max(6, Math.round(14 + (1 - s) * 30))));
    patch.aDec = clamp127(Math.min(patch.aDec, Math.max(6, Math.round(16 + (1 - s) * 30))));
  } else if (id === "epic" || id === "atmo") {
    patch.reverb = clamp127(Math.max(patch.reverb, Math.round(56 * s)));
    patch.delay = clamp127(Math.max(patch.delay, Math.round(24 * s)));
    patch.ampAtk = clamp127(Math.max(patch.ampAtk, Math.round(20 * s)));
  } else if (id === "evolving") {
    patch.ampAtk = clamp127(Math.max(patch.ampAtk, Math.round(40 * s)));
    patch.fltAtk = clamp127(Math.max(patch.fltAtk, Math.round(36 * s)));
  } else if (id === "expressive") {
    patch.fltEnv = clamp127(Math.max(patch.fltEnv, Math.round(96 * s)));
  }
}

const FX_FLOOR: Record<string, { chorus: number; delay: number; reverb: number }> = {
  bass: { chorus: 0, delay: 10, reverb: 8 },
  lead: { chorus: 14, delay: 22, reverb: 16 },
  pad: { chorus: 30, delay: 16, reverb: 48 },
  keys: { chorus: 8, delay: 12, reverb: 28 },
  chord: { chorus: 16, delay: 18, reverb: 26 },
  brass: { chorus: 6, delay: 10, reverb: 18 },
  strings: { chorus: 22, delay: 14, reverb: 46 },
  texture: { chorus: 24, delay: 20, reverb: 40 },
  fx: { chorus: 8, delay: 16, reverb: 20 },
};

function applyFxFloor(patch: Patch, role: string, freedom: number) {
  if (DRUMS.has(role)) return;
  const s = Math.max(1, Math.min(100, freedom)) / 100;
  const fx = FX_FLOOR[role] ?? FX_FLOOR.lead!;
  patch.chorus = Math.max(patch.chorus, Math.round(fx.chorus * s));
  patch.delay = Math.max(patch.delay, Math.round(fx.delay * s));
  patch.reverb = Math.max(patch.reverb, Math.round(fx.reverb * s));
}

function pickVein(veins: Vein[], seed: number, dislikes: Vote[], role: string) {
  if (!veins.length) return null;
  const hated = new Set(
    dislikes.filter((d) => d.role === role).map((d) => d.name.replace(/\s+\d$/, "").trim().toLowerCase()),
  );
  const pool = veins.filter((v) => !hated.has(v.name.toLowerCase()));
  const bag = pool.length ? pool : veins;
  return bag[Math.abs(seed) % bag.length]!;
}

export async function prepareSound(opts: {
  role: string;
  character: string;
  characters: string[];
  source: SourceId;
  likesOn: boolean;
  pack: string;
  origin: string;
  freedom: number;
  seed: number;
  current: Patch;
  saved: Vein[];
}): Promise<{ patch: Patch; bytes: number[] | null; name: string; notes: string; role: string; values: Record<string, number> }> {
  const { veins, template } = await bankVeins();
  const pack = opts.pack || "all";
  const origin = opts.origin || "all";
  const freedom = Math.max(1, Math.min(100, opts.freedom || 30));
  const packed = veins.filter((v) => inPack(v, pack) && inOrigin(v, origin));
  const role = opts.role || "unknown";
  const likes = opts.likesOn ? loadVotes("like") : [];
  const dislikes = opts.likesOn ? loadVotes("dislike") : [];
  let patch = initPatch();
  let base = template;
  let learnedName = "";
  let keptTags: string[] = [];
  const notes: string[] = [];

  if (opts.source === "input") {
    patch = { ...opts.current };
    nudge(patch, opts.seed);
    ensureAudible(patch, role === "unknown" ? "lead" : role, false);
    notes.push("Input, knobs nudged.");
  } else if (opts.source === "favourite") {
    const fav = packed.filter((v) => v.favourite && (role === "unknown" || fitsRole(v, role)));
    if (!fav.length) {
      patch = designPatch(role === "unknown" ? "pad" : role, opts.characters, opts.seed);
      notes.push("No favourite tag in the banks. Fresh sound instead.");
    } else {
      const vein = fav[opts.seed % fav.length]!;
      applyValues(patch, vein.values, [...BLEND, "algo", "fltType"]);
      nudge(patch, opts.seed);
      if (vein.bytes) base = vein.bytes;
      notes.push(`Favourite ${vein.name}, varied.`);
      ensureAudible(patch, vein.role, false);
    }
  } else {
    const designedRole = role === "unknown" ? "lead" : role;
    if (role === "unknown") notes.push("No role tag, so this is not called bass.");
    const roleVeins = packed.filter((v) => v.bank && v.pack === packOf(designedRole));
    const narrowed = refine(roleVeins, opts.characters);
    const libLabel = LIBRARIES.find((p) => p.id === origin)?.label ?? origin;
    if (!roleVeins.length) notes.push(origin === "all" ? `No ${designedRole} presets loaded.` : `No ${designedRole} presets in ${libLabel}.`);
    else if (opts.characters.length && narrowed.matched < opts.characters.length) {
      notes.push(narrowed.matched ? `Matched ${narrowed.matched} of ${opts.characters.length} characters.` : "No preset had that character, so the instrument was used.");
    }
    const bag = narrowed.veins.length ? narrowed.veins : roleVeins;
    const vein = pickVein(bag, opts.seed, dislikes, designedRole);
    const character = opts.characters[0] ?? "";
    if (!vein) {
      patch = designPatch(designedRole, opts.characters, opts.seed);
      learnedName = christen(designedRole, opts.characters, opts.seed);
      notes.push("No preset for this instrument. A plain recipe was used.");
    } else {
      loadVein(patch, vein);
      const drum = DRUMS.has(designedRole);
      nudgeByFreedom(patch, opts.seed, freedom);
      if (character && !drum) applyCharacter(patch, character, freedom);
      else if (character === "dark" || character === "deep") patch.fltFreq = clamp127(patch.fltFreq - Math.round(12 * freedom / 100));
      else if (character === "bright") patch.fltFreq = clamp127(patch.fltFreq + Math.round(12 * freedom / 100));
      else if (character === "hard") patch.drive = clamp127(Math.max(patch.drive, Math.round(24 * freedom / 100)));
      if (!drum) applyFxFloor(patch, designedRole, freedom);
      if (vein.bytes) base = vein.bytes;
      learnedName = variationName(vein.name, opts.seed);
      keptTags = vein.tags;
      notes.push(`From ${vein.name}${origin === "all" ? "" : ` · ${libLabel}`}. Freedom ${freedom}%.`);
    }
    if (opts.likesOn) {
      const same = likes.filter((v) => v.role === designedRole);
      if (same.length) {
        const toward = same[Math.abs(opts.seed) % same.length]!;
        blendInto(patch, toward.values, 0.45 * (freedom / 100));
        notes.push(`Leaning toward liked ${toward.name}.`);
      }
    }
    if (opts.source === "mine") notes.push(learnSeason(patch, opts.saved, designedRole, opts.seed));
  }

  const designedRole = role === "unknown" ? "lead" : role;
  const name = (learnedName || christen(designedRole, opts.characters, opts.seed)).slice(0, 15);
  const tag = ROLE_TAG[designedRole] ?? "LEAD";
  const charTag = CHAR_TAG[opts.characters[0] ?? ""];
  const tags = [...keptTags, tag, charTag].filter((t): t is string => !!t && (DN_TAGS as readonly string[]).includes(t));
  const bytes = encodeSound(base, valuesOf(patch), name, [...new Set(tags)]);
  return { patch, bytes, name, notes: notes.filter(Boolean).join(" "), role: designedRole, values: valuesOf(patch) };
}

export async function originalFromBank(
  role: string,
  characters: string[],
  seed: number,
  pack = "all",
  origin = "all",
): Promise<{ name: string; bytes: number[] | null; notes: string }> {
  const { veins } = await bankVeins();
  const packLabel = PACKS.find((p) => p.id === pack)?.label ?? pack;
  const libLabel = LIBRARIES.find((p) => p.id === origin)?.label ?? origin;
  const imported = veins.filter((v) => v.bank && v.bytes && inPack(v, pack) && inOrigin(v, origin));
  if (!imported.length) return { name: "", bytes: null, notes: origin === "all" ? "Your SysEx library is not loaded." : `No sounds in ${libLabel}.` };
  const wanted = role || "bass";
  let matches = imported.filter((v) => v.pack === packOf(wanted));
  if (!matches.length) {
    const label = ROLE_WORD[wanted] ?? wanted;
    return { name: "", bytes: null, notes: `No ${label} sounds in ${origin === "all" ? packLabel : libLabel}. Nothing was sent.` };
  }
  const narrowed = refine(matches, characters);
  const vein = narrowed.veins[Math.abs(seed) % narrowed.veins.length]!;
  const label = ROLE_WORD[wanted] ?? wanted;
  const chars = characters.length ? ` ${characters.join(", ")}` : "";
  const short = characters.length && narrowed.matched < characters.length
    ? narrowed.matched
      ? ` Closest match had ${narrowed.matched} of ${characters.length} characters.`
      : " None of the sounds had those characters."
    : "";
  return {
    name: vein.name,
    bytes: vein.bytes!,
    notes: `${label}${chars} from ${origin === "all" ? packLabel : libLabel}: “${vein.name}”. Tags: ${vein.tags.join(", ") || vein.role}.${short}`,
  };
}

export type PresetRow = { index: number; name: string; tags: string[]; pack: string; origin: string };

export async function listPresets(
  role: string,
  characters: string[],
  pack = "all",
  origin = "all",
): Promise<{ rows: PresetRow[]; note: string }> {
  const { veins } = await bankVeins();
  const libLabel = LIBRARIES.find((p) => p.id === origin)?.label ?? origin;
  const inLibrary = veins
    .map((vein, index) => ({ vein, index }))
    .filter(({ vein }) => vein.bank && vein.bytes && inOrigin(vein, origin));
  if (!inLibrary.length) {
    return { rows: [], note: origin === "all" ? "Your SysEx library is not loaded." : `No sounds in ${libLabel}.` };
  }
  const wanted = role || "bass";
  const label = ROLE_WORD[wanted] ?? wanted;
  let imported = inLibrary.filter(({ vein }) => inPack(vein, pack));
  let broadened = false;
  if (!imported.length) {
    imported = inLibrary;
    broadened = true;
  }
  let matches = pack === "all" ? imported : imported.filter(({ vein }) => vein.pack === packOf(wanted));
  if (!matches.length) {
    matches = imported;
    broadened = true;
  }
  const narrowed = refine(matches.map((row) => row.vein), characters);
  const keep = new Set(narrowed.veins);
  const rows = matches
    .filter((row) => keep.has(row.vein))
    .map((row) => ({ index: row.index, name: row.vein.name, tags: row.vein.tags, pack: row.vein.pack, origin: row.vein.origin }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const what = pack === "all" || broadened ? "sound" : label;
  let note = broadened
    ? `No ${label} in ${libLabel}. Showing all ${rows.length}.`
    : `${rows.length} ${what}${rows.length === 1 ? "" : "s"}${origin === "all" ? "" : ` from ${libLabel}`}`;
  if (characters.length && narrowed.matched < characters.length) {
    note += narrowed.matched
      ? `. Closest had ${narrowed.matched} of ${characters.length} characters.`
      : ". None had those characters, so this is the whole instrument.";
  }
  return { rows, note };
}

export async function presetAt(index: number): Promise<Vein | null> {
  const { veins } = await bankVeins();
  return veins[index] ?? null;
}

export function voteFrom(role: string, name: string, patch: Patch): Vote {
  return { role, name, values: valuesOf(patch) };
}

export function savedVeins(library: { name: string; role?: string; patch: Patch }[]): Vein[] {
  return library.map((item) => {
    const role = item.role && item.role !== "unknown" ? item.role : roleOf([], item.name);
    return {
      name: item.name,
      role,
      roles: [role],
      values: valuesOf(item.patch),
      bank: false,
      tags: [],
      favourite: false,
      named: false,
      pack: "mine",
      origin: "mine",
    };
  });
}
