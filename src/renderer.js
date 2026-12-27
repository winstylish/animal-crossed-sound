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
let capturing = false;
const SLIDERS = ['volume', 'variation', 'pitch', 'tone', 'ending'];
const SWITCHES = ['enabled', 'excited', 'cutOff', 'repeat', 'shuffle'];
const CHOICES = ['instrument', 'transpose'];

const soundFor = (key) => settings.keys[key] || Sounds.DEFAULTS[key];

function samplesFor(sound) {
  const [kind, value] = sound.split(':');
  if (kind === 'letter') return Synth.renderLetter(value, settings.voice, audio.sampleRate, settings);
  return kind === 'note'
    ? Sounds.renderNote(Number(value) + settings.transpose, audio.sampleRate, settings.instrument)
    : Sounds.renderFx(value, audio.sampleRate);
}

function bufferFor(sound) {
  const id = [sound, ...(sound.startsWith('letter') ? [settings.voice, settings.pitch, settings.tone]
    : sound.startsWith('note') ? [settings.instrument, settings.transpose] : [])].join();
  if (!buffers.has(id)) {
    if (buffers.size > 400) buffers.clear();
    const samples = samplesFor(sound);
    const buffer = audio.createBuffer(1, samples.length, audio.sampleRate);
    buffer.copyToChannel(samples, 0);
    buffers.set(id, buffer);
  }
  return buffers.get(id);
}

/** Fade a sound out over a few milliseconds and stop it. */
function hush(sound, seconds) {
  const now = audio.currentTime;
  sound.gain.gain.setTargetAtTime(0, now, seconds / 4);
  sound.source.stop(now + seconds);
}

let quiet;
let speaking; // the letter being spoken now
function play(sound, { capital = false } = {}) {
  if (!settings || sound === 'none') return null;
  if (audio.state !== 'running') audio.resume();
  if (playing.size >= MAX_SOUNDS) {
    const oldest = playing.values().next().value;
    playing.delete(oldest);
    hush(oldest, 0.02);
  }
  const isLetter = sound.startsWith('letter');
  const source = audio.createBufferSource();
  const gain = audio.createGain();
  const started = { source, gain, held: false };
  source.buffer = bufferFor(sound);
  source.connect(gain).connect(volume);

  if (isLetter) { // notes stay in tune; only the voice bends and wobbles
    const excited = capital && settings.excited;
    const wobble = Math.min(1, settings.variation + (excited ? 0.25 : 0));
    const speed = nextPitch(performance.now(), wobble) * (excited ? 2 ** (3 / 12) : 1);
    source.playbackRate.setValueAtTime(speed, audio.currentTime);
    if (settings.ending) {
      source.playbackRate.exponentialRampToValueAtTime(speed * 2 ** ((settings.ending * 7) / 12), audio.currentTime + source.buffer.duration);
    }
    if (excited) gain.gain.value = 1.3;
    if (settings.cutOff && speaking && playing.has(speaking)) hush(speaking, 0.03);
    speaking = started;
  } else if (sound.startsWith('note') && Sounds.INSTRUMENTS[settings.instrument].sustain) {
    source.loop = true;
    started.held = true;
    gain.gain.setValueAtTime(0, audio.currentTime);
    gain.gain.linearRampToValueAtTime(1, audio.currentTime + 0.02);
  }

  source.onended = () => playing.delete(started);
  playing.add(started);
  source.start();
  if (started.held) source.stop(audio.currentTime + 10); // in case a key-up is missed
  $('face').classList.add('talk');
  clearTimeout(quiet);
  quiet = setTimeout(() => $('face').classList.remove('talk'), 110);
  return started;
}

const letGo = (sound) => sound && sound.held && playing.has(sound) && hush(sound, 0.15);
/** Play once, for clicks: a held note lets go by itself. */
function preview(sound) {
  const started = play(sound);
  setTimeout(letGo, 400, started);
}

