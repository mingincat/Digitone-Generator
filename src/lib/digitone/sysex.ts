/** Digitone SysEx library loader and picker. */

export type LibrarySound = {
  id: number;
  name: string;
  tags: string[];
  syx: string; // base64
  pack?: string;
};

const MARK_KEY = "carrier.markdb";

export function loadMarkdb(): LibrarySound[] {
  try {
    const list = JSON.parse(localStorage.getItem(MARK_KEY) ?? "[]") as LibrarySound[];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function storeMarkdb(sound: LibrarySound) {
  const list = loadMarkdb().filter((item) => item.name !== sound.name);
  list.unshift(sound);
  localStorage.setItem(MARK_KEY, JSON.stringify(list.slice(0, 200)));
}

export function markdbBytes(): number[] {
  const out: number[] = [];
  for (const sound of loadMarkdb()) out.push(...decodeSyx(sound.syx));
  return out;
}
const LIKE_KEY = "carrier.likes";
const DISLIKE_KEY = "carrier.dislikes";

let cache: LibrarySound[] | null = null;

export async function loadLibrary(): Promise<LibrarySound[]> {
  if (cache) return cache;
  const res = await fetch("/digitone-library.json");
  if (!res.ok) throw new Error("Library missing");
  cache = (await res.json()) as LibrarySound[];
  return cache;
}

export function likedIds(): Set<number> {
  try {
    return new Set(JSON.parse(localStorage.getItem(LIKE_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}

export function dislikedIds(): Set<number> {
  try {
    return new Set(JSON.parse(localStorage.getItem(DISLIKE_KEY) ?? "[]"));
  } catch {
    return new Set();
  }
}

export function toggleLike(id: number, on: boolean) {
  const set = likedIds();
  if (on) set.add(id);
  else set.delete(id);
  localStorage.setItem(LIKE_KEY, JSON.stringify([...set]));
  const dis = dislikedIds();
  if (on && dis.has(id)) {
    dis.delete(id);
    localStorage.setItem(DISLIKE_KEY, JSON.stringify([...dis]));
  }
}

export function toggleDislike(id: number, on: boolean) {
  const set = dislikedIds();
  if (on) set.add(id);
  else set.delete(id);
  localStorage.setItem(DISLIKE_KEY, JSON.stringify([...set]));
  const likes = likedIds();
  if (on && likes.has(id)) {
    likes.delete(id);
    localStorage.setItem(LIKE_KEY, JSON.stringify([...likes]));
  }
}

export function pickSound(
  library: LibrarySound[],
  role: string,
  characters: string[],
  seed: number,
  useLikes = true,
): LibrarySound | null {
  if (!library.length) return null;
  const want = new Set([role.toLowerCase(), ...characters.map((c) => c.toLowerCase())]);
  const likes = likedIds();
  const dislikes = dislikedIds();

  const scored = library.map((s) => {
    let score = 0;
    const name = s.name.toLowerCase();
    const tags = s.tags.map((t) => t.toLowerCase());
    for (const w of want) {
      if (tags.some((t) => t.includes(w) || w.includes(t))) score += 4;
      if (name.includes(w)) score += 3;
    }
    if (useLikes && likes.has(s.id)) score += 6;
    if (useLikes && dislikes.has(s.id)) score -= 8;
    // slight variety
    score += ((seed + s.id) % 5) * 0.1;
    return { s, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored.slice(0, Math.min(12, scored.length));
  const pick = top[Math.abs(seed) % top.length];
  return pick?.s ?? library[0]!;
}

export function decodeSyx(b64: string): number[] {
  const bin = atob(b64);
  const out = new Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function decode7(enc: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i + 8 <= enc.length; i += 8) {
    const msb = enc[i]!;
    for (let k = 0; k < 7; k++) out.push((((msb >> (6 - k)) & 1) << 7) | (enc[i + 1 + k]! & 0x7f));
  }
  return out;
}

function encode7(data: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i + 7 <= data.length; i += 7) {
    let msb = 0;
    const body: number[] = [];
    for (let k = 0; k < 7; k++) {
      const b = data[i + k]!;
      msb |= ((b >> 7) & 1) << (6 - k);
      body.push(b & 0x7f);
    }
    out.push(msb, ...body);
  }
  return out;
}

/** Digitone tag order. Bit 0 of decoded byte 11 is KICK. Bit 0 of byte 8 is DARK. */
export const DN_TAGS = [
  "KICK", "SNAR", "DEEP", "BRAS", "STRI", "PERC", "HHAT", "CYMB", "EVOL", "EXPR",
  "BASS", "LEAD", "PAD", "TXTR", "CRD", "SFX", "ARP", "METL", "ACOU", "ATMO",
  "NOIS", "GLCH", "HARD", "SOFT", "DARK", "BRGT", "VNTG", "EPIC", "FAIL", "LOOP",
  "MINE", "FAV",
] as const;

/** Decoded-payload indexes. Checked against 701 real Digitone dumps, not the Analog Four map. */
export const SOUND_BYTE: Record<string, number> = {
  algo: 62,
  ratioC: 64,
  ratioA: 66,
  feedback: 74,
  mix: 76,
  aAtk: 82,
  aDec: 84,
  aEnd: 86,
  aLev: 88,
  bAtk: 90,
  bDec: 92,
  bEnd: 94,
  bLev: 96,
  fltType: 128,
  fltFreq: 130,
  fltReso: 132,
  fltEnv: 134,
  fltAtk: 136,
  fltDec: 138,
  fltSus: 140,
  fltRel: 142,
  ampAtk: 148,
  ampDec: 150,
  ampSus: 152,
  drive: 156,
  pan: 158,
  vol: 160,
  reverb: 162,
  delay: 164,
  chorus: 166,
};

export function decodeSound(bytes: number[]): number[] | null {
  if (bytes.length < 360 || bytes[0] !== 0xf0 || bytes[4] !== 0x0d) return null;
  return decode7(bytes.slice(0x0a, 0x164));
}

export function tagsFromDecoded(data: number[]): string[] {
  const out: string[] = [];
  for (let t = 0; t < 32; t++) {
    const byte = 11 - Math.floor(t / 8);
    if ((data[byte]! >> (t % 8)) & 1) out.push(DN_TAGS[t]!);
  }
  return out;
}

export function nameFromDecoded(data: number[]): string {
  let s = "";
  for (let i = 12; i < 27; i++) {
    const b = data[i] ?? 0;
    if (b === 0) break;
    if (b >= 32 && b < 127) s += String.fromCharCode(b);
  }
  return s.trim();
}

function writeTags(data: number[], tagNames: string[]) {
  data[8] = 0;
  data[9] = 0;
  data[10] = 0;
  data[11] = 0;
  for (const name of tagNames) {
    const t = DN_TAGS.indexOf(name as (typeof DN_TAGS)[number]);
    if (t < 0) continue;
    const byte = 11 - Math.floor(t / 8);
    data[byte] = (data[byte]! | (1 << (t % 8))) & 0xff;
  }
}

function writeName(data: number[], name: string) {
  const clean = name.replace(/[^\x20-\x7e]/g, "").slice(0, 15);
  for (let i = 0; i < 16; i++) data[12 + i] = i < clean.length ? clean.charCodeAt(i) : 0;
}

/** Clone a dump the machine already accepted, then overwrite only mapped bytes. */
export function encodeSound(
  template: number[],
  values: Record<string, number>,
  name: string,
  tagNames: string[],
): number[] | null {
  const data = decodeSound(template);
  if (!data) return null;
  const msg = template.slice();
  for (const [id, at] of Object.entries(SOUND_BYTE)) {
    if (values[id] == null || !Number.isFinite(values[id])) continue;
    let v = Math.round(values[id]!);
    if (id === "algo") v = Math.max(0, Math.min(7, v));
    if (id === "ratioC") v = Math.max(0, Math.min(18, v));
    if (id === "ratioA") v = Math.max(0, Math.min(36, v));
    if (id === "fltType") v = Math.max(0, Math.min(3, v));
    data[at] = Math.max(0, Math.min(127, v));
  }
  writeTags(data, tagNames);
  writeName(data, name);
  const payload = msg.slice(0x0a, 0x164);
  const tail = payload.slice(344);
  const encoded = encode7(data).concat(tail);
  for (let i = 0; i < encoded.length; i++) msg[0x0a + i] = encoded[i]!;
  const sum = encoded.reduce((a, b) => a + b, 0) & 0x3fff;
  msg[0x164] = (sum >> 7) & 127;
  msg[0x165] = sum & 127;
  msg[5] = 0x53;
  return msg;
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

const WAYS = ["ratios", "envelopes", "filter", "spread"] as const;

/** Slight original variation of a Digitone sound dump. Checksum is rewritten. */
export function varySysex(bytes: number[], seed: number): { bytes: number[]; name: string; way: string } {
  const msg = bytes.slice();
  const payload = msg.slice(0x0a, 0x164);
  const tail = payload.slice(344);
  const data = decode7(payload);
  const rand = mulberry(seed);
  const way = WAYS[Math.floor(rand() * WAYS.length)]!;
  const windows: Record<(typeof WAYS)[number], [number, number]> = {
    ratios: [48, 96],
    envelopes: [96, 150],
    filter: [140, 210],
    spread: [48, 240],
  };
  const [lo, hi] = windows[way];
  const candidates: number[] = [];
  for (let i = lo; i < Math.min(hi, data.length); i++) {
    const v = data[i]!;
    if (v >= 1 && v <= 120) candidates.push(i);
  }
  const n = Math.min(candidates.length, 5 + Math.floor(rand() * 5));
  for (let k = 0; k < n; k++) {
    const at = candidates[Math.floor(rand() * candidates.length)]!;
    const delta = (Math.floor(rand() * 13) - 6) || 2;
    data[at] = Math.max(0, Math.min(127, data[at]! + delta));
  }
  const base = readName(data).replace(/\s+v\d+$/, "").slice(0, 11);
  const name = `${base} v${(seed % 90) + 10}`.slice(0, 15);
  for (let i = 0; i < 16; i++) data[12 + i] = i < name.length ? name.charCodeAt(i) : 0;
  const encoded = encode7(data);
  const next = encoded.concat(tail);
  for (let i = 0; i < next.length; i++) msg[0x0a + i] = next[i]!;
  const sum = next.reduce((a, b) => a + b, 0) & 0x3fff;
  msg[0x164] = (sum >> 7) & 127;
  msg[0x165] = sum & 127;
  return { bytes: msg, name, way };
}

export function soundNameFromSysex(bytes: number[]): string {
  if (bytes.length < 0x168 || bytes[0] !== 0xf0) return "Received";
  return readName(decode7(bytes.slice(0x0a, 0x164))) || "Received";
}

function readName(data: number[]): string {
  let s = "";
  for (let i = 12; i < 28 && i < data.length; i++) {
    const b = data[i]!;
    if (b === 0) break;
    if (b >= 32 && b < 127) s += String.fromCharCode(b);
  }
  return s.trim();
}

export function bytesToB64(bytes: number[]): string {
  let s = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) s += String.fromCharCode(...bytes.slice(i, i + chunk));
  return btoa(s);
}

export function isDigitoneSound(bytes: number[]): boolean {
  return bytes.length >= 360 && bytes[0] === 0xf0 && bytes[1] === 0x00 && bytes[2] === 0x20 && bytes[3] === 0x3c && bytes[4] === 0x0d && bytes[bytes.length - 1] === 0xf7;
}

/** Values the Digitone will accept as CC/NRPN for the sound that is already loaded. */
export function patchFromDump(bytes: number[]): Record<string, number> {
  const data = decodeSound(bytes);
  const out: Record<string, number> = {};
  if (!data) return out;
  for (const [id, at] of Object.entries(SOUND_BYTE)) {
    const v = data[at];
    if (v == null) continue;
    if (id === "algo" && v > 7) continue;
    if (id === "ratioC" && v > 18) continue;
    if (id === "ratioA" && v > 36) continue;
    if (id === "fltType" && v > 3) continue;
    out[id] = v;
  }
  return out;
}
