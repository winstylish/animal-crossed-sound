const fs = require('node:fs');
const { VOICES } = require('./synth.js');
const { INSTRUMENTS, isKey, isSound } = require('./sounds.js');

const DEFAULTS = {
  enabled: true, voice: 'clover', volume: 0.6, variation: 0.4, pitch: 0, tone: 0,
  groups: { letters: true, numbers: true, symbols: true, editing: true },
  keys: {}, // only the keys the user changed: { "a": "fx:pop" }
  ending: 0, // how much each letter bends down (-1) or up (1) as it ends
  excited: true, // capitals sound higher and louder
  cutOff: true, // each letter softly cuts off the last
  repeat: false, // held keys keep making sounds
  shuffle: false, // letters play random letter sounds
  instrument: 'musicbox',
  transpose: 0,
  shortcut: 'CommandOrControl+Alt+B',
  presets: [], // saved voices
  appMode: 'all', // 'all', 'only' the listed apps, or all 'except' them
  apps: [],
};
const between = (x, min, max, fallback) => (typeof x === 'number' && x >= min && x <= max ? x : fallback);
const flag = (x, fallback) => (typeof x === 'boolean' ? x : fallback);
const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

const oneOf = (x, choices, fallback) => (typeof x === 'string' && Object.hasOwn(choices, x) ? x : fallback);
const APP_MODES = { all: 1, only: 1, except: 1 };

/** At least one of Ctrl, Cmd or Alt, plus a letter, digit or function key. */
const isShortcut = (x) => typeof x === 'string'
  && /^((CommandOrControl|Control|Command|Alt|Shift)\+)+([A-Z0-9]|F([1-9]|1\d|2[0-4]))$/.test(x) && /Control|Command|Alt/.test(x);

function cleanPreset(p) {
  if (!isObject(p) || typeof p.name !== 'string' || !p.name.trim()) return null;
  return {
    name: p.name.trim().slice(0, 30),
    voice: oneOf(p.voice, VOICES, DEFAULTS.voice),
    pitch: between(p.pitch, -1, 1, 0),
    tone: between(p.tone, -1, 1, 0),
    ending: between(p.ending, -1, 1, 0),
    variation: between(p.variation, 0, 1, DEFAULTS.variation),
  };
}

/** Return a valid settings object, replacing anything missing or odd. */
function clean(input, base = DEFAULTS) {
  const s = isObject(input) ? input : {};
  const groups = isObject(s.groups) ? s.groups : {};
  return {
    enabled: flag(s.enabled, base.enabled),
    voice: oneOf(s.voice, VOICES, base.voice),
    volume: between(s.volume, 0, 1, base.volume),
    variation: between(s.variation, 0, 1, base.variation),
    pitch: between(s.pitch, -1, 1, base.pitch),
    tone: between(s.tone, -1, 1, base.tone),
    groups: Object.fromEntries(Object.keys(DEFAULTS.groups).map((g) => [g, flag(groups[g], base.groups[g])])),
    keys: isObject(s.keys)
      ? Object.fromEntries(Object.entries(s.keys).filter(([k, v]) => isKey(k) && isSound(v)))
      : base.keys,
    ending: between(s.ending, -1, 1, base.ending),
    excited: flag(s.excited, base.excited),
    cutOff: flag(s.cutOff, base.cutOff),
    repeat: flag(s.repeat, base.repeat),
    shuffle: flag(s.shuffle, base.shuffle),
    instrument: oneOf(s.instrument, INSTRUMENTS, base.instrument),
    transpose: Number.isInteger(s.transpose) ? between(s.transpose, -12, 12, base.transpose) : base.transpose,
    shortcut: isShortcut(s.shortcut) ? s.shortcut : base.shortcut,
    presets: Array.isArray(s.presets) ? s.presets.map(cleanPreset).filter(Boolean).slice(0, 30) : base.presets,
    // Version 0.1.0 saved this as onlyApps.
    appMode: oneOf(s.appMode, APP_MODES, s.onlyApps === true ? 'only' : base.appMode),
    apps: Array.isArray(s.apps)
      ? [...new Set(s.apps.filter((a) => typeof a === 'string' && a && a.length < 200))].slice(0, 100)
      : base.apps,
  };
}

function load(file) {
  try {
    return clean(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch {
    return clean({});
  }
}

const save = (file, settings) => fs.writeFileSync(file, JSON.stringify(settings, null, 2));

module.exports = { DEFAULTS, clean, load, save, isShortcut };
