// Original notes and effects, plus which sound each key plays by default.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Sounds = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  // Each effect is a list of short parts: from/to in Hz, at/len in seconds.
  const FX = {
    pop: { label: 'Pop', parts: [{ from: 320, to: 900, len: 0.06 }] },
    bloop: { label: 'Bloop', parts: [{ from: 620, to: 240, len: 0.11 }] },
    tap: { label: 'Tap', parts: [{ from: 210, to: 150, len: 0.05 }, { noise: 0.5, from: 1800, len: 0.012 }] },
    tick: { label: 'Tick', parts: [{ from: 1500, to: 1300, len: 0.025 }] },
    thud: { label: 'Thud', parts: [{ from: 150, to: 70, len: 0.13 }] },
    swish: { label: 'Swish', parts: [{ noise: 1, from: 900, to: 4200, len: 0.13 }] },
    sweep: { label: 'Sweep back', parts: [{ noise: 1, from: 3600, to: 700, len: 0.12 }] },
    chirp: { label: 'Chirp', parts: [{ from: 1400, to: 2300, len: 0.05 }, { at: 0.06, from: 1600, to: 2600, len: 0.05 }] },
    boing: { label: 'Boing', parts: [{ from: 190, to: 420, len: 0.24, wobble: 0.16 }] },
    twinkle: { label: 'Twinkle', parts: [{ from: 1319, len: 0.12 }, { at: 0.05, from: 1760, len: 0.12 }, { at: 0.1, from: 2217, len: 0.18 }] },
    ding: { label: 'Ding', parts: [{ from: 1175, len: 0.35 }, { from: 2960, len: 0.16, level: 0.3 }] },
    curious: { label: 'Curious', parts: [{ from: 420, to: 400, len: 0.08 }, { at: 0.09, from: 480, to: 840, len: 0.14 }] },
    hooray: { label: 'Hooray', parts: [{ from: 520, to: 700, len: 0.07 }, { at: 0.08, from: 780, to: 1050, len: 0.15 }] },
    zip: { label: 'Zip', parts: [{ from: 300, to: 2400, len: 0.1, level: 0.7 }] },
    squeak: { label: 'Squeak', parts: [{ from: 1700, to: 1100, len: 0.09, wobble: 0.08 }] },
    knock: { label: 'Double knock', parts: [{ from: 260, to: 180, len: 0.05 }, { at: 0.08, from: 260, to: 180, len: 0.06 }] },
  };

  const NOTE_NAMES = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
  const LOW_NOTE = 48;
  const HIGH_NOTE = 84;
  const noteLabel = (n) => `${NOTE_NAMES[n % 12]}${Math.floor(n / 12) - 1}`;

  const DEFAULTS = {
    1: 'note:60', 2: 'note:62', 3: 'note:64', 4: 'note:65', 5: 'note:67',
    6: 'note:69', 7: 'note:71', 8: 'note:72', 9: 'note:74', 0: 'note:76',
    '!': 'fx:hooray', '@': 'fx:boing', '#': 'fx:knock', $: 'fx:ding', '%': 'fx:zip',
    '^': 'fx:chirp', '&': 'fx:squeak', '*': 'fx:twinkle', '(': 'fx:pop', ')': 'fx:bloop',
    '`': 'fx:tick', '-': 'fx:swish', '=': 'fx:knock', '[': 'fx:pop', ']': 'fx:bloop', '\\': 'fx:zip',
    ';': 'fx:tick', "'": 'fx:tick', ',': 'fx:tap', '.': 'fx:thud', '/': 'fx:swish', '?': 'fx:curious',
    Space: 'fx:tap', Enter: 'fx:ding', Backspace: 'fx:sweep', Tab: 'fx:zip',
  };
  for (const l of 'abcdefghijklmnopqrstuvwxyz') DEFAULTS[l] = `letter:${l}`;

  const isKey = (key) => typeof key === 'string' && Object.hasOwn(DEFAULTS, key);

  function groupOf(key) {
    if (/^[a-z]$/.test(key)) return 'letters';
    if (/^\d$/.test(key)) return 'numbers';
    return key.length === 1 ? 'symbols' : 'editing';
  }

  function isSound(id) {
    if (id === 'none') return true;
    if (typeof id !== 'string') return false;
    const [kind, value, extra] = id.split(':');
    if (extra !== undefined || !value) return false;
    if (kind === 'letter') return /^[a-z]$/.test(value);
    if (kind === 'fx') return Object.hasOwn(FX, value);
    return kind === 'note' && /^\d\d$/.test(value) && value >= LOW_NOTE && value <= HIGH_NOTE;
  }

  function level(out, target) {
    let sum = 0;
    let peak = 0;
    for (const s of out) { sum += s * s; peak = Math.max(peak, Math.abs(s)); }
    const gain = Math.min(target / Math.sqrt(sum / out.length), 0.85 / peak);
    return out.map((s) => s * gain);
  }

  // Short attack, then a fade that reaches exactly zero.
  const fade = (t, len, attack = 0.003) => Math.min(1, t / attack) * Math.max(0, 1 - t / len) ** 2;

  function renderFx(id, rate = 44100) {
    if (!Object.hasOwn(FX, id)) return null;
    const { parts } = FX[id];
    const total = Math.max(...parts.map((p) => (p.at || 0) + p.len));
    const out = new Float32Array(Math.ceil(total * rate));
    let seed = 1;
    for (const p of parts) {
      const first = Math.round((p.at || 0) * rate);
      const to = p.to || p.from;
      let phase = 0;
      let low = 0;
      let band = 0;
      for (let i = 0; i < p.len * rate && first + i < out.length; i++) {
        const t = i / rate;
        const wobble = 1 + (p.wobble || 0) * Math.sin(2 * Math.PI * 17 * t);
        const freq = p.from * (to / p.from) ** (t / p.len) * wobble;
        let s;
        if (p.noise) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          const k = 2 * Math.sin((Math.PI * freq) / rate);
          low += k * band;
          band += k * (seed / 2147483648 - 1 - low - 0.6 * band);
          s = band * p.noise;
        } else {
          phase += (2 * Math.PI * freq) / rate;
          s = Math.sin(phase) + 0.2 * Math.sin(2 * phase);
        }
        out[first + i] += s * fade(t, p.len) * (p.level || 1);
      }
    }
    return level(out, 0.15);
  }

  /** A soft music-box pluck. */
  function renderNote(note, rate = 44100) {
    const freq = 440 * 2 ** ((note - 69) / 12);
    const len = 0.55;
    const out = new Float32Array(Math.ceil(len * rate));
    for (let i = 0; i < out.length; i++) {
      const t = i / rate;
      const w = 2 * Math.PI * freq * t;
      out[i] = (Math.sin(w) * Math.exp(-5 * t) + 0.35 * Math.sin(3 * w) * Math.exp(-14 * t)
        + 0.15 * Math.sin(5.4 * w) * Math.exp(-30 * t)) * Math.min(1, t / 0.002) * (1 - t / len);
    }
    return level(out, 0.14);
  }

  return { DEFAULTS, FX, LOW_NOTE, HIGH_NOTE, noteLabel, isKey, isSound, groupOf, renderFx, renderNote };
});
