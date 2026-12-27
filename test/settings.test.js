const test = require('node:test');
const assert = require('node:assert');
const { DEFAULTS, clean, load } = require('../src/settings.js');

test('bad or missing settings fall back to defaults', () => {
  assert.deepEqual(clean({ voice: 'toString', volume: 9, enabled: 'yes' }), DEFAULTS);
  assert.deepEqual(load('does-not-exist.json'), DEFAULTS);
});

test('a partial change keeps the other settings', () => {
  const current = clean({ enabled: false, voice: 'pip', volume: 0.2, keys: { a: 'fx:pop' }, apps: ['Notes'] });
  assert.deepEqual(clean({ volume: 0.9 }, current), { ...current, volume: 0.9 });
});

test('bad key sounds and apps are dropped', () => {
  const s = clean({ keys: { a: 'fx:pop', b: 'nope', F13: 'fx:pop' }, apps: ['Notes', 'Notes', 7, ''], groups: { numbers: false } });
  assert.deepEqual(s.keys, { a: 'fx:pop' });
  assert.deepEqual(s.apps, ['Notes']);
  assert.equal(s.groups.numbers, false);
  assert.equal(s.groups.letters, true);
});
