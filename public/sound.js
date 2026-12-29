// Every sound is generated here with Web Audio; there are no effect files.
// Card callouts are the exception: see callout() below.
const KEY = 'nuu-phlu-taek-muted';
let context = null;
let out = null; // everything, for mute
let fx = null;
let voiceBus = null;
let musicBus = null;
let bus = null; // carries one effect at its own level
let hiss = null;
let muted = false;
try { muted = localStorage.getItem(KEY) === '1'; } catch { /* no storage */ }

// Each slider goes from 0 to 1. FULL is the real gain when a slider is at the top.
const VOLUME_KEY = 'nuu-phlu-taek-volumes';
const FULL = { music: 1.4, fx: 0.625, voice: 0.55 };
const volumes = { music: 0.5, fx: 0.8, voice: 0.9 };
try {
  const saved = JSON.parse(localStorage.getItem(VOLUME_KEY)) ?? {};
  for (const kind of Object.keys(volumes)) if (saved[kind] >= 0 && saved[kind] <= 1) volumes[kind] = saved[kind];
} catch { /* no storage */ }
function applyVolumes() {
  if (!context) return;
  fx.gain.value = volumes.fx * FULL.fx;
  voiceBus.gain.value = volumes.voice * FULL.voice;
  musicBus.gain.value = document.hidden ? 0 : volumes.music * FULL.music;
}
document.addEventListener('visibilitychange', applyVolumes);
export const getVolume = (kind) => volumes[kind];
export function setVolume(kind, value) {
  volumes[kind] = Math.min(1, Math.max(0, value));
  applyVolumes();
  try { localStorage.setItem(VOLUME_KEY, JSON.stringify(volumes)); } catch { /* no storage */ }
}

// Browsers only allow sound after the person touches the page.
function unlock() {
  if (!context) {
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio) return;
    context = new Audio();
    out = context.createGain();
    out.gain.value = muted ? 0 : 1;
    [fx, voiceBus, musicBus] = [0, 1, 2].map(() => { const g = context.createGain(); g.connect(out); return g; });
    applyVolumes();
    out.connect(context.createDynamicsCompressor()).connect(context.destination);
    hiss = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (context.state === 'suspended') context.resume();
  warmUp();
  startMusic();
}
for (const type of ['pointerdown', 'keydown']) addEventListener(type, unlock);

function envelope(at, length, volume) {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(bus);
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

// Measured so that every effect is about equally loud, with the launch loudest.
const LEVELS = {
  turn: 2.7,
  pass: 11.7,
  draw: 14.2,
  card: 13.5,
  peek: 4.8,
  swap: 4.2,
  shortcut: 5.2,
  reverse: 6.6,
  recall: 6.3,
  find: 7.0,
  boom: 4.8,
  cheese: 5.0,
  gulp: 4.0,
  shield: 8.3,
  shuffle: 13.6,
  out: 2.0,
  win: 2.4,
};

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
  // Timed to the scenes in scene.js
  cheese: (t) => {
    noise(t + 0.75, 500, 2600, 0.3, 0.3);
    tone(t + 0.95, 500, 1500, 0.22, 0.18, 'sine');
    for (let i = 0; i < 12; i++) tone(t + 1.65 + i * 0.065, i % 2 ? 900 : 700, 500, 0.045, 0.16, 'square');
    for (let i = 0; i < 8; i++) noise(t + 2.5 + i * 0.17, 1900, 800, 0.07, 0.34);
    for (let i = 0; i < 5; i++) tone(t + 3.95 + i * 0.17, 110, 70, 0.1, 0.3, 'sine');
    tone(t + 4.5, 150, 72, 0.42, 0.24, 'sawtooth');
  },
  gulp: (t) => {
    for (const d of [0.65, 1.1]) tone(t + d, 160, 420, 0.28, 0.24, 'sawtooth');
    noise(t + 1.85, 900, 60, 0.45, 0.8, 'lowpass');
    tone(t + 1.85, 120, 42, 0.4, 0.6, 'sine');
    for (const [d, f] of [[2.35, 294], [2.55, 294], [2.75, 196]]) tone(t + d, f, f * 0.96, 0.2, 0.22, 'square');
  },
  find: (t) => { noise(t, 900, 2600, 0.2, 0.3); tone(t + 0.15, 520, 780, 0.2, 0.25); },
  boom: (t) => {
    noise(t, 2600, 70, 1.3, 0.3, 'lowpass');
    tone(t, 150, 40, 0.8, 0.22, 'sine');
    for (let i = 0; i < 16; i++) noise(t + 0.35 + i * 0.075, 6500 - i * 200, 3000, 0.05, 0.07 + (i % 3) * 0.03);
  },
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
  if (muted || context?.state !== 'running') return;
  bus = context.createGain();
  bus.gain.value = LEVELS[name];
  bus.connect(fx);
  SOUNDS[name](context.currentTime + 0.02 + delay);
}

