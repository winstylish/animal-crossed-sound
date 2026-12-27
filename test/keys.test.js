const test = require('node:test');
const assert = require('node:assert');
const { UiohookKey } = require('uiohook-napi');
const { createKeyFilter } = require('../src/keys.js');

function setup() {
  const heard = [];
  let time = 0;
  const filter = createKeyFilter(UiohookKey, (l, { repeat }) => repeat || heard.push(l), undefined, () => time);
  return { heard, filter, wait: (ms) => { time += ms; } };
}

test('typing keys are heard, others are not', () => {
  const { heard, filter } = setup();
  for (const k of ['H', 'I', 'Space', 'Escape', 'Slash']) filter.down({ keycode: UiohookKey[k] });
  assert.deepEqual(heard, ['h', 'i', 'Space', '/']);
});

test('holding a key makes one sound, pressing again makes another', () => {
  const { heard, filter, wait } = setup();
  const a = { keycode: UiohookKey.A };
  for (let i = 0; i < 100; i++) { filter.down(a); wait(33); }
  assert.deepEqual(heard, ['a']);
  filter.up(a);
  filter.down(a);
  assert.deepEqual(heard, ['a', 'a']);
});

test('shortcuts are silent', () => {
  const { heard, filter } = setup();
  filter.down({ keycode: UiohookKey.C, ctrlKey: true });
  filter.down({ keycode: UiohookKey.V, metaKey: true });
  assert.deepEqual(heard, []);
});

test('a missed key-up does not mute a letter forever', () => {
  const { heard, filter, wait } = setup();
  filter.down({ keycode: UiohookKey.L });
  wait(5000);
  filter.down({ keycode: UiohookKey.L });
  assert.deepEqual(heard, ['l', 'l']);
});

test('shift picks the symbol, but letters stay the same', () => {
  const { heard, filter } = setup();
  for (const k of ['1', 'Slash', 'A']) filter.down({ keycode: UiohookKey[k], shiftKey: true });
  assert.deepEqual(heard, ['!', '?', 'a']);
});

test('capitals, repeats and releases are reported', () => {
  const events = [];
  const filter = createKeyFilter(UiohookKey, (k, info) => events.push([k, info.capital, info.repeat]), (k) => events.push(['up', k]));
  filter.down({ keycode: UiohookKey.A, shiftKey: true });
  filter.down({ keycode: UiohookKey.A, shiftKey: true });
  filter.up({ keycode: UiohookKey.A });
  filter.down({ keycode: UiohookKey[1], shiftKey: true });
  filter.up({ keycode: UiohookKey[1] });
  assert.deepEqual(events, [['a', true, false], ['a', true, true], ['up', 'a'], ['!', false, false], ['up', '!']]);
});
