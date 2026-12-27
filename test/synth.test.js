const test = require('node:test');
const assert = require('node:assert');
const { VOICES, renderLetter } = require('../src/synth.js');
const ALPHABET = [...'abcdefghijklmnopqrstuvwxyz'];

for (const voice of Object.keys(VOICES)) {
  test(`${voice}: every letter is clean, audible and short`, () => {
    for (const letter of ALPHABET) {
      const s = renderLetter(letter, voice);
      const peak = s.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
      const rms = Math.sqrt(s.reduce((m, x) => m + x * x, 0) / s.length);
      assert.ok(s.every(Number.isFinite), `${letter} has bad samples`);
      assert.ok(peak <= 0.9, `${letter} peak ${peak}`);
      assert.ok(rms > 0.08, `${letter} too quiet: ${rms}`);
      assert.ok(s.length < 44100 * 0.2, `${letter} too long`);
      assert.ok(Math.abs(s[s.length - 1]) < 0.01, `${letter} clicks at the end`);
    }
  });

  test(`${voice}: every letter sounds different`, () => {
    const seen = new Set(ALPHABET.map((l) => Buffer.from(renderLetter(l, voice).buffer).toString('base64')));
    assert.equal(seen.size, 26);
  });
}

test('non-letters are silent and case is ignored', () => {
  for (const x of ['1', ' ', '', 'ab', 'constructor']) assert.equal(renderLetter(x), null);
  assert.deepEqual(renderLetter('A'), renderLetter('a'));
});

test('extreme pitch and tone stay clean', () => {
  for (const voice of Object.keys(VOICES)) {
    for (const pitch of [-1, 1]) for (const tone of [-1, 1]) for (const letter of ALPHABET) {
      const s = renderLetter(letter, voice, 48000, { pitch, tone });
      assert.ok(s.every((x) => Number.isFinite(x) && Math.abs(x) <= 0.9), `${voice} ${letter}`);
    }
  }
});