let voice = null;
// Natural (AI) voices first: Edge calls them "Online (Natural)". Old built-in voices are the last choice.
function findVoice() {
  const score = (v) => (/natural|neural/i.test(v.name) ? 3 : /premium|enhanced|google/i.test(v.name) ? 2 : v.localService ? 0 : 1);
  [voice = null] = speechSynthesis.getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith('th'))
    .sort((a, b) => score(b) - score(a));
}
const canSpeak = 'speechSynthesis' in window;
if (canSpeak) {
  findVoice();
  speechSynthesis.addEventListener?.('voiceschanged', findVoice);
}
// Card callouts: the device's voice says only the names, which players type
// themselves. The rest is a recorded clip in /voice, one per card.
const CARDS_WITH_VOICE = ['peek', 'swap', 'shortcut', 'reverse', 'recall', 'cheese', 'gulp', 'shield'];
let warm = false;
// Load every clip and wake the device's voice early, so the first callout is not late.
function warmUp() {
  if (warm) return;
  warm = true;
  CARDS_WITH_VOICE.forEach(clip);
  if (!canSpeak || muted) return;
  const line = new SpeechSynthesisUtterance(' ');
  line.volume = 0;
  speechSynthesis.speak(line);
}
const clips = new Map();
function clip(id) {
  if (!clips.has(id)) {
    clips.set(id, fetch(`/voice/${id}.mp3`)
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(res.status))))
      .then((data) => context.decodeAudioData(data))
      .catch(() => { clips.delete(id); return null; }));
  }
  return clips.get(id);
}

let current = 0; // a newer callout replaces the one being spoken
let playing = null;
const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

function sayName(name) {
  if (!canSpeak || !voice || !name) return Promise.resolve();
  const line = new SpeechSynthesisUtterance(name);
  line.voice = voice;
  line.lang = voice.lang;
  line.volume = volumes.voice;
  line.rate = 1.3;
  const done = new Promise((resolve) => { line.onend = resolve; line.onerror = resolve; });
  speechSynthesis.speak(line);
  return Promise.race([done, wait(2500)]); // some browsers never report the end
}
async function playClip(id) {
  const buffer = await clip(id);
  if (!buffer) return null;
  return () => new Promise((resolve) => {
    playing = context.createBufferSource();
    playing.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = 1.7;
    playing.connect(gain).connect(voiceBus);
    playing.onended = () => { duck(false); resolve(); };
    duck(true);
    playing.start();
  });
}

// Effects step back while a clip plays, so the words stay clear.
function duck(on) {
  fx.gain.setTargetAtTime(volumes.fx * FULL.fx * (on ? 0.4 : 1), context.currentTime, 0.05);
}

