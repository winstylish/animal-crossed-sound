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

test('shortcuts, saved voices and old app settings are checked', () => {
  const s = clean({ shortcut: 'B', onlyApps: true, transpose: 40, presets: [{ name: ' Tiny ', voice: 'pip', pitch: 9 }, { name: '' }, 4] });
  assert.equal(s.shortcut, DEFAULTS.shortcut);
  assert.equal(s.appMode, 'only');
  assert.equal(s.transpose, 0);
  assert.deepEqual(s.presets, [{ name: 'Tiny', voice: 'pip', pitch: 0, tone: 0, ending: 0, variation: 0.4 }]);
  assert.equal(clean({ shortcut: 'Shift+B' }).shortcut, DEFAULTS.shortcut);
  assert.equal(clean({ shortcut: 'Control+Shift+F9' }).shortcut, 'Control+Shift+F9');
});
