const fs = require('node:fs');
const { VOICES } = require('./synth.js');
const { isKey, isSound } = require('./sounds.js');

const DEFAULTS = {
  enabled: true, voice: 'clover', volume: 0.6, variation: 0.4, pitch: 0, tone: 0,
  groups: { letters: true, numbers: true, symbols: true, editing: true },
  keys: {}, // only the keys the user changed: { "a": "fx:pop" }
  onlyApps: false,
  apps: [],
};
const between = (x, min, max, fallback) => (typeof x === 'number' && x >= min && x <= max ? x : fallback);
const flag = (x, fallback) => (typeof x === 'boolean' ? x : fallback);
const isObject = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

/** Return a valid settings object, replacing anything missing or odd. */
function clean(input, base = DEFAULTS) {
  const s = isObject(input) ? input : {};
  const groups = isObject(s.groups) ? s.groups : {};
  return {
    enabled: flag(s.enabled, base.enabled),
    voice: typeof s.voice === 'string' && Object.hasOwn(VOICES, s.voice) ? s.voice : base.voice,
    volume: between(s.volume, 0, 1, base.volume),
    variation: between(s.variation, 0, 1, base.variation),
    pitch: between(s.pitch, -1, 1, base.pitch),
    tone: between(s.tone, -1, 1, base.tone),
    groups: Object.fromEntries(Object.keys(DEFAULTS.groups).map((g) => [g, flag(groups[g], base.groups[g])])),
    keys: isObject(s.keys)
      ? Object.fromEntries(Object.entries(s.keys).filter(([k, v]) => isKey(k) && isSound(v)))
      : base.keys,
    onlyApps: flag(s.onlyApps, base.onlyApps),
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

module.exports = { DEFAULTS, clean, load, save };
