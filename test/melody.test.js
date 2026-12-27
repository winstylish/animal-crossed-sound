const test = require('node:test');
const assert = require('node:assert');
const { createMelody } = require('../src/melody.js');

test('no wobble means no pitch change', () => {
  const next = createMelody();
  for (let t = 0; t < 5000; t += 100) assert.equal(next(t, 0), 1);
});

test('a new phrase starts perky and pitch stays in range', () => {
  const next = createMelody();
  assert.ok(next(0, 1) > 1);
  for (let t = 100; t < 100000; t += 100) {
    const semitones = Math.abs(12 * Math.log2(next(t, 1)));
    assert.ok(semitones <= 5.001, `${semitones}`);
  }
  assert.ok(next(200000, 1) > 1);
});
