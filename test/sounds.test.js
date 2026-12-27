const test = require('node:test');
const assert = require('node:assert');
const S = require('../src/sounds.js');

function check(name, s) {
  const peak = s.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  assert.ok(s.every(Number.isFinite), `${name} has bad samples`);
  assert.ok(peak > 0.1 && peak <= 0.86, `${name} peak ${peak}`);
  assert.ok(Math.abs(s[0]) < 0.02 && Math.abs(s[s.length - 1]) < 0.02, `${name} clicks`);
}

test('every effect and note is clean', () => {
  for (const rate of [44100, 48000]) {
    for (const id of Object.keys(S.FX)) check(id, S.renderFx(id, rate));
    for (let n = S.LOW_NOTE; n <= S.HIGH_NOTE; n++) check(S.noteLabel(n), S.renderNote(n, rate));
  }
});

test('every key has a valid default sound', () => {
  for (const [key, sound] of Object.entries(S.DEFAULTS)) assert.ok(S.isSound(sound), key);
});

test('unknown sounds are refused', () => {
  for (const id of ['fx:toString', 'note:12', 'note:99', 'letter:aa', 'letter:', 'fx:pop:x', '', null, 3]) {
    assert.equal(S.isSound(id), false, String(id));
  }
});
