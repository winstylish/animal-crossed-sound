/* global Synth, createMelody, chatterkeys */
const $ = (id) => document.getElementById(id);
const MAX_SOUNDS = 12; // keeps very fast typing from piling up

const audio = new AudioContext({ latencyHint: 'interactive' });
const volume = audio.createGain();
const limiter = audio.createDynamicsCompressor();
volume.connect(limiter).connect(audio.destination);

const buffers = new Map();
const playing = new Set();
const nextPitch = createMelody();
let settings;

function bufferFor(letter, voice) {
  const key = voice + letter;
  if (!buffers.has(key)) {
    const samples = Synth.renderLetter(letter, voice, audio.sampleRate);
    const buffer = audio.createBuffer(1, samples.length, audio.sampleRate);
    buffer.copyToChannel(samples, 0);
    buffers.set(key, buffer);
  }
  return buffers.get(key);
}

let quiet;
function play(letter) {
  if (!settings) return;
  if (audio.state !== 'running') audio.resume();
  if (playing.size >= MAX_SOUNDS) playing.values().next().value.stop();
  const source = audio.createBufferSource();
  source.buffer = bufferFor(letter, settings.voice);
  source.playbackRate.value = nextPitch(performance.now(), settings.variation);
  source.connect(volume);
  source.onended = () => playing.delete(source);
  playing.add(source);
  source.start();

  const key = $(`key-${letter}`);
  $('face').classList.add('talk');
  key.classList.add('down');
  setTimeout(() => key.classList.remove('down'), 110);
  clearTimeout(quiet);
  quiet = setTimeout(() => $('face').classList.remove('talk'), 110);
}

function render(state) {
  settings = state.settings;
  volume.gain.value = settings.volume ** 2 * 1.4;
  $('enabled').checked = settings.enabled;
  $('volume').value = settings.volume;
  $('variation').value = settings.variation;
  $('login').checked = state.startAtLogin;
  $(`voice-${settings.voice}`).checked = true;
  $('permission').hidden = !state.isMac || state.listening;
  $('shortcut').textContent = state.isMac ? '⌘ ⌥ B' : 'Ctrl + Alt + B';
  $('status').textContent = state.listenError ? `Can't hear the keyboard: ${state.listenError}`
    : !state.listening ? 'Waiting for permission'
    : settings.enabled ? 'On. Type in any app.' : 'Muted';
  for (const letter of Object.keys(Synth.LETTERS)) bufferFor(letter, settings.voice);
}

for (const [id, voice] of Object.entries(Synth.VOICES)) {
  const label = document.createElement('label');
  const input = Object.assign(document.createElement('input'), { type: 'radio', name: 'voice', id: `voice-${id}` });
  const name = Object.assign(document.createElement('strong'), { textContent: voice.label });
  const hint = Object.assign(document.createElement('small'), { textContent: voice.hint });
  input.addEventListener('change', () => {
    settings.voice = id;
    chatterkeys.update({ voice: id });
    [...'hello'].forEach((l, i) => setTimeout(play, i * 95, l));
  });
  label.append(input, name, hint);
  $('voices').append(label);
}

for (const letter of Object.keys(Synth.LETTERS)) {
  const button = Object.assign(document.createElement('button'), { id: `key-${letter}`, textContent: letter.toUpperCase() });
  button.addEventListener('click', () => play(letter));
  $('keys').append(button);
}

$('enabled').addEventListener('change', (e) => chatterkeys.update({ enabled: e.target.checked }));
for (const id of ['volume', 'variation']) {
  $(id).addEventListener('input', (e) => chatterkeys.update({ [id]: Number(e.target.value) }));
}
$('login').addEventListener('change', (e) => chatterkeys.setStartAtLogin(e.target.checked));
$('open-permission').addEventListener('click', () => chatterkeys.openPermission());

chatterkeys.onLetter(play);
chatterkeys.onState(render);
chatterkeys.getState().then(render);