const LONGEST_WAIT = 0.6;
// The name starts after `delay` seconds and the clip at `clipAt`, to match the scene.
// A slow voice may hold the clip back by LONGEST_WAIT at most.
export async function callout(name, id, target, delay = 0, clipAt = delay) {
  if (muted || context?.state !== 'running') return;
  const mine = ++current;
  hush(); // the new card's effect should not play under the old callout
  const stale = () => muted || mine !== current;
  const named = wait(delay * 1000).then(() => (stale() ? null : sayName(name)));
  const [start] = await Promise.all([playClip(id), wait(clipAt * 1000),
    Promise.race([named, wait((clipAt + LONGEST_WAIT) * 1000)])]);
  if (stale() || !start) return;
  await start();
  if (target && !stale()) await sayName(target);
}
function hush() {
  if (canSpeak) speechSynthesis.cancel();
  try { playing?.stop(); } catch { /* already finished */ }
}

export const isMuted = () => muted;
export function toggleMute() {
  muted = !muted;
  if (out) out.gain.value = muted ? 0 : 1;
  if (muted) hush();
  try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch { /* no storage */ }
}

// Background music, written for this game: a slow, swinging tune on five notes.
// Letters are chords; numbers are steps up a C pentatonic scale, '.' is a rest.
const CHORDS = { C: [48, 64, 67, 71], A: [45, 60, 64, 67], F: [41, 57, 60, 64], G: [43, 59, 62, 64], E: [40, 59, 62, 67], D: [38, 57, 60, 65] };
const PENTATONIC = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81];
const TUNE = [
  ['C', '4..5.4.2'], ['A', '3...2.0.'], ['F', '1.2.3..5'], ['G', '4.......'],
  ['C', '4..5.7.5'], ['A', '4...3.2.'], ['F', '3.1.2..1'], ['C', '0.......'],
  ['E', '7..6.5..'], ['A', '5.4.2...'], ['D', '1.2.4..5'], ['G', '6...4...'],
  ['E', '7..8.7.5'], ['A', '4...5.4.'], ['D', '3..2.1..'], ['G', '1...2...'],
];
const STEP = 60 / 80 / 2; // eighth notes at 80 beats a minute
let nextStep = 0;
let stepAt = 0;
let musicTimer = null;

function note(midi, at, length, volume, type, attack = 0.01) {
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.value = 440 * 2 ** ((midi - 69) / 12);
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.linearRampToValueAtTime(volume, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(gain).connect(musicBus);
  osc.start(at);
  osc.stop(at + length + 0.05);
}
function shaker(at, volume) {
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = hiss;
  filter.type = 'highpass';
  filter.frequency.value = 7000;
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.06);
  source.connect(filter).connect(gain).connect(musicBus);
  source.start(at, Math.random());
  source.stop(at + 0.08);
}
function musicStep(step, at) {
  const [chord, melody] = TUNE[Math.floor(step / 8) % TUNE.length];
  const beat = step % 8;
  const [bass, ...pad] = CHORDS[chord];
  if (beat === 0) for (const m of pad) note(m, at, STEP * 8.5, 0.05, 'sine', 0.5);
  if (beat === 0 || beat === 5) note(bass, at, STEP * 2.6, 0.2, 'sine', 0.02);
  if (beat % 2) shaker(at, 0.035);
  const degree = melody[beat];
  // Leaving out a note now and then keeps the loop from feeling mechanical.
  if (degree !== '.' && (beat === 0 || Math.random() > 0.12)) {
    const m = PENTATONIC[Number(degree)];
    note(m, at, 0.9, 0.15, 'triangle');
    note(m + 12, at, 0.35, 0.035, 'sine');
  }
}
function startMusic() {
  if (musicTimer) return;
  stepAt = context.currentTime + 0.3;
  musicTimer = setInterval(() => {
    if (context.state !== 'running') return;
    if (stepAt < context.currentTime) stepAt = context.currentTime + 0.05; // the page was asleep
    while (stepAt < context.currentTime + 0.7) {
      if (volumes.music > 0 && !document.hidden) musicStep(nextStep, stepAt + (nextStep % 2 ? STEP * 0.16 : 0));
      nextStep++;
      stepAt += STEP;
    }
  }, 200);
}
