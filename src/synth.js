// Original formant synthesizer: every sound is computed here, no recordings.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Synth = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  // Vowel formant frequencies in Hz.
  const VOWELS = {
    a: [780, 1250, 2600],
    e: [530, 1850, 2550],
    i: [300, 2300, 3000],
    o: [480, 880, 2450],
    u: [330, 950, 2300],
    r: [420, 1200, 1650],
  };

  // Consonants. `from`: formants the vowel glides out of. `noise`: hiss centre
  // in Hz. `hiss`/`gap`: seconds of hiss / silence. `voiced`: hum level in onset.
  const ONSETS = {
    '': { from: null, hiss: 0, gap: 0, voiced: 0 },
    b: { from: [200, 800, 2200], hiss: 0.004, noise: 700, gap: 0.006, voiced: 0.3 },
    ch: { from: [280, 2000, 2700], hiss: 0.034, noise: 3300, gap: 0.004, voiced: 0 },
    d: { from: [220, 1750, 2700], hiss: 0.006, noise: 3600, gap: 0.005, voiced: 0.3 },
    f: { from: [250, 1000, 2300], hiss: 0.036, noise: 6000, gap: 0, voiced: 0 },
    g: { from: [220, 2100, 2400], hiss: 0.01, noise: 1900, gap: 0.005, voiced: 0.3 },
    h: { from: null, hiss: 0.03, noise: 1500, gap: 0, voiced: 0 },
    j: { from: [250, 2000, 2700], hiss: 0.022, noise: 3000, gap: 0.004, voiced: 0.4 },
    k: { from: [280, 2100, 2400], hiss: 0.022, noise: 2100, gap: 0.01, voiced: 0 },
    l: { from: [340, 1150, 2800], hiss: 0, gap: 0, voiced: 0.6, hold: 0.026 },
    m: { from: [260, 950, 2200], hiss: 0, gap: 0, voiced: 0.45, hold: 0.032 },
    n: { from: [260, 1600, 2600], hiss: 0, gap: 0, voiced: 0.45, hold: 0.032 },
    p: { from: [250, 800, 2200], hiss: 0.014, noise: 900, gap: 0.01, voiced: 0 },
    r: { from: [330, 1100, 1550], hiss: 0, gap: 0, voiced: 0.6, hold: 0.026 },
    s: { from: [280, 1700, 2600], hiss: 0.042, noise: 6800, gap: 0, voiced: 0 },
    t: { from: [260, 1800, 2700], hiss: 0.016, noise: 4500, gap: 0.008, voiced: 0 },
    v: { from: [250, 1000, 2300], hiss: 0.026, noise: 5200, gap: 0, voiced: 0.5 },
    w: { from: [300, 650, 2200], hiss: 0, gap: 0, voiced: 0.6, hold: 0.024 },
    y: { from: [270, 2300, 3000], hiss: 0, gap: 0, voiced: 0.6, hold: 0.022 },
    z: { from: [270, 1700, 2600], hiss: 0.034, noise: 6200, gap: 0, voiced: 0.5 },
  };

  // letter: [consonant, first vowel, final vowel]
  const LETTERS = {
    a: ['', 'e', 'i'], b: ['b', 'i', 'i'], c: ['s', 'i', 'i'], d: ['d', 'i', 'i'],
    e: ['', 'i', 'i'], f: ['f', 'e', 'e'], g: ['j', 'i', 'i'], h: ['h', 'a', 'e'],
    i: ['', 'a', 'i'], j: ['j', 'e', 'i'], k: ['k', 'e', 'i'], l: ['l', 'e', 'o'],
    m: ['m', 'e', 'e'], n: ['n', 'e', 'e'], o: ['', 'o', 'u'], p: ['p', 'i', 'i'],
    q: ['k', 'i', 'u'], r: ['r', 'a', 'r'], s: ['s', 'e', 'e'], t: ['t', 'i', 'i'],
    u: ['y', 'u', 'u'], v: ['v', 'i', 'i'], w: ['w', 'u', 'a'], x: ['ch', 'e', 'e'],
    y: ['w', 'a', 'i'], z: ['z', 'i', 'i'],
  };

  // pitch: Hz. size: formant scale (bigger = smaller creature). breath: 0..1.
  // scoop/lift/fall: semitones the pitch slides up into, peaks by and drops at the
  // end of a syllable. soft: 0..1, how rounded (less buzzy) the voice is.
  const VOICES = {
    pip: { label: 'Pip', hint: 'tiny and excitable', pitch: 470, size: 1.36, length: 0.1, breath: 0.04, scoop: 4, lift: 3, fall: 1.5, soft: 0.45 },
    clover: { label: 'Clover', hint: 'sweet and friendly', pitch: 345, size: 1.22, length: 0.115, breath: 0.06, scoop: 3, lift: 2.2, fall: 2.5, soft: 0.6 },
    bramble: { label: 'Bramble', hint: 'gruff but cuddly', pitch: 185, size: 1.02, length: 0.125, breath: 0.1, scoop: 2, lift: 2.5, fall: 4, soft: 0.35 },
    fizz: { label: 'Fizz', hint: 'giggly and airy', pitch: 400, size: 1.28, length: 0.088, breath: 0.16, scoop: 1.5, lift: 4, fall: -1.5, soft: 0.55 },
    biscuit: { label: 'Biscuit', hint: 'bouncy and cheeky', pitch: 270, size: 1.14, length: 0.1, breath: 0.05, scoop: 5, lift: 3.5, fall: 3, soft: 0.4 },
    maple: { label: 'Maple', hint: 'calm and mellow', pitch: 235, size: 1.1, length: 0.135, breath: 0.12, scoop: 1, lift: 1.2, fall: 2, soft: 0.8 },
    moss: { label: 'Moss', hint: 'big and sleepy', pitch: 125, size: 0.9, length: 0.14, breath: 0.14, scoop: 1.5, lift: 1.5, fall: 5, soft: 0.5 },
    dot: { label: 'Dot', hint: 'crisp and beepy', pitch: 310, size: 1.4, length: 0.08, breath: 0, scoop: 0, lift: 0.5, fall: 0, soft: 0.1 },
  };

  // Small fixed pitch steps, in semitones, so words come out as little tunes.
  const TUNE = [0, 2, -1, 1, 3, -2, 0, 2, 3, -1, 1, 0, -2, -1, 2, 1, -2, 0, 2, 1, 3, -1, -2, 1, 2, 0];

  function rng(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
    };
  }

  // Two-pole resonator; frequency may change every sample.
  function resonator(rate) {
    let y1 = 0;
    let y2 = 0;
    return (x, freq, width) => {
      const f = Math.min(freq, rate * 0.45);
      const r = Math.exp((-Math.PI * width) / rate);
      const y = (1 - r) * x + 2 * r * Math.cos((2 * Math.PI * f) / rate) * y1 - r * r * y2;
      y2 = y1;
      y1 = y;
      return y;
    };
  }

  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => {
    const c = Math.max(0, Math.min(1, t));
    return c * c * (3 - 2 * c);
  };

  /**
   * Render one letter to mono samples in -1..1, or null if it isn't a-z.
   * pitch and tone run from -1 to 1 and reshape the chosen voice.
   */
  function renderLetter(letter, voiceId = 'clover', rate = 44100, { pitch = 0, tone: toneShift = 0 } = {}) {
    const key = String(letter).toLowerCase();
    if (!Object.hasOwn(LETTERS, key)) return null;
    const base = VOICES[voiceId] || VOICES.clover;
    const voice = { ...base, pitch: base.pitch * 2 ** (pitch * 0.6), size: base.size * 1.25 ** toneShift };
    const [onsetId, startId, endId] = LETTERS[key];
    const onset = ONSETS[onsetId];
    const start = VOWELS[startId];
    const end = VOWELS[endId];
    const from = onset.from || start;
    const noise = rng(key.charCodeAt(0) * 7919);

    const vowelAt = onset.hiss + onset.gap + (onset.hold || 0);
    const total = vowelAt + voice.length;
    const out = new Float32Array(Math.ceil(total * rate));
    const formants = [resonator(rate), resonator(rate), resonator(rate)];
    const widths = [90, 120, 190];
    const gains = [1, 0.8, 0.5];
    const hissFilter = resonator(rate);
    let phase = 0;
    let last = 0;
    let tone = 0;
    const step = TUNE[key.charCodeAt(0) - 97];

    for (let i = 0; i < out.length; i++) {
      const t = i / rate;
      const v = (t - vowelAt) / voice.length; // <0 during the consonant
      const p = Math.max(0, v);
      const bend = step
        - voice.scoop * (1 - smooth(p / 0.3))
        + voice.lift * Math.sin(Math.PI * Math.min(1, p))
        - voice.fall * smooth((p - 0.45) / 0.55);
      const f0 = voice.pitch * 2 ** (bend / 12);
      phase = (phase + f0 / rate) % 1;

      // Rounded glottal pulse, differentiated for brightness.
      const pulse = phase < 0.6 ? Math.sin((Math.PI * phase) / 0.6) ** 2 : 0;
      const buzz = (pulse - last) * (rate / f0) * 0.12;
      last = pulse;

      const voicedLevel = v < 0
        ? onset.voiced * smooth(t / 0.008)
        : mix(onset.voiced, 1, smooth((t - vowelAt) / 0.01));
      // Rounding off the top harmonics takes the edge off the buzz.
      const cutoff = voice.pitch * mix(14, 4, voice.soft);
      tone += (buzz - tone) * (1 - Math.exp((-2 * Math.PI * cutoff) / rate));
      const source = (tone + noise() * voice.breath) * voicedLevel;

      const glide = smooth((t - vowelAt) / 0.028);
      const morph = smooth((p - 0.25) / 0.6);
      let sample = 0;
      for (let k = 0; k < 3; k++) {
        const freq = mix(from[k], mix(start[k], end[k], morph), glide) * voice.size;
        // The resonator is louder at low frequencies; level it so vowels stay clear.
        const level = 12 * Math.sin((2 * Math.PI * Math.min(freq, rate * 0.25)) / rate);
        sample += formants[k](source, freq, widths[k]) * gains[k] * level;
      }

      if (onset.hiss) {
        const env = smooth(t / 0.003) * (1 - smooth((t - onset.hiss * 0.6) / (onset.hiss * 0.7)));
        sample += hissFilter(noise() * env, onset.noise, 1400) * 0.9;
      }
      out[i] = sample * smooth(t / 0.002) * (1 - smooth((v - 0.5) / 0.5));
    }

    // Same loudness for every letter, with a peak ceiling.
    let sum = 0;
    let peak = 0;
    for (const s of out) {
      sum += s * s;
      peak = Math.max(peak, Math.abs(s));
    }
    const gain = Math.min(0.17 / Math.sqrt(sum / out.length), 0.89 / peak);
    for (let i = 0; i < out.length; i++) out[i] *= gain;
    return out;
  }

  return { LETTERS, VOICES, renderLetter };
});
