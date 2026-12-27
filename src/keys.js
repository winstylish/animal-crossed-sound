// Turns raw key events into key names like "a", "?" or "Space". Keeps no history.
const HELD_TIMEOUT_MS = 1500;
const NAMED = {
  Space: 'Space', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab',
  Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\',
  Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/',
};
const SHIFTED = { 1: '!', 2: '@', 3: '#', 4: '$', 5: '%', 6: '^', 7: '&', 8: '*', 9: '(', 0: ')', '/': '?' };

/**
 * onKey(name, { capital, repeat }) runs when a key goes down, or repeats while held.
 * onRelease(name) runs when it comes back up.
 */
function createKeyFilter(UiohookKey, onKey, onRelease = () => {}, now = Date.now) {
  const names = new Map();
  for (const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') names.set(UiohookKey[l], l.toLowerCase());
  for (const d of '0123456789') names.set(UiohookKey[d], d);
  for (const [code, name] of Object.entries(NAMED)) names.set(UiohookKey[code], name);
  const held = new Map(); // keys down right now

  return {
    down(e) {
      const name = names.get(e.keycode);
      if (!name) return;
      const previous = held.get(e.keycode);
      // The timeout recovers from a missed key-up, e.g. when the screen locks.
      const repeat = previous !== undefined && now() - previous.time < HELD_TIMEOUT_MS;
      const shortcut = repeat ? previous.shortcut : !!(e.ctrlKey || e.metaKey || e.altKey);
      const played = repeat ? previous.played : (e.shiftKey && SHIFTED[name]) || name;
      held.set(e.keycode, { time: now(), played, shortcut });
      if (shortcut) return; // not typing
      onKey(played, { capital: !!e.shiftKey && /^[a-z]$/.test(name), repeat });
    },
    up(e) {
      const key = held.get(e.keycode);
      held.delete(e.keycode);
      if (key && !key.shortcut) onRelease(key.played);
    },
  };
}

module.exports = { createKeyFilter };
