// Every sound is generated here with Web Audio; there are no audio files.
// The voice is the device's own Thai text-to-speech, when it has one.
const KEY = 'nuu-phlu-taek-muted';
let context = null;
let out = null;
let hiss = null;
let muted = false;
try { muted = localStorage.getItem(KEY) === '1'; } catch { /* no storage */ }

// Browsers only allow sound after the person touches the page.
function unlock() {
  if (!context) {
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio) return;
    context = new Audio();
    out = context.createGain();
    out.gain.value = muted ? 0 : 0.5;
    out.connect(context.createDynamicsCompressor()).connect(context.destination);
    hiss = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (context.state === 'suspended') context.resume();
}
for (const type of ['pointerdown', 'keydown']) addEventListener(type, unlock);

function envelope(at, length, volume) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(out);
  return gain;
}
function tone(at, from, to, length, volume = 0.3, type = 'triangle') {
  const osc = context.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + length);
  osc.connect(envelope(at, length, volume));
  osc.start(at);
  osc.stop(at + length + 0.05);
}
function noise(at, from, to, length, volume = 0.3, type = 'bandpass') {
  const source = context.createBufferSource();
  source.buffer = hiss;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = type;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  source.connect(filter).connect(envelope(at, length, volume));
  source.start(at, Math.random());
  source.stop(at + length + 0.05);
}

const SOUNDS = {
  turn: (t) => { tone(t, 660, 660, 0.18); tone(t + 0.13, 990, 990, 0.3); },
  pass: (t) => tone(t, 420, 300, 0.12, 0.2),
  draw: (t) => { noise(t, 1200, 4200, 0.22, 0.4); tone(t + 0.2, 240, 180, 0.08, 0.2); },
  card: (t) => noise(t, 3500, 900, 0.16, 0.35),
  peek: (t) => { tone(t, 1900, 1900, 0.04, 0.2, 'square'); tone(t + 0.1, 500, 1500, 0.35, 0.16, 'sine'); },
  swap: (t) => { for (const d of [0, 0.16]) { tone(t + d, 190 - d * 300, 80, 0.13, 0.5); noise(t + d, 700, 300, 0.08, 0.3); } },
  shortcut: (t) => { tone(t, 760, 140, 0.45, 0.25, 'sine'); noise(t + 0.1, 400, 200, 0.35, 0.25); },
  reverse: (t) => { for (let i = 0; i < 7; i++) tone(t + i * 0.065, 900 - i * 85, 860 - i * 85, 0.06, 0.2, 'square'); },
  recall: (t) => { for (const [d, f] of [[0, 1500], [0.07, 2100], [0.13, 1250], [0.22, 1800], [0.33, 1000]]) tone(t + d, f, f * 0.9, 0.16, 0.18); },
  find: (t) => { noise(t, 900, 2600, 0.2, 0.3); tone(t + 0.15, 520, 780, 0.2, 0.25); },
  boom: (t) => { noise(t, 5000, 8000, 0.9, 0.25, 'highpass'); for (const d of [0, 0.2, 0.4, 0.6]) tone(t + d, 880, 700, 0.12, 0.2, 'square'); },
  shield: (t) => { tone(t, 220, 900, 0.16, 0.4); noise(t + 0.42, 900, 90, 0.5, 0.6, 'lowpass'); },
  shuffle: (t) => { for (let i = 0; i < 12; i++) noise(t + i * 0.055, 2600, 1500, 0.05, 0.3); },
  out: (t) => {
    tone(t, 400, 2600, 0.95, 0.16, 'sine');
    noise(t + 1, 1600, 60, 1.1, 1, 'lowpass');
    tone(t + 1, 130, 38, 0.7, 0.8, 'sine');
    for (let i = 0; i < 9; i++) noise(t + 1.3 + i * 0.08, 5000, 3000, 0.05, 0.2);
  },
  win: (t) => [523, 659, 784, 659, 1047].forEach((f, i) => tone(t + i * 0.14, f, f, i === 4 ? 0.7 : 0.18, 0.3)),
};

export function play(name, delay = 0) {
  if (!muted && context?.state === 'running') SOUNDS[name](context.currentTime + 0.02 + delay);
}

let voice = null;
function findVoice() {
  voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().replace('_', '-').startsWith('th')) ?? null;
}
const canSpeak = 'speechSynthesis' in window;
if (canSpeak) {
  findVoice();
  speechSynthesis.addEventListener?.('voiceschanged', findVoice);
}
export function speak(text) {
  if (muted || !canSpeak || !voice) return;
  // When moves come faster than speech, drop the backlog and say the newest.
  if (speechSynthesis.pending) speechSynthesis.cancel();
  const line = new SpeechSynthesisUtterance(text);
  line.voice = voice;
  line.lang = voice.lang;
  line.rate = 1.1;
  speechSynthesis.speak(line);
}

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  if (out) out.gain.value = muted ? 0 : 0.5;
  if (muted && canSpeak) speechSynthesis.cancel();
  try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* no storage */ }
}