const caps = new Map();
const heldNotes = new Map();
function flash(key) {
  const cap = caps.get(key);
  cap.classList.add('down');
  setTimeout(() => cap.classList.remove('down'), 110);
}
function press({ key, capital, repeat }) {
  if (!settings) return;
  let sound = soundFor(key);
  if (repeat && sound.startsWith('note')) return; // it is already ringing
  if (settings.shuffle && sound.startsWith('letter')) {
    sound = `letter:${String.fromCharCode(97 + Math.floor(Math.random() * 26))}`;
  }
  letGo(heldNotes.get(key));
  heldNotes.set(key, play(sound, { capital }));
  // A lit key would give away what shuffle hides.
  if (!settings.shuffle) flash(key);
}
function release(key) {
  letGo(heldNotes.get(key));
  heldNotes.delete(key);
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

const SHAPE = ['voice', 'pitch', 'tone', 'ending', 'variation'];
function drawPresets() {
  const current = settings.presets.findIndex((p) => SHAPE.every((k) => p[k] === settings[k]));
  $('presets').replaceChildren(
    make('option', { value: '-1', textContent: settings.presets.length ? 'Saved voices' : 'No saved voices yet' }),
    ...settings.presets.map((p, i) => make('option', { value: String(i), textContent: p.name })),
  );
  $('presets').value = String(current);
  $('presets').disabled = !settings.presets.length;
  $('delete-preset').disabled = current < 0;
}

const showShortcut = (keys, isMac) => keys.split('+').map((k) => ({
  CommandOrControl: isMac ? 'Cmd' : 'Ctrl', Control: 'Ctrl', Command: isMac ? 'Cmd' : 'Win', Alt: isMac ? 'Option' : 'Alt',
}[k] || k)).join(' + ');

function render(state) {
  settings = state.settings;
  lastApp = state.lastApp;
  volume.gain.value = settings.volume ** 2 * 1.4;
  for (const id of [...SLIDERS, ...CHOICES]) $(id).value = settings[id];
  for (const id of SWITCHES) $(id).checked = settings[id];
  for (const [group, on] of Object.entries(settings.groups)) $(`group-${group}`).checked = on;
  $('login').checked = state.startAtLogin;
  $('app-mode').value = settings.appMode;
  $(`voice-${settings.voice}`).checked = true;
  $('permission').hidden = !state.isMac || state.listening;
  if (!capturing) $('shortcut').textContent = showShortcut(settings.shortcut, state.isMac);
  $('shortcut-error').textContent = state.shortcutError;
  $('status').textContent = state.listenError ? `Can't hear the keyboard: ${state.listenError}`
    : !state.listening ? 'Waiting for permission'
    : !settings.enabled ? 'Muted'
    : settings.appMode !== 'all' ? 'On in the apps you chose.' : 'On. Type in any app.';
  drawKeys();
  drawApps();
  drawPresets();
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
      flash(key);
      preview(soundFor(key));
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
  preview(e.target.value);
});
$('reset-key').addEventListener('click', () => {
  const { [selected]: _gone, ...keys } = settings.keys;
  chatterkeys.update({ keys });
});
$('reset-keys').addEventListener('click', () => chatterkeys.update({ keys: {} }));

for (const [id, instrument] of Object.entries(Sounds.INSTRUMENTS)) {
  $('instrument').append(make('option', { value: id, textContent: instrument.label }));
}
for (let n = 12; n >= -12; n--) {
  const text = n ? `${n > 0 ? '+' : '−'}${Math.abs(n)}` : 'nothing';
  $('transpose').append(make('option', { value: String(n), textContent: text }));
}
$('instrument').addEventListener('change', (e) => {
  settings.instrument = e.target.value;
  chatterkeys.update({ instrument: settings.instrument });
  preview('note:60');
});
$('transpose').addEventListener('change', (e) => {
  settings.transpose = Number(e.target.value);
  chatterkeys.update({ transpose: settings.transpose });
  preview('note:60');
});

for (const id of SWITCHES) $(id).addEventListener('change', (e) => chatterkeys.update({ [id]: e.target.checked }));
for (const id of SLIDERS) {
  $(id).addEventListener('input', (e) => chatterkeys.update({ [id]: Number(e.target.value) }));
  $(id).addEventListener('change', sample);
}
for (const group of ['letters', 'numbers', 'symbols', 'editing']) {
  $(`group-${group}`).addEventListener('change', (e) => chatterkeys.update({ groups: { [group]: e.target.checked } }));
}
$('hear').addEventListener('click', sample);
$('reset-shape').addEventListener('click', () => chatterkeys.update({ pitch: 0, tone: 0, ending: 0, variation: 0.4 }));
$('app-mode').addEventListener('change', (e) => chatterkeys.update({ appMode: e.target.value }));

$('preset-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const name = $('preset-name').value.trim();
  if (!name) return;
  const preset = { name, ...Object.fromEntries(SHAPE.map((k) => [k, settings[k]])) };
  chatterkeys.update({ presets: [...settings.presets.filter((p) => p.name !== name), preset] });
  $('preset-name').value = '';
});
$('presets').addEventListener('change', (e) => {
  const { name: _name, ...shape } = settings.presets[e.target.value] || {};
  Object.assign(settings, shape);
  chatterkeys.update(shape);
  sample();
});
$('delete-preset').addEventListener('click', () => {
  const index = Number($('presets').value);
  chatterkeys.update({ presets: settings.presets.filter((_p, i) => i !== index) });
});

function stopCapture(shortcut) {
  capturing = false;
  $('set-shortcut').textContent = 'Change';
  chatterkeys.setShortcut(shortcut || settings.shortcut);
}
$('set-shortcut').addEventListener('click', () => {
  if (capturing) return stopCapture();
  capturing = true;
  $('set-shortcut').textContent = 'Cancel';
  $('shortcut').textContent = 'Press the new shortcut…';
});
window.addEventListener('keydown', (e) => {
  if (!capturing) return;
  if (e.code === 'Escape') return stopCapture();
  const main = e.code.match(/^(?:Key|Digit)(\w)$/)?.[1] || e.code.match(/^F\d+$/)?.[0];
  if (!main) return;
  e.preventDefault();
  const parts = [e.ctrlKey && 'Control', e.metaKey && 'Command', e.altKey && 'Alt', e.shiftKey && 'Shift', main];
  stopCapture(parts.filter(Boolean).join('+'));
});
$('add-app').addEventListener('click', () => chatterkeys.update({ apps: [...settings.apps, lastApp] }));
$('login').addEventListener('change', (e) => chatterkeys.setStartAtLogin(e.target.checked));
$('open-permission').addEventListener('click', () => chatterkeys.openPermission());

chatterkeys.onKey(press);
chatterkeys.onRelease(release);
chatterkeys.onState(render);
chatterkeys.getState().then(render);
