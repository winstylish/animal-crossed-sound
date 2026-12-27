// Turns raw key events into key names like "a", "?" or "Space". Keeps no history.
const HELD_TIMEOUT_MS = 1500;
const NAMED = {
  Space: 'Space', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab',
  Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
};
const SHIFTED = { 1: '!', 2: '@', 3: '#', 4: '$', 5: '%', 6: '^', 7: '&', 8: '*', 9: '(', 0: ')', '/': '?' };

function createKeyFilter(UiohookKey, onKey, now = Date.now) {
  const names = new Map();
  for (const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') names.set(UiohookKey[l], l.toLowerCase());
  for (const d of '0123456789') names.set(UiohookKey[d], d);
  for (const [code, name] of Object.entries(NAMED)) names.set(UiohookKey[code], name);
  const held = new Map(); // keys down right now, so auto-repeat stays quiet

  return {
    down(e) {
      const name = names.get(e.keycode);
      if (!name) return;
      const previous = held.get(e.keycode);
      held.set(e.keycode, now());
      // The timeout recovers from a missed key-up, e.g. when the screen locks.
      if (previous !== undefined && now() - previous < HELD_TIMEOUT_MS) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return; // shortcuts, not typing
      onKey((e.shiftKey && SHIFTED[name]) || name);
    },
    up(e) {
      held.delete(e.keycode);
    },
  };
}

module.exports = { createKeyFilter };
