const fs = require('node:fs');
const { VOICES } = require('./synth.js');

const DEFAULTS = { enabled: true, voice: 'clover', volume: 0.6, variation: 0.4 };
const unit = (x, fallback) => (typeof x === 'number' && x >= 0 && x <= 1 ? x : fallback);

/** Return a valid settings object, replacing anything missing or odd. */
function clean(input, base = DEFAULTS) {
  const s = input && typeof input === 'object' ? input : {};
  return {
    enabled: typeof s.enabled === 'boolean' ? s.enabled : base.enabled,
    voice: typeof s.voice === 'string' && Object.hasOwn(VOICES, s.voice) ? s.voice : base.voice,
    volume: unit(s.volume, base.volume),
    variation: unit(s.variation, base.variation),
  };
}

function load(file) {
  try {
    return clean(JSON.parse(fs.readFileSync(file, 'utf8')));
  } catch {
    return { ...DEFAULTS };
  }
}

const save = (file, settings) => fs.writeFileSync(file, JSON.stringify(settings, null, 2));

module.exports = { DEFAULTS, clean, load, save };
