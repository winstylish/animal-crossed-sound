/* global Synth, Sounds, createMelody, chatterkeys */
const $ = (id) => document.getElementById(id);
const make = (tag, props = {}) => Object.assign(document.createElement(tag), props);
const MAX_SOUNDS = 12; // keeps very fast typing from piling up

const audio = new AudioContext({ latencyHint: 'interactive' });
const volume = audio.createGain();
const limiter = audio.createDynamicsCompressor();
volume.connect(limiter).connect(audio.destination);

const buffers = new Map();
const playing = new Set();
const nextPitch = createMelody();
let settings;
let lastApp = '';
let selected = 'a';

const soundFor = (key) => settings.keys[key] || Sounds.DEFAULTS[key];

function samplesFor(sound) {
  const [kind, value] = sound.split(':');
  if (kind === 'letter') return Synth.renderLetter(value, settings.voice, audio.sampleRate, settings);
  return kind === 'note' ? Sounds.renderNote(Number(value), audio.sampleRate) : Sounds.renderFx(value, audio.sampleRate);
}

function bufferFor(sound) {
  const id = sound.startsWith('letter') ? [sound, settings.voice, settings.pitch, settings.tone].join() : sound;
  if (!buffers.has(id)) {
    if (buffers.size > 400) buffers.clear();
    const samples = samplesFor(sound);
    const buffer = audio.createBuffer(1, samples.length, audio.sampleRate);
    buffer.copyToChannel(samples, 0);
    buffers.set(id, buffer);
  }
  return buffers.get(id);
}

let quiet;
function play(sound) {
  if (!settings || sound === 'none') return;
  if (audio.state !== 'running') audio.resume();
  if (playing.size >= MAX_SOUNDS) {
    const oldest = playing.values().next().value;
    playing.delete(oldest);
    oldest.stop();
  }
  const source = audio.createBufferSource();
  source.buffer = bufferFor(sound);
  // Notes stay in tune; only the voice wobbles.
  if (sound.startsWith('letter')) source.playbackRate.value = nextPitch(performance.now(), settings.variation);
  source.connect(volume);
  source.onended = () => playing.delete(source);
  playing.add(source);
  source.start();
  $('face').classList.add('talk');
  clearTimeout(quiet);
  quiet = setTimeout(() => $('face').classList.remove('talk'), 110);
}

const caps = new Map();
function press(key) {
  if (!settings) return;
  play(soundFor(key));
  const cap = caps.get(key);
  cap.classList.add('down');
  setTimeout(() => cap.classList.remove('down'), 110);
}

let samples = [];
function sample() {
  samples.forEach(clearTimeout);
  samples = [...'hello there'].map((l, i) => setTimeout(() => l !== ' ' && play(`letter:${l}`), i * 95));
}

function drawKeys() {
  for (const [key, cap] of caps) {
    cap.classList.toggle('changed', key in settings.keys);
    cap.setAttribute('aria-pressed', key === selected);
  }
  $('editing').textContent = `${selected.length === 1 ? selected.toUpperCase() : selected} plays`;
  $('sound').value = soundFor(selected);
  $('reset-key').disabled = !(selected in settings.keys);
}

function drawApps() {
  $('apps').replaceChildren(...settings.apps.map((name) => {
    const item = make('li', { textContent: name });
    const remove = make('button', { textContent: 'Remove', className: 'plain' });
    remove.setAttribute('aria-label', `Remove ${name}`);
    remove.addEventListener('click', () => chatterkeys.update({ apps: settings.apps.filter((a) => a !== name) }));
    item.append(remove);
    return item;
  }));
  $('no-apps').hidden = settings.apps.length > 0;
  const known = settings.apps.includes(lastApp);
  $('add-app').disabled = !lastApp || known;
  $('add-app').textContent = !lastApp ? 'Add an app' : known ? `${lastApp} is on the list` : `Add ${lastApp}`;
}

