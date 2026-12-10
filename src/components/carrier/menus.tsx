import { useState } from "react";
import { Knob } from "@/components/carrier/fader";
import { type ParamId, type Patch } from "@/lib/digitone/params";
import { CHARACTERS } from "@/components/carrier/forge";
import { type RoleId } from "@/lib/digitone/generate";
import { LIBRARIES, PACKS } from "@/lib/digitone/season";
import { useCarrier } from "@/lib/digitone/store";

type MenuPreset = { name: string; values: Partial<Patch> };

type Menu = {
  id: string;
  label: string;
  page: string;
  ids: ParamId[];
  presets: MenuPreset[];
};

const MENUS: Menu[] = [
  {
    id: "trig",
    label: "Trig",
    page: "TRIG",
    ids: ["mute", "trackLevel", "fltTrig", "lfoTrig", "portTime", "portOn", "phaseRst", "ampRst"],
    presets: [
      { name: "Straight", values: { mute: 0, trackLevel: 100, fltTrig: 1, lfoTrig: 1, portOn: 0, portTime: 0, phaseRst: 1, ampRst: 1 } },
      { name: "Glide", values: { portOn: 1, portTime: 36, phaseRst: 1 } },
      { name: "Slow glide", values: { portOn: 1, portTime: 78, phaseRst: 0 } },
      { name: "Free phase", values: { phaseRst: 0, ampRst: 0, fltTrig: 0, lfoTrig: 0 } },
    ],
  },
  {
    id: "syn1",
    label: "Synth 1",
    page: "SYN",
    ids: ["algo", "ratioC", "ratioA", "ratioB", "harm", "detune", "feedback", "mix"],
    presets: [
      { name: "Sine", values: { algo: 1, ratioC: 3, ratioA: 3, ratioB: 60, harm: 64, detune: 0, feedback: 0, mix: 64 } },
      { name: "E.Piano", values: { algo: 1, ratioC: 3, ratioA: 33, ratioB: 60, harm: 64, detune: 3, feedback: 14, mix: 100 } },
      { name: "Rhodes", values: { algo: 0, ratioC: 3, ratioA: 3, ratioB: 60, harm: 68, detune: 2, feedback: 22, mix: 78 } },
      { name: "Hard tine", values: { algo: 0, ratioC: 3, ratioA: 3, ratioB: 62, harm: 72, detune: 4, feedback: 28, mix: 70 } },
      { name: "Clav", values: { algo: 0, ratioC: 3, ratioA: 7, ratioB: 60, harm: 90, detune: 0, feedback: 58, mix: 64 } },
      { name: "Organ", values: { algo: 7, ratioC: 3, ratioA: 7, ratioB: 101, harm: 64, detune: 0, feedback: 0, mix: 64 } },
      { name: "Organ 16", values: { algo: 7, ratioC: 1, ratioA: 3, ratioB: 82, harm: 64, detune: 0, feedback: 0, mix: 64 } },
      { name: "Brass", values: { algo: 0, ratioC: 3, ratioA: 3, ratioB: 60, harm: 76, detune: 6, feedback: 36, mix: 58 } },
      { name: "Horn", values: { algo: 0, ratioC: 3, ratioA: 3, ratioB: 60, harm: 80, detune: 4, feedback: 52, mix: 50 } },
      { name: "Strings", values: { algo: 1, ratioC: 3, ratioA: 7, ratioB: 61, harm: 64, detune: 18, feedback: 6, mix: 70 } },
      { name: "Flute", values: { algo: 0, ratioC: 3, ratioA: 7, ratioB: 60, harm: 64, detune: 0, feedback: 4, mix: 96 } },
      { name: "Clarinet", values: { algo: 1, ratioC: 3, ratioA: 11, ratioB: 60, harm: 64, detune: 0, feedback: 10, mix: 72 } },
      { name: "Voice", values: { algo: 0, ratioC: 3, ratioA: 7, ratioB: 98, harm: 66, detune: 6, feedback: 14, mix: 64 } },
      { name: "Choir", values: { algo: 1, ratioC: 3, ratioA: 7, ratioB: 61, harm: 66, detune: 16, feedback: 10, mix: 60 } },
      { name: "Bell", values: { algo: 3, ratioC: 3, ratioA: 13, ratioB: 60, harm: 70, detune: 2, feedback: 2, mix: 88 } },
      { name: "Tubular", values: { algo: 3, ratioC: 3, ratioA: 23, ratioB: 60, harm: 70, detune: 2, feedback: 0, mix: 92 } },
      { name: "Marimba", values: { algo: 1, ratioC: 3, ratioA: 13, ratioB: 60, harm: 64, detune: 0, feedback: 2, mix: 90 } },
      { name: "Kalimba", values: { algo: 3, ratioC: 3, ratioA: 23, ratioB: 64, harm: 64, detune: 0, feedback: 0, mix: 86 } },
      { name: "Steel drum", values: { algo: 3, ratioC: 3, ratioA: 20, ratioB: 66, harm: 76, detune: 0, feedback: 4, mix: 82 } },
      { name: "Vibes", values: { algo: 1, ratioC: 3, ratioA: 30, ratioB: 60, harm: 64, detune: 4, feedback: 0, mix: 80 } },
      { name: "Harp", values: { algo: 1, ratioC: 3, ratioA: 21, ratioB: 60, harm: 64, detune: 0, feedback: 6, mix: 86 } },
      { name: "Celeste", values: { algo: 1, ratioC: 3, ratioA: 9, ratioB: 62, harm: 64, detune: 2, feedback: 2, mix: 80 } },
      { name: "Glock", values: { algo: 3, ratioC: 3, ratioA: 13, ratioB: 136, harm: 70, detune: 0, feedback: 0, mix: 92 } },
      { name: "Gong", values: { algo: 3, ratioC: 3, ratioA: 14, ratioB: 142, harm: 72, detune: 4, feedback: 8, mix: 70 } },
      { name: "Piano", values: { algo: 4, ratioC: 3, ratioA: 3, ratioB: 69, harm: 64, detune: 2, feedback: 4, mix: 72 } },
      { name: "Fifth", values: { algo: 7, ratioC: 3, ratioA: 5, ratioB: 60, harm: 64, detune: 0, feedback: 0, mix: 64 } },
      { name: "Third", values: { algo: 7, ratioC: 3, ratioA: 4, ratioB: 60, harm: 64, detune: 0, feedback: 0, mix: 64 } },
      { name: "Octaves", values: { algo: 7, ratioC: 3, ratioA: 7, ratioB: 124, harm: 64, detune: 0, feedback: 0, mix: 64 } },
      { name: "Power", values: { algo: 7, ratioC: 3, ratioA: 5, ratioB: 79, harm: 64, detune: 0, feedback: 0, mix: 64 } },
      { name: "Sub", values: { algo: 0, ratioC: 1, ratioA: 3, ratioB: 60, harm: 64, detune: 0, feedback: 8, mix: 96 } },
      { name: "FM bass", values: { algo: 1, ratioC: 3, ratioA: 3, ratioB: 60, harm: 70, detune: 0, feedback: 42, mix: 64 } },
      { name: "Growl", values: { algo: 3, ratioC: 3, ratioA: 3, ratioB: 60, harm: 84, detune: 8, feedback: 32, mix: 60 } },
      { name: "Reese", values: { algo: 3, ratioC: 3, ratioA: 3, ratioB: 79, harm: 72, detune: 26, feedback: 20, mix: 56 } },
      { name: "Saw", values: { algo: 0, ratioC: 3, ratioA: 3, ratioB: 60, harm: 78, detune: 0, feedback: 48, mix: 64 } },
      { name: "Square", values: { algo: 1, ratioC: 3, ratioA: 11, ratioB: 60, harm: 64, detune: 0, feedback: 6, mix: 70 } },
      { name: "Sync", values: { algo: 3, ratioC: 3, ratioA: 23, ratioB: 60, harm: 74, detune: 0, feedback: 18, mix: 70 } },
      { name: "Hollow", values: { algo: 2, ratioC: 3, ratioA: 1, ratioB: 22, harm: 64, detune: 6, feedback: 4, mix: 40 } },
      { name: "Tom", values: { algo: 3, ratioC: 1, ratioA: 5, ratioB: 60, harm: 64, detune: 0, feedback: 6, mix: 80 } },
      { name: "Whistle", values: { algo: 1, ratioC: 3, ratioA: 7, ratioB: 60, harm: 64, detune: 0, feedback: 0, mix: 100 } },
      { name: "Drone", values: { algo: 0, ratioC: 3, ratioA: 3, ratioB: 60, harm: 70, detune: 10, feedback: 72, mix: 64 } },
      { name: "PWM", values: { algo: 1, ratioC: 3, ratioA: 3, ratioB: 60, harm: 64, detune: 30, feedback: 0, mix: 64 } },
      { name: "Metallic", values: { algo: 3, ratioC: 3, ratioA: 30, ratioB: 186, harm: 74, detune: 2, feedback: 6, mix: 76 } },
      { name: "Noise", values: { algo: 0, ratioC: 3, ratioA: 35, ratioB: 360, harm: 110, detune: 40, feedback: 120, mix: 64 } },
    ],
  },
  {
    id: "syn2",
    label: "Synth 2",
    page: "SYN",
    ids: ["aAtk", "aDec", "aEnd", "aLev", "bAtk", "bDec", "bEnd", "bLev"],
    presets: [
      { name: "Sine", values: { aAtk: 0, aDec: 20, aEnd: 0, aLev: 0, bAtk: 0, bDec: 20, bEnd: 0, bLev: 0 } },
      { name: "E.Piano", values: { aAtk: 0, aDec: 36, aEnd: 0, aLev: 104, bAtk: 0, bDec: 50, bEnd: 0, bLev: 16 } },
      { name: "Rhodes", values: { aAtk: 0, aDec: 58, aEnd: 8, aLev: 78, bAtk: 0, bDec: 40, bEnd: 0, bLev: 12 } },
      { name: "Hard tine", values: { aAtk: 0, aDec: 20, aEnd: 0, aLev: 114, bAtk: 0, bDec: 16, bEnd: 0, bLev: 20 } },
      { name: "Clav", values: { aAtk: 0, aDec: 12, aEnd: 0, aLev: 120, bAtk: 0, bDec: 8, bEnd: 0, bLev: 40 } },
      { name: "Organ", values: { aAtk: 0, aDec: 20, aEnd: 110, aLev: 90, bAtk: 0, bDec: 20, bEnd: 100, bLev: 80 } },
      { name: "Organ 16", values: { aAtk: 0, aDec: 16, aEnd: 108, aLev: 86, bAtk: 0, bDec: 16, bEnd: 100, bLev: 74 } },
      { name: "Brass", values: { aAtk: 32, aDec: 48, aEnd: 78, aLev: 96, bAtk: 40, bDec: 50, bEnd: 40, bLev: 36 } },
      { name: "Horn", values: { aAtk: 18, aDec: 36, aEnd: 70, aLev: 90, bAtk: 24, bDec: 40, bEnd: 30, bLev: 28 } },
      { name: "Strings", values: { aAtk: 60, aDec: 80, aEnd: 70, aLev: 64, bAtk: 68, bDec: 86, bEnd: 58, bLev: 52 } },
      { name: "Flute", values: { aAtk: 16, aDec: 30, aEnd: 60, aLev: 40, bAtk: 8, bDec: 24, bEnd: 16, bLev: 12 } },
      { name: "Clarinet", values: { aAtk: 8, aDec: 28, aEnd: 56, aLev: 72, bAtk: 8, bDec: 24, bEnd: 20, bLev: 16 } },
      { name: "Voice", values: { aAtk: 12, aDec: 36, aEnd: 55, aLev: 60, bAtk: 20, bDec: 40, bEnd: 30, bLev: 40 } },
      { name: "Choir", values: { aAtk: 48, aDec: 80, aEnd: 72, aLev: 58, bAtk: 56, bDec: 90, bEnd: 60, bLev: 48 } },
      { name: "Bell", values: { aAtk: 0, aDec: 18, aEnd: 0, aLev: 120, bAtk: 0, bDec: 36, bEnd: 0, bLev: 30 } },
      { name: "Tubular", values: { aAtk: 0, aDec: 12, aEnd: 0, aLev: 127, bAtk: 0, bDec: 48, bEnd: 0, bLev: 20 } },
      { name: "Marimba", values: { aAtk: 0, aDec: 14, aEnd: 0, aLev: 110, bAtk: 0, bDec: 8, bEnd: 0, bLev: 8 } },
      { name: "Kalimba", values: { aAtk: 0, aDec: 16, aEnd: 0, aLev: 100, bAtk: 0, bDec: 20, bEnd: 0, bLev: 24 } },
      { name: "Steel drum", values: { aAtk: 0, aDec: 20, aEnd: 0, aLev: 100, bAtk: 0, bDec: 28, bEnd: 0, bLev: 36 } },
      { name: "Vibes", values: { aAtk: 0, aDec: 48, aEnd: 10, aLev: 70, bAtk: 0, bDec: 30, bEnd: 0, bLev: 14 } },
      { name: "Harp", values: { aAtk: 0, aDec: 10, aEnd: 0, aLev: 120, bAtk: 0, bDec: 8, bEnd: 0, bLev: 10 } },
      { name: "Celeste", values: { aAtk: 0, aDec: 34, aEnd: 0, aLev: 80, bAtk: 0, bDec: 28, bEnd: 0, bLev: 18 } },
      { name: "Glock", values: { aAtk: 0, aDec: 8, aEnd: 0, aLev: 127, bAtk: 0, bDec: 14, bEnd: 0, bLev: 16 } },
      { name: "Gong", values: { aAtk: 0, aDec: 70, aEnd: 0, aLev: 90, bAtk: 0, bDec: 90, bEnd: 0, bLev: 50 } },
      { name: "Piano", values: { aAtk: 0, aDec: 48, aEnd: 20, aLev: 90, bAtk: 0, bDec: 14, bEnd: 0, bLev: 100 } },
      { name: "Fifth", values: { aAtk: 0, aDec: 24, aEnd: 80, aLev: 50, bAtk: 0, bDec: 24, bEnd: 70, bLev: 40 } },
      { name: "Third", values: { aAtk: 0, aDec: 24, aEnd: 80, aLev: 46, bAtk: 0, bDec: 24, bEnd: 70, bLev: 36 } },
      { name: "Octaves", values: { aAtk: 0, aDec: 20, aEnd: 90, aLev: 70, bAtk: 0, bDec: 20, bEnd: 80, bLev: 60 } },
      { name: "Power", values: { aAtk: 0, aDec: 18, aEnd: 86, aLev: 64, bAtk: 0, bDec: 18, bEnd: 70, bLev: 50 } },
      { name: "Sub", values: { aAtk: 0, aDec: 28, aEnd: 20, aLev: 70, bAtk: 0, bDec: 16, bEnd: 0, bLev: 8 } },
      { name: "FM bass", values: { aAtk: 0, aDec: 18, aEnd: 10, aLev: 100, bAtk: 0, bDec: 14, bEnd: 0, bLev: 40 } },
      { name: "Growl", values: { aAtk: 8, aDec: 50, aEnd: 40, aLev: 80, bAtk: 12, bDec: 46, bEnd: 28, bLev: 60 } },
      { name: "Reese", values: { aAtk: 8, aDec: 40, aEnd: 70, aLev: 55, bAtk: 12, bDec: 48, bEnd: 60, bLev: 48 } },
      { name: "Saw", values: { aAtk: 0, aDec: 24, aEnd: 90, aLev: 24, bAtk: 0, bDec: 24, bEnd: 40, bLev: 16 } },
      { name: "Square", values: { aAtk: 0, aDec: 20, aEnd: 70, aLev: 64, bAtk: 0, bDec: 20, bEnd: 30, bLev: 16 } },
      { name: "Sync", values: { aAtk: 0, aDec: 30, aEnd: 60, aLev: 90, bAtk: 0, bDec: 24, bEnd: 20, bLev: 30 } },
      { name: "Hollow", values: { aAtk: 10, aDec: 40, aEnd: 24, aLev: 28, bAtk: 10, bDec: 36, bEnd: 10, bLev: 16 } },
      { name: "Tom", values: { aAtk: 0, aDec: 12, aEnd: 0, aLev: 100, bAtk: 0, bDec: 10, bEnd: 0, bLev: 30 } },
      { name: "Whistle", values: { aAtk: 6, aDec: 20, aEnd: 40, aLev: 16, bAtk: 6, bDec: 16, bEnd: 10, bLev: 6 } },
      { name: "Drone", values: { aAtk: 20, aDec: 40, aEnd: 100, aLev: 70, bAtk: 28, bDec: 50, bEnd: 90, bLev: 50 } },
      { name: "PWM", values: { aAtk: 0, aDec: 20, aEnd: 40, aLev: 20, bAtk: 0, bDec: 20, bEnd: 20, bLev: 10 } },
      { name: "Metallic", values: { aAtk: 0, aDec: 16, aEnd: 0, aLev: 110, bAtk: 0, bDec: 22, bEnd: 0, bLev: 40 } },
      { name: "Noise", values: { aAtk: 0, aDec: 30, aEnd: 40, aLev: 110, bAtk: 0, bDec: 24, bEnd: 20, bLev: 80 } },
      { name: "Pad", values: { aAtk: 48, aDec: 70, aEnd: 48, aLev: 72, bAtk: 56, bDec: 80, bEnd: 40, bLev: 58 } },
      { name: "Pluck", values: { aAtk: 0, aDec: 22, aEnd: 0, aLev: 108, bAtk: 0, bDec: 14, bEnd: 0, bLev: 28 } },
      { name: "Snap", values: { aAtk: 0, aDec: 10, aEnd: 0, aLev: 120, bAtk: 0, bDec: 8, bEnd: 0, bLev: 16 } },
    ],
  },
  {
    id: "syn3",
    label: "Synth 3",
    page: "SYN",
    ids: ["offC", "offA", "offB1", "offB2", "aDel", "aTrig", "aRst", "bDel", "bTrig", "bRst"],
    presets: [
      { name: "Centered", values: { offC: 64, offA: 64, offB1: 64, offB2: 64, aDel: 0, bDel: 0, aTrig: 1, bTrig: 1, aRst: 1, bRst: 1 } },
      { name: "Detune", values: { offC: 64, offA: 74, offB1: 60, offB2: 54 } },
      { name: "Gated", values: { aTrig: 0, bTrig: 0, aRst: 0, bRst: 0 } },
      { name: "Late mod", values: { aDel: 28, bDel: 42, aTrig: 1, bTrig: 1 } },
    ],
  },
  {
    id: "filt",
    label: "Filter",
    page: "FLTR",
    ids: ["fltType", "fltFreq", "fltReso", "fltEnv", "fltAtk", "fltDec", "fltSus", "fltRel", "fltBase", "fltWidth", "fltEnvDly"],
    presets: [
      { name: "Open", values: { fltType: 1, fltFreq: 112, fltReso: 12, fltEnv: 64, fltBase: 0, fltWidth: 127, fltEnvDly: 0 } },
      { name: "Acid", values: { fltType: 1, fltFreq: 48, fltReso: 112, fltEnv: 112, fltAtk: 0, fltDec: 18, fltSus: 16, fltRel: 20, fltBase: 0, fltWidth: 127 } },
      { name: "Sweep", values: { fltType: 1, fltFreq: 40, fltReso: 64, fltEnv: 100, fltAtk: 28, fltDec: 48, fltSus: 20, fltRel: 36, fltWidth: 127 } },
      { name: "Muted", values: { fltType: 3, fltFreq: 28, fltReso: 18, fltEnv: 70, fltDec: 30, fltSus: 24 } },
      { name: "Dark", values: { fltType: 3, fltFreq: 36, fltReso: 28, fltEnv: 78, fltDec: 40, fltSus: 30 } },
      { name: "Highpass", values: { fltType: 2, fltFreq: 64, fltReso: 24, fltEnv: 70 } },
      { name: "Bell open", values: { fltType: 0, fltFreq: 127, fltReso: 0, fltEnv: 64, fltBase: 0, fltWidth: 127 } },
      { name: "Off", values: { fltType: 0, fltFreq: 127, fltReso: 0, fltEnv: 64, fltBase: 0, fltWidth: 127 } },
    ],
  },
  {
    id: "amp",
    label: "Amp",
    page: "AMP",
    ids: ["ampAtk", "ampDec", "ampSus", "ampRel", "drive", "pan", "vol", "chorus", "delay", "reverb", "ampRst"],
    presets: [
      { name: "Held", values: { ampAtk: 0, ampDec: 40, ampSus: 108, ampRel: 32, drive: 8, pan: 64, vol: 100, ampRst: 1 } },
      { name: "Short", values: { ampAtk: 0, ampDec: 18, ampSus: 0, ampRel: 14, drive: 16, vol: 110, ampRst: 1 } },
      { name: "Punch", values: { ampAtk: 0, ampDec: 12, ampSus: 0, ampRel: 10, drive: 24, vol: 112, ampRst: 1 } },
      { name: "Ring", values: { ampAtk: 0, ampDec: 70, ampSus: 0, ampRel: 80, drive: 0, vol: 100 } },
      { name: "Driven", values: { drive: 56, vol: 96, ampSus: 90 } },
      { name: "Dry", values: { chorus: 0, delay: 0, reverb: 0 } },
      { name: "Wet keys", values: { chorus: 22, delay: 14, reverb: 36, ampAtk: 8, ampSus: 96, ampRel: 48 } },
    ],
  },
  {
    id: "lfo1",
    label: "LFO",
    page: "LFO",
    ids: ["lfo1Spd", "lfo1Mult", "lfo1Fade", "lfo1Dest", "lfo1Wave", "lfo1Ph", "lfo1Mode", "lfo1Dep"],
    presets: [
      { name: "Off", values: { lfo1Dep: 64, lfo1Spd: 64, lfo1Fade: 64, lfo1Mult: 0 } },
      { name: "Filter wobble", values: { lfo1Dest: 30, lfo1Wave: 1, lfo1Dep: 86, lfo1Spd: 72, lfo1Mode: 0, lfo1Fade: 64, lfo1Mult: 0 } },
      { name: "Vibrato", values: { lfo1Dest: 18, lfo1Wave: 1, lfo1Dep: 70, lfo1Spd: 78, lfo1Mode: 1, lfo1Fade: 58 } },
      { name: "Tremolo", values: { lfo1Dest: 45, lfo1Wave: 1, lfo1Dep: 96, lfo1Spd: 68, lfo1Mode: 0, lfo1Fade: 64 } },
      { name: "Random pan", values: { lfo1Dest: 44, lfo1Wave: 6, lfo1Dep: 90, lfo1Spd: 60, lfo1Mode: 0 } },
    ],
  },
  {
    id: "lfo2",
    label: "LFO 2",
    page: "LFO",
    ids: ["lfo2Spd", "lfo2Mult", "lfo2Fade", "lfo2Dest", "lfo2Wave", "lfo2Ph", "lfo2Mode", "lfo2Dep"],
    presets: [
      { name: "Off", values: { lfo2Dep: 64, lfo2Spd: 64, lfo2Fade: 64, lfo2Mult: 0 } },
      { name: "Slow fade", values: { lfo2Dest: 11, lfo2Wave: 0, lfo2Dep: 80, lfo2Spd: 54, lfo2Fade: 48, lfo2Mode: 1 } },
      { name: "Audio rate", values: { lfo2Dest: 6, lfo2Wave: 1, lfo2Dep: 74, lfo2Spd: 96, lfo2Mult: 8, lfo2Mode: 0 } },
      { name: "One shot", values: { lfo2Dest: 30, lfo2Wave: 5, lfo2Dep: 96, lfo2Mode: 3, lfo2Spd: 70 } },
    ],
  },
  {
    id: "chorus",
    label: "Chorus",
    page: "FX",
    ids: ["chrDepth", "chrSpeed", "chrHpf", "chrWidth", "chrDel", "chrRev", "chrVol"],
    presets: [
      { name: "Off", values: { chorus: 0, chrVol: 0, chrDepth: 0 } },
      { name: "Subtle", values: { chorus: 18, chrDepth: 28, chrSpeed: 18, chrWidth: 64, chrHpf: 40, chrVol: 90, chrDel: 0, chrRev: 0 } },
      { name: "Wide", values: { chorus: 40, chrDepth: 72, chrSpeed: 28, chrWidth: 112, chrHpf: 30, chrVol: 104, chrDel: 0, chrRev: 12 } },
      { name: "Slow", values: { chorus: 32, chrDepth: 46, chrSpeed: 10, chrWidth: 78, chrHpf: 22, chrVol: 100, chrDel: 0, chrRev: 8 } },
      { name: "Dimension", values: { chorus: 28, chrDepth: 36, chrSpeed: 8, chrWidth: 120, chrHpf: 48, chrVol: 96, chrDel: 0, chrRev: 0 } },
      { name: "Rotary", values: { chorus: 48, chrDepth: 80, chrSpeed: 42, chrWidth: 90, chrHpf: 20, chrVol: 108, chrDel: 0, chrRev: 16 } },
      { name: "Fast", values: { chorus: 36, chrDepth: 64, chrSpeed: 90, chrWidth: 100, chrHpf: 36, chrVol: 100, chrDel: 0, chrRev: 0 } },
      { name: "Into delay", values: { chorus: 36, chrDepth: 58, chrSpeed: 22, chrWidth: 96, chrHpf: 28, chrDel: 48, chrRev: 0, chrVol: 100 } },
    ],
  },
  {
    id: "delay",
    label: "Delay",
    page: "FX",
    ids: ["dlyTime", "dlyPing", "dlyWidth", "dlyFb", "dlyHpf", "dlyLpf", "dlyRev", "dlyVol"],
    presets: [
      { name: "Off", values: { delay: 0, dlyVol: 0, dlyFb: 0 } },
      { name: "Tight", values: { delay: 22, dlyTime: 8, dlyFb: 8, dlyPing: 64, dlyWidth: 20, dlyHpf: 24, dlyLpf: 110, dlyVol: 96, dlyRev: 0 } },
      { name: "Slap", values: { delay: 36, dlyTime: 20, dlyFb: 16, dlyPing: 64, dlyWidth: 36, dlyHpf: 28, dlyLpf: 100, dlyVol: 104, dlyRev: 0 } },
      { name: "Eighth", values: { delay: 40, dlyTime: 48, dlyFb: 36, dlyPing: 70, dlyWidth: 64, dlyHpf: 24, dlyLpf: 96, dlyVol: 104, dlyRev: 8 } },
      { name: "Dotted", values: { delay: 44, dlyTime: 72, dlyFb: 42, dlyPing: 84, dlyWidth: 80, dlyHpf: 28, dlyLpf: 88, dlyVol: 104, dlyRev: 12 } },
      { name: "Tape", values: { delay: 38, dlyTime: 40, dlyFb: 48, dlyPing: 72, dlyWidth: 70, dlyHpf: 40, dlyLpf: 58, dlyVol: 100, dlyRev: 6 } },
      { name: "Dub", values: { delay: 48, dlyTime: 70, dlyFb: 86, dlyPing: 98, dlyWidth: 108, dlyHpf: 36, dlyLpf: 62, dlyVol: 108, dlyRev: 30 } },
      { name: "Ping-pong", values: { delay: 40, dlyTime: 48, dlyFb: 54, dlyPing: 112, dlyWidth: 120, dlyHpf: 24, dlyLpf: 90, dlyVol: 100, dlyRev: 10 } },
    ],
  },
  {
    id: "reverb",
    label: "Reverb",
    page: "FX",
    ids: ["revPre", "revDec", "revFreq", "revGain", "revHpf", "revLpf", "revVol"],
    presets: [
      { name: "Off", values: { reverb: 0, revVol: 0 } },
      { name: "Tight", values: { reverb: 22, revPre: 0, revDec: 16, revFreq: 90, revGain: 64, revHpf: 60, revLpf: 100, revVol: 96 } },
      { name: "Room", values: { reverb: 32, revPre: 8, revDec: 36, revFreq: 80, revGain: 70, revHpf: 44, revLpf: 96, revVol: 100 } },
      { name: "Plate", values: { reverb: 34, revPre: 6, revDec: 58, revFreq: 100, revGain: 84, revHpf: 40, revLpf: 112, revVol: 108 } },
      { name: "Hall", values: { reverb: 44, revPre: 30, revDec: 100, revFreq: 70, revGain: 54, revHpf: 22, revLpf: 74, revVol: 104 } },
      { name: "Church", values: { reverb: 50, revPre: 48, revDec: 120, revFreq: 60, revGain: 40, revHpf: 18, revLpf: 70, revVol: 100 } },
      { name: "Spring", values: { reverb: 28, revPre: 2, revDec: 40, revFreq: 110, revGain: 90, revHpf: 55, revLpf: 115, revVol: 104 } },
      { name: "Dark", values: { reverb: 40, revPre: 16, revDec: 86, revFreq: 48, revGain: 24, revHpf: 16, revLpf: 42, revVol: 100 } },
    ],
  },
  {
    id: "master",
    label: "Master",
    page: "FX",
    ids: ["inL", "inR", "panL", "panR", "mstCho", "mstDel", "mstRev", "overdrive", "patVol"],
    presets: [
      { name: "Clean", values: { inL: 0, inR: 0, panL: 0, panR: 127, mstCho: 0, mstDel: 0, mstRev: 0, overdrive: 0, patVol: 100 } },
      { name: "Input wet", values: { inL: 100, inR: 100, panL: 20, panR: 108, mstCho: 24, mstDel: 18, mstRev: 32, overdrive: 0, patVol: 100 } },
      { name: "Crunch", values: { overdrive: 48, patVol: 92 } },
      { name: "Quiet", values: { patVol: 72, overdrive: 0 } },
    ],
  },
];

