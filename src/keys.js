// Turns raw key events into single letters. Keeps no history of what was typed.
const HELD_TIMEOUT_MS = 1500;

function createLetterFilter(UiohookKey, onLetter, now = Date.now) {
  const letters = new Map();
  for (const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') letters.set(UiohookKey[l], l.toLowerCase());
  const held = new Map(); // keys down right now, so auto-repeat stays quiet

  return {
    down(e) {
      const letter = letters.get(e.keycode);
      if (!letter) return;
      const previous = held.get(e.keycode);
      held.set(e.keycode, now());
      // The timeout recovers from a missed key-up, e.g. when the screen locks.
      if (previous !== undefined && now() - previous < HELD_TIMEOUT_MS) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return; // shortcuts, not typing
      onLetter(letter);
    },
    up(e) {
      held.delete(e.keycode);
    },
  };
}

module.exports = { createLetterFilter };
