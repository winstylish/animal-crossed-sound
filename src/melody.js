// Shapes a run of letters into a phrase: starts perky, drifts, resets after a pause.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.createMelody = factory().createMelody;
})(typeof self !== 'undefined' ? self : this, () => {
  const PAUSE_MS = 600;
  const LIMIT = 5; // semitones either way at full wobble

  function createMelody(random = Math.random) {
    let drift = 0;
    let previous = -Infinity;
    /** Playback speed for the next letter. amount: 0 (flat) to 1 (very sing-song). */
    return (now, amount) => {
      if (now - previous > PAUSE_MS) drift = 2 + random() * 2;
      else drift = drift * 0.72 + (random() * 2 - 1) * 2.6;
      previous = now;
      drift = Math.max(-LIMIT, Math.min(LIMIT, drift));
      return 2 ** ((drift * amount) / 12);
    };
  }

  return { createMelody };
});