const MENU_ROWS = [
  ["syn1", "syn2", "syn3"],
  ["filt", "amp", "master"],
  ["chorus", "delay", "reverb"],
  ["lfo1", "lfo2", "trig"],
] as const;

const field = "h-9 w-40 shrink-0 rounded border border-[#6b4e2e] bg-[#120e0a] px-2 text-sm text-[#f0d7a2]";
const goldBtn = "h-9 shrink-0 rounded border border-[#6b4e2e] bg-[#120e0a] px-3 font-mono text-[11px] tracking-widest text-[#e6c27a] uppercase disabled:opacity-40";

export function Menus() {
  const [open, setOpen] = useState(true);
  const [picked, setPicked] = useState<Record<string, number>>({});
  const applyFx = useCarrier((s) => s.applyFx);
  const scramble = useCarrier((s) => s.scramble);
  const generate = useCarrier((s) => s.generate);
  const likeCurrent = useCarrier((s) => s.likeCurrent);
  const writing = useCarrier((s) => s.writing);
  const fxChannel = useCarrier((s) => s.fxChannel);
  const pack = useCarrier((s) => s.pack);
  const origin = useCarrier((s) => s.origin);
  const characters = useCarrier((s) => s.characters);
  const set = useCarrier((s) => s.set);
  const byId = new Map(MENUS.map((menu) => [menu.id, menu]));

  const choose = (menu: Menu, index: number) => {
    const count = menu.presets.length;
    if (!count) return;
    const i = ((index % count) + count) % count;
    const preset = menu.presets[i]!;
    setPicked((prev) => ({ ...prev, [menu.id]: i }));
    void applyFx(preset.values, `${menu.label} · ${preset.name}`);
  };

  const sendMenu = (menu: Menu) => {
    const patch = useCarrier.getState().patch;
    const values = {} as Partial<Patch>;
    for (const id of menu.ids) values[id] = patch[id];
    const name = menu.presets[picked[menu.id] ?? -1]?.name;
    void applyFx(values, name ? `Sent ${menu.label} · ${name}` : `Sent ${menu.label}`);
  };

  const pickInstrument = (id: string) => {
    set({ pack: id, ...(id === "all" ? {} : { role: id as RoleId, source: "fresh" }) });
  };

  const rollChoices = () => {
    const instrument = PACKS[Math.floor(Math.random() * PACKS.length)]!;
    const library = LIBRARIES[Math.floor(Math.random() * LIBRARIES.length)]!;
    const slot = Math.floor(Math.random() * (CHARACTERS.length + 1));
    const character = CHARACTERS[slot];
    const id = instrument.id;
    set({
      pack: id,
      origin: library.id,
      characters: character ? [character.id] : [],
      character: character?.id ?? "",
      source: "fresh",
      ...(id === "all" ? {} : { role: id as RoleId }),
    });
  };

  return (
    <section className="mx-auto max-w-6xl border-b border-[#3a2a18] px-4">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex h-14 w-full items-center justify-between text-left">
        <span className="font-mono text-sm tracking-[0.22em] text-[#e6c27a] uppercase">Digitone menus</span>
        <span className="font-mono text-xs text-[#c47a4a]">{open ? "Hide" : "Show"}</span>
      </button>
      {open ? (
        <>
          <p className="mb-3 max-w-3xl text-sm text-[#cbb892]">
            LFO uses auto channel 16, the same as the sound. Depth and speed are silent in the middle, so move both off center and set mode to FRE if no notes are playing. Chorus, delay, reverb and master only listen on the FX channel. On the Digitone that is SETTINGS, MIDI CONFIG, CHANNELS, FX CH.
          </p>
          <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-[#e6c27a]">
            <label className="flex items-center gap-2">
              FX channel
              <input
                type="number"
                min={1}
                max={16}
                value={fxChannel}
                onChange={(e) => set({ fxChannel: Math.max(1, Math.min(16, Number(e.target.value) || 5)) })}
                className="h-9 w-14 shrink-0 rounded border border-[#6b4e2e] bg-[#120e0a] text-center text-[#f0d7a2]"
              />
            </label>
            <label className="flex items-center gap-2">
              Inst
              <select aria-label="Instrument" value={pack} onChange={(e) => pickInstrument(e.target.value)} className={field}>
                {PACKS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              Pack
              <select aria-label="SysEx pack" value={origin} onChange={(e) => set({ origin: e.target.value })} className={field}>
                {LIBRARIES.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-2">
              Character
              <select
                aria-label="Character"
                value={characters[0] ?? ""}
                onChange={(e) => {
                  const id = e.target.value;
                  set({ characters: id ? [id] : [], character: id, source: "fresh" });
                }}
                className={field}
              >
                <option value="">None</option>
                {CHARACTERS.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" disabled={writing} onClick={() => void generate()} className={goldBtn}>
              Gen
            </button>
            <button type="button" onClick={rollChoices} className={goldBtn}>
              Random
            </button>
            <button type="button" onClick={likeCurrent} className={goldBtn}>
              Like
            </button>
          </div>
          <div className="flex flex-col gap-4 pb-6">
            {MENU_ROWS.map((row) => (
              <div key={row.join("-")} className="grid grid-cols-1 gap-4 md:grid-cols-3">
                {row.map((id) => {
                  const menu = byId.get(id);
                  if (!menu) return null;
                  return (
                    <article
                      key={menu.id}
                      className="rounded-md border border-[#6b4e2e] bg-[#1c140e] p-3 shadow-[inset_0_1px_0_rgba(230,194,122,0.18),0_8px_18px_rgba(0,0,0,0.35)]"
                    >
                      <header className="mb-3 flex items-center justify-between gap-2 border-b border-[#3a2a18] pb-2">
                        <div className="min-w-0">
                          <p className="font-mono text-[10px] tracking-[0.2em] text-[#8a6a3a] uppercase">
                            {menu.page}
                            {menu.page === "FX" ? ` · ch ${fxChannel}` : menu.page === "LFO" ? " · auto 16" : ""}
                          </p>
                          <h3 className="font-mono text-sm text-[#f0d7a2]">{menu.label}</h3>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                          <select
                            aria-label={`${menu.label} presets`}
                            value={picked[menu.id] == null ? "" : (menu.presets[picked[menu.id]!]?.name ?? "")}
                            onChange={(e) => {
                              const index = menu.presets.findIndex((item) => item.name === e.target.value);
                              if (index >= 0) choose(menu, index);
                            }}
                            className="h-8 w-28 rounded border border-[#6b4e2e] bg-[#120e0a] px-1 text-xs text-[#e6c27a]"
                          >
                            <option value="">Presets</option>
                            {menu.presets.map((preset) => (
                              <option key={preset.name} value={preset.name}>
                                {preset.name}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            aria-label={`Previous ${menu.label} preset`}
                            onClick={() => choose(menu, (picked[menu.id] ?? 0) - 1)}
                            className="h-8 w-7 rounded border border-[#6b4e2e] font-mono text-sm text-[#e6c27a]"
                          >
                            ‹
                          </button>
                          <button
                            type="button"
                            aria-label={`Next ${menu.label} preset`}
                            onClick={() => choose(menu, (picked[menu.id] ?? -1) + 1)}
                            className="h-8 w-7 rounded border border-[#6b4e2e] font-mono text-sm text-[#e6c27a]"
                          >
                            ›
                          </button>
                          <button
                            type="button"
                            onClick={() => void scramble(menu.ids)}
                            className="h-8 rounded border border-[#6b4e2e] px-2 font-mono text-[10px] tracking-widest text-[#e6c27a] uppercase"
                          >
                            Rnd
                          </button>
                          <button
                            type="button"
                            onClick={() => sendMenu(menu)}
                            className="h-8 rounded border border-[#6b4e2e] px-2 font-mono text-[10px] tracking-widest text-[#e6c27a] uppercase"
                          >
                            Send
                          </button>
                        </div>
                      </header>
                      <div className="grid grid-cols-4 gap-x-1 gap-y-3">
                        {menu.ids.map((param) => (
                          <Knob key={param} id={param} compact />
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            ))}
          </div>
        </>
      ) : null}
    </section>
  );
}