function render(state) {
  settings = state.settings;
  lastApp = state.lastApp;
  volume.gain.value = settings.volume ** 2 * 1.4;
  $('enabled').checked = settings.enabled;
  for (const id of ['volume', 'variation', 'pitch', 'tone']) $(id).value = settings[id];
  for (const [group, on] of Object.entries(settings.groups)) $(`group-${group}`).checked = on;
  $('login').checked = state.startAtLogin;
  $('only-apps').checked = settings.onlyApps;
  $(`voice-${settings.voice}`).checked = true;
  $('permission').hidden = !state.isMac || state.listening;
  $('shortcut').textContent = state.isMac ? '⌘ ⌥ B' : 'Ctrl + Alt + B';
  $('status').textContent = state.listenError ? `Can't hear the keyboard: ${state.listenError}`
    : !state.listening ? 'Waiting for permission'
    : !settings.enabled ? 'Muted'
    : settings.onlyApps ? 'On in the apps you chose.' : 'On. Type in any app.';
  drawKeys();
  drawApps();
}

for (const button of document.querySelectorAll('nav button')) {
  button.addEventListener('click', () => {
    for (const other of document.querySelectorAll('nav button')) {
      other.setAttribute('aria-pressed', other === button);
      $(`page-${other.dataset.page}`).hidden = other !== button;
    }
  });
}

for (const [id, voice] of Object.entries(Synth.VOICES)) {
  const label = make('label');
  const input = make('input', { type: 'radio', name: 'voice', id: `voice-${id}` });
  input.addEventListener('change', () => {
    settings.voice = id;
    chatterkeys.update({ voice: id });
    sample();
  });
  label.append(input, make('strong', { textContent: voice.label }), make('small', { textContent: voice.hint }));
  $('voices').append(label);
}

const ROWS = ['!@#$%^&*()?', '`1234567890-=', 'qwertyuiop[]\\', "asdfghjkl;'", 'zxcvbnm,./', ['Tab', 'Space', 'Enter', 'Backspace']];
for (const row of ROWS) {
  const line = make('div');
  for (const key of row) {
    const cap = make('button', { textContent: key.length === 1 ? key.toUpperCase() : key });
    cap.dataset.key = key;
    cap.dataset.group = Sounds.groupOf(key);
    cap.addEventListener('click', () => {
      selected = key;
      drawKeys();
      press(key);
    });
    caps.set(key, cap);
    line.append(cap);
  }
  $('board').append(line);
}

function options(label, list) {
  const group = make('optgroup', { label });
  group.append(...list.map(([value, text]) => make('option', { value, textContent: text })));
  return group;
}
const notes = [];
for (let n = Sounds.LOW_NOTE; n <= Sounds.HIGH_NOTE; n++) notes.push([`note:${n}`, `Note ${Sounds.noteLabel(n)}`]);
$('sound').append(
  make('option', { value: 'none', textContent: 'No sound' }),
  options('Effects', Object.entries(Sounds.FX).map(([id, fx]) => [`fx:${id}`, fx.label])),
  options('Voice', Object.keys(Synth.LETTERS).map((l) => [`letter:${l}`, `Letter ${l.toUpperCase()}`])),
  options('Notes', notes),
);
$('sound').addEventListener('change', (e) => {
  chatterkeys.update({ keys: { ...settings.keys, [selected]: e.target.value } });
  play(e.target.value);
});
$('reset-key').addEventListener('click', () => {
  const { [selected]: _gone, ...keys } = settings.keys;
  chatterkeys.update({ keys });
});
$('reset-keys').addEventListener('click', () => chatterkeys.update({ keys: {} }));

$('enabled').addEventListener('change', (e) => chatterkeys.update({ enabled: e.target.checked }));
for (const id of ['volume', 'variation', 'pitch', 'tone']) {
  $(id).addEventListener('input', (e) => chatterkeys.update({ [id]: Number(e.target.value) }));
  $(id).addEventListener('change', sample);
}
for (const group of ['letters', 'numbers', 'symbols', 'editing']) {
  $(`group-${group}`).addEventListener('change', (e) => chatterkeys.update({ groups: { [group]: e.target.checked } }));
}
$('hear').addEventListener('click', sample);
$('reset-shape').addEventListener('click', () => chatterkeys.update({ pitch: 0, tone: 0 }));
$('only-apps').addEventListener('change', (e) => chatterkeys.update({ onlyApps: e.target.checked }));
$('add-app').addEventListener('click', () => chatterkeys.update({ apps: [...settings.apps, lastApp] }));
$('login').addEventListener('change', (e) => chatterkeys.setStartAtLogin(e.target.checked));
$('open-permission').addEventListener('click', () => chatterkeys.openPermission());

chatterkeys.onKey(press);
chatterkeys.onState(render);
chatterkeys.getState().then(render);
