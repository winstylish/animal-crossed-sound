const test = require('node:test');
const assert = require('node:assert');
const { DEFAULTS, clean, load } = require('../src/settings.js');

test('bad or missing settings fall back to defaults', () => {
  assert.deepEqual(clean({ voice: 'toString', volume: 9, enabled: 'yes' }), DEFAULTS);
  assert.deepEqual(load('does-not-exist.json'), DEFAULTS);
});

test('a partial change keeps the other settings', () => {
  const current = { enabled: false, voice: 'pip', volume: 0.2, variation: 0 };
  assert.deepEqual(clean({ volume: 0.9 }, current), { ...current, volume: 0.9 });
});
