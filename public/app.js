// Draws whatever the server's newest `state` says. See API.md.
import { CARDS, NEEDS_TARGET, PICTURE_BOX } from '/cards.js';
import { callout, getVolume, isMuted, play, setVolume, toggleMute } from '/sound.js';

const cardName = (id) => CARDS[id][0];

const app = document.getElementById('app');
const toast = document.getElementById('toast');
let menuOpen = false;
let names = new Map(); // kept after someone leaves, so results still show who they were
let revealAt = 0; // popups marked 'late' wait until this time, so the fireworks can finish
let scene = null; // the 3D table; stays null if this device cannot draw it
let socket, state = null, seat = read(sessionStorage), selected = null, clockEnd = 0, retry = 0, toastTimer;

function read(store) {
  try { return JSON.parse(store.getItem('nuu-phlu-taek-seat')); } catch { return null; }
}
function remember(value) {
  seat = value;
  for (const store of [sessionStorage, localStorage]) {
    try {
      if (value) store.setItem('nuu-phlu-taek-seat', JSON.stringify(value));
      else store.removeItem('nuu-phlu-taek-seat');
    } catch { /* private mode: the game still works, only reconnect is lost */ }
  }
}

// Build elements with textContent, so player names can never become HTML.
function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : value);
  }
  el.append(...children.flat().filter((c) => c !== null && c !== undefined && c !== false));
  return el;
}
function picture(id) { // only ever called with the fixed drawings in cards.js
  const box = document.createElement('template');
  box.innerHTML = `<svg class="picture" viewBox="${PICTURE_BOX}" aria-hidden="true">${CARDS[id][2]}</svg>`;
  return box.content.firstChild;
}
const button = (key, text, onclick, extra = {}) =>
  h('button', { type: 'button', class: 'btn', 'data-key': key, onclick, ...extra }, text);

function say(text) {
  toast.textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.textContent = ''; }, 4000);
}
function send(message) {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  else say('ยังไม่ได้เชื่อมต่อ กำลังลองใหม่');
}

function connect() {
  socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  socket.onopen = () => {
    retry = 0;
    toast.textContent = '';
    if (seat) send({ type: 'rejoin', room: seat.room, token: seat.token });
  };
  socket.onclose = () => {
    say('หลุดการเชื่อมต่อ กำลังเชื่อมต่อใหม่');
    setTimeout(connect, Math.min(8000, 500 * 2 ** retry++));
  };
  socket.onmessage = ({ data }) => receive(JSON.parse(data));
}

function receive(message) {
  if (message.type === 'joined') {
    remember({ room: message.room, token: message.token });
  } else if (message.type === 'state') {
    const old = state?.game;
    if (state?.room !== message.room) names = new Map();
    for (const p of message.players) names.set(p.id, p.name);
    announce(state, message);
    if (old && old.phase !== 'over' && message.game?.phase === 'over') revealAt = performance.now() + 5000;
    if (old && old.phase !== 'boom' && message.game?.phase === 'boom') revealAt = performance.now() + 2600;
    if (!message.game) menuOpen = false;
    state = message;
    clockEnd = performance.now() + (message.msLeft ?? 0);
    const game = message.game;
    if (!game || game.phase !== 'play' || game.turn !== message.you || old?.turn !== game.turn
      || !game.hand.includes(selected) || (selected === 'peek' && !game.canPeek)) selected = null;
    render();
  } else if (message.type === 'error') {
    say(message.message);
    // Also covers a server restart, which loses every room.
    if (['no_room', 'bad_token'].includes(message.code)) { remember(null); state = null; render(); }
  } else if (['left', 'closed', 'replaced'].includes(message.type)) {
    if (message.type === 'replaced') {
      seat = null; // the other window owns the seat now, so leave the saved copy alone
      try { sessionStorage.removeItem('nuu-phlu-taek-seat'); } catch { /* nothing saved */ }
      say('ที่นั่งนี้ถูกเปิดในหน้าต่างอื่น');
    } else {
      remember(null);
      if (message.message) say(message.message);
    }
    state = null;
    render();
  }
}

async function load3D() {
  try {
    const { createScene } = await import('/scene.js');
    scene = createScene(CARDS, showCard);
    if (state?.game) render();
  } catch (error) {
    console.warn('3D is not available, using the flat table', error);
  }
}

function render() {
  const key = document.activeElement?.dataset?.key;
  app.replaceChildren(!state ? home() : !state.game ? lobby() : table());
  scene?.frame(app.querySelector('.dock .hand')?.offsetHeight ?? 0);
  if (key) app.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus();
  tick();
}

// A real <dialog>, outside #app, so a new state from the server never closes it.
const guide = document.createElement('dialog');
guide.className = 'guide';
guide.setAttribute('aria-label', 'วิธีเล่น');
document.body.append(guide);
const guideButton = () => button('guide', 'วิธีเล่น', () => { guide.showModal(); guide.scrollTop = 0; });
guide.addEventListener('click', (e) => { if (e.target === guide) guide.close(); });
{
  const list = (tag, ...items) => h(tag, {}, items.map((text) => h('li', {}, text)));
  guide.append(h('div', {},
    h('h2', {}, 'วิธีเล่นหนูพลุแตก'),
    h('p', {}, 'เป็นหนูตัวสุดท้ายที่ยังนั่งอยู่บนเก้าอี้ ทุกตัวเริ่มด้วยไพ่ 4 ใบ: ไพ่สุ่ม 3 ใบที่ไม่มีพลุแตกแน่นอน และการ์ดร่มกันพลุ 1 ใบ ในกองจั่วมีร่มซ่อนอยู่อีกเท่าจำนวนผู้เล่น'),
    h('h3', {}, 'ตาของคุณ'),
    list('ol', 'ลงไพ่ 1 ใบ หรือกดข้ามไปจั่ว', 'จั่วไพ่ 1 ใบ แล้วตาถัดไปเริ่มทันที'),
    h('h3', {}, 'ถ้าจั่วโดนพลุแตก'),
    list('ul', 'ยังมีร่ม: กดใช้ร่มกันพลุเพื่อรอด พลุกลับเข้ากองแล้วสับใหม่ทั้งกอง ร่ม 1 ใบใช้ได้ครั้งเดียว จั่วได้เพิ่มก็เก็บสะสมไว้ได้',
      'ไม่มีร่มแล้ว: ลอยขึ้นฟ้าและตกรอบ'),
    h('h3', {}, 'ไพ่แต่ละแบบ'),
    h('dl', {}, Object.entries(CARDS).map(([id, [name, does]]) => h('div', {}, picture(id), h('dt', {}, name), h('dd', {}, does)))),
    h('h3', {}, 'เรื่องที่ควรรู้'),
    list('ul', 'หนูที่ต้องจั่ว 3 ใบ ลงไพ่ก่อนได้ตามปกติ ถ้าโดนพลุแตกแล้วรอดด้วยร่ม ไม่ต้องจั่วต่อ และโดนซ้ำก็ยังจั่วแค่ 3 ใบ',
      'ใช้ส่องไฟฉายได้ครั้งเดียวต่อตา ใบที่ลงต่อต้องเป็นไพ่แบบอื่น',
      'ไพ่ที่หล่นจากชนถาดหกจะหงายให้ทุกคนเห็น ถ้าชนหนูที่ไม่มีไพ่จะเสียไพ่เปล่า',
      'การ์ดร่มกันพลุโดนชนถาดหกและปาชีสไม่ได้ ใช้ได้เฉพาะตอนจั่วโดนพลุแตก',
      'แตะไพ่ใบไหนก็ได้เพื่อดูภาพใหญ่และความสามารถ',
      'ถ้าเริ่มตาโดยไม่มีไพ่อื่นนอกจากร่ม จะได้ไพ่สุ่ม 1 ใบจากกองทิ้ง',
      'มีเวลาลงไพ่ 30 วินาที และจั่วอีก 30 วินาที ส่องไฟฉายไม่เพิ่มเวลา ถ้าหมดเวลาระบบจะทำให้เอง',
      'ถ้าหลุด ที่นั่งยังอยู่ กลับเข้ามาเล่นต่อได้'),
    h('p', { class: 'credit' }, 'เสียงพากย์ไพ่สร้างด้วย ElevenLabs'),
    button('guide-close', 'เข้าใจแล้ว', () => guide.close(), { class: 'btn main' })));
}

// Look closely at any card: in the hand, in the torch light or on the discard pile
const viewer = document.createElement('dialog');
viewer.className = 'viewer';
document.body.append(viewer);
viewer.addEventListener('click', () => viewer.close());
function showCard(id) {
  viewer.setAttribute('aria-label', cardName(id));
  viewer.replaceChildren(h('div', {}, picture(id), h('h2', {}, cardName(id)), h('p', {}, CARDS[id][1]),
    button('viewer-close', 'ปิด', () => viewer.close(), { class: 'btn main' })));
  if (!viewer.open) viewer.showModal();
}

const settings = document.createElement('dialog');
settings.className = 'settings';
settings.setAttribute('aria-label', 'ตั้งค่าเสียง');
document.body.append(settings);
settings.addEventListener('click', (e) => { if (e.target === settings) settings.close(); });
function openSettings() {
  const slider = (kind, label, sample) => {
    const shown = h('output', {}, `${Math.round(getVolume(kind) * 100)}%`);
    const input = h('input', { type: 'range', id: `v-${kind}`, min: 0, max: 100, step: 5, value: Math.round(getVolume(kind) * 100) });
    input.addEventListener('input', () => { setVolume(kind, input.value / 100); shown.textContent = `${input.value}%`; });
    input.addEventListener('change', () => sample?.());
    return h('label', {}, h('span', {}, label, shown), input);
  };
  settings.replaceChildren(h('div', {}, h('h2', {}, 'ตั้งค่าเสียง'),
    slider('music', 'เพลง'), slider('fx', 'เอฟเฟกต์', () => play('turn')), slider('voice', 'เสียงพากย์', () => callout('', 'swap')),
    button('mute', isMuted() ? 'เปิดเสียงทั้งหมด' : 'ปิดเสียงทั้งหมด', () => { toggleMute(); openSettings(); }),
    button('settings-close', 'เสร็จแล้ว', () => settings.close(), { class: 'btn main' })));
  if (!settings.open) settings.showModal();
}
const settingsButton = () => button('settings', 'ตั้งค่าเสียง', openSettings);

// The big moment: rays, sparks and the พลุแตก card fill the screen for everyone.
function grandBoom(name, saved) {
  const sparks = Array.from({ length: 30 }, (_, i) => h('i', {
    style: `--a:${i * 12}deg;--d:${34 + (i * 37) % 30}vmax;--t:${((i * 53) % 40) / 100}s;--c:${['#ffd24a', '#f27ba5', '#fffdf8', '#5cc7b0'][i % 4]}`,
  }));
  const show = h('div', { class: 'grand', 'aria-hidden': 'true' }, h('div', { class: 'rays' }), sparks,
    h('div', { class: 'big' }, picture('boom')), h('strong', {}, 'พลุแตก!'), h('p', {}, saved ? `${name} ยังมีร่ม!` : `${name} ลอยแน่!`));
  document.body.append(show);
  setTimeout(() => show.remove(), 2200);
}

function home() {
  let saved = '';
  try { saved = localStorage.getItem('nuu-phlu-taek-name') ?? ''; } catch { /* no storage */ }
  const name = h('input', { id: 'name', maxlength: 16, autocomplete: 'nickname', value: saved });
  const room = h('input', {
    id: 'room', maxlength: 5, autocomplete: 'off', autocapitalize: 'characters',
    value: new URLSearchParams(location.search).get('room')?.slice(0, 5) ?? '',
  });
  const go = (message) => {
    if (!name.value.trim()) { say('กรุณาใส่ชื่อ'); name.focus(); return; }
    try { localStorage.setItem('nuu-phlu-taek-name', name.value.trim()); } catch { /* no storage */ }
    send({ ...message, name: name.value });
  };
  const last = !seat && read(localStorage);
  return h('section', { class: 'sheet' },
    h('header', {}, h('h1', {}, 'หนูพลุแตก'),
      h('p', {}, 'เปิดร้านพลุในงานวัดกับเพื่อน แล้วอย่าเป็นหนูที่ถูกยิงขึ้นฟ้า สำหรับ 2–6 คน')),
    h('form', {
      class: 'panel',
      onsubmit: (e) => { e.preventDefault(); go({ type: 'join', room: room.value }); },
    },
    last && button('back', `กลับเข้าห้อง ${last.room}`, () => {
      remember(last);
      send({ type: 'rejoin', ...last });
    }),
    h('label', {}, 'ชื่อของคุณ', name),
    button('create', 'สร้างห้องใหม่', () => go({ type: 'create' }), { class: 'btn main' }),
    h('div', { class: 'join' }, h('label', {}, 'รหัสห้อง', room),
      h('button', { class: 'btn', 'data-key': 'join' }, 'เข้าห้อง')),
    h('div', { class: 'row' }, guideButton(), settingsButton())));
}

function lobby() {
  const host = state.players.find((p) => p.host);
  const ready = state.players.filter((p) => p.connected).length >= 2;
  const link = `${location.origin}/?room=${state.room}`;
  return h('section', { class: 'sheet' },
    h('header', {}, h('h1', {}, 'รอเพื่อนหนู')),
    h('div', { class: 'panel' },
      h('div', {}, h('p', {}, 'รหัสห้อง'), h('p', { class: 'code' }, state.room)),
      button('copy', 'คัดลอกลิงก์ชวนเพื่อน', async () => {
        try { await navigator.clipboard.writeText(link); say('คัดลอกลิงก์แล้ว'); } catch { say(link); }
      }),
      h('ul', { class: 'people' }, state.players.map((p) => h('li', {},
        p.name, p.id === state.you && ' (คุณ)', p.host && ' หัวหน้าห้อง', !p.connected && ' หลุดการเชื่อมต่อ'))),
      host.id === state.you
        ? button('start', ready ? 'เริ่มเกม' : 'รอผู้เล่นอีกอย่างน้อย 1 คน', () => send({ type: 'start' }),
          { class: 'btn main', disabled: !ready })
        : h('p', {}, `รอ ${host.name} เริ่มเกม`),
      h('div', { class: 'row' }, guideButton(), settingsButton()),
      button('leave', 'ออกจากห้อง', () => send({ type: 'leave' }))));
}

const nameOf = (id) => (id === state.you ? 'คุณ' : names.get(id) ?? 'ผู้เล่นที่ออกไปแล้ว');

function playSelected(target) {
  send({ type: 'play', card: selected, target });
  selected = null;
}

// Every choice in the 3D game opens in one of these small windows.
function popup(title, look, ...content) {
  const late = look.includes('late') // let the final launch play before the result covers it
    && `animation-delay:${Math.max(0, (revealAt - performance.now()) / 1000)}s`;
  return h('section', { class: `pop ${look}`, role: 'dialog', 'aria-label': title, style: late }, h('h2', {}, title), ...content);
}

function table() {
  const { game, you } = state;
  const mine = game.turn === you;
  const choosing = mine && game.phase === 'play' && NEEDS_TARGET.includes(selected);
  const umbrellas = game.players.find((p) => p.id === you)?.shield ?? 0;
  const usable = (c) => mine && game.phase === 'play' && c !== 'shield' && !(c === 'peek' && !game.canPeek);
  const over = game.phase === 'over';
  const alive = game.players.find((p) => p.id === you)?.alive;

  const seats = game.players.map((p) => {
    const info = state.players.find((x) => x.id === p.id);
    const pick = choosing && p.alive && p.id !== you;
    return h(pick ? 'button' : 'div', {
      type: pick && 'button', 'data-key': `t-${p.id}`,
      class: `seat${p.alive ? '' : ' out'}${p.id === game.turn ? ' now' : ''}`,
      onclick: pick ? () => playSelected(p.id) : undefined,
    },
    h('span', { class: 'name' }, nameOf(p.id)),
    h('small', {}, !p.alive ? 'ลอยไปแล้ว' : `${p.handCount + p.shield} ใบ${p.shield ? ` ร่ม ${p.shield}` : ''}${p.owes ? ` ต้องจั่ว ${p.owes}` : ''}${info && !info.connected ? ' (หลุด)' : ''}`));
  });
  const way = game.direction === 1 ? 'เดินตาตามเข็มนาฬิกา' : 'เดินตาทวนเข็มนาฬิกา';
  const deckText = [h('span', { class: 'name' }, `กองจั่ว ${game.deckCount}`), h('small', {}, `พลุแตก ${game.boomLeft}`)];
  const discardText = [h('span', { class: 'name' }, `กองทิ้ง ${game.discardCount}`),
    h('small', {}, game.discardTop ? cardName(game.discardTop) : 'ว่าง')];

  let title, hint = '';
  if (over) {
    title = game.winners.includes(you) ? 'คุณชนะ' : `${game.winners.map(nameOf).join(' และ ')} ชนะ`;
    hint = 'หนูตัวสุดท้ายที่ยังนั่งอยู่บนเก้าอี้';
  } else if (!mine) {
    title = `ตาของ ${nameOf(game.turn)}`;
    hint = alive ? { play: 'กำลังเลือกไพ่', draw: game.dizzy ? 'เวียนหัว ลงไพ่ไม่ได้' : 'กำลังจะจั่ว', boom: 'จั่วโดนพลุแตก กำลังกางร่ม' }[game.phase] : 'คุณลอยขึ้นฟ้าไปแล้ว ดูต่อได้';
  } else if (game.phase === 'boom') {
    title = 'โดนพลุแตก!';
    hint = 'ใช้ร่มกันพลุเพื่อรอด พลุจะกลับเข้ากองแล้วสับใหม่ทั้งกอง';
  } else if (choosing) {
    title = 'เลือกหนูที่จะแกล้ง';
    hint = 'แตะชื่อหนูที่จะโดน';
  } else if (game.phase === 'play') {
    title = 'ตาของคุณ';
    hint = `${game.peeked ? 'ลงไพ่อื่นได้อีก 1 ใบ' : 'ลงไพ่ 1 ใบ'} หรือข้ามไปจั่ว${game.drawsLeft > 1 ? ` (ตานี้ต้องจั่ว ${game.drawsLeft} ใบ)` : ''}`;
  } else {
    title = game.dizzy ? 'คุณเวียนหัว!' : game.drawsLeft > 1 ? `ต้องจั่วอีก ${game.drawsLeft} ใบ` : 'จั่วไพ่';
    hint = game.dizzy ? `ตานี้ลงไพ่ไม่ได้ ต้องจั่วจากบนสุด${game.drawsLeft > 1 ? ` อีก ${game.drawsLeft} ใบ` : ''}` : game.fromBottom ? 'ตานี้จั่วจากล่างสุด' : 'จั่วจากบนสุด';
  }

  const isHost = state.players.find((p) => p.host)?.id === you;
  const enough = state.players.filter((p) => p.connected).length >= 2;
  const actions = over ? [
    isHost ? button('again', 'เล่นอีกครั้ง', () => send({ type: 'start' }), { class: 'btn main', disabled: !enough })
      : h('p', {}, 'รอหัวหน้าห้องเริ่มเกมใหม่'),
    button('leave', 'ออกจากห้อง', () => send({ type: 'leave' })),
  ] : mine && game.phase === 'play' ? [
    selected && !NEEDS_TARGET.includes(selected)
      && button('play', `ลง${cardName(selected)}`, () => playSelected(), { class: 'btn main' }),
    button('pass', 'ข้ามไปจั่ว', () => send({ type: 'pass' })),
  ] : mine && game.phase === 'boom' ? [
    button('shield', 'ใช้ร่มกันพลุ', () => send({ type: 'shield' }), { class: 'btn main' }),
  ] : mine ? [button('draw', game.drawsLeft > 1 ? `จั่วไพ่ (เหลือ ${game.drawsLeft})` : 'จั่วไพ่', () => send({ type: 'draw' }), { class: 'btn main' })] : [];

  const hand = alive && !over && h('div', { class: 'hand' }, [...game.hand, ...Array(umbrellas).fill('shield')].map((c, i) => h('button', {
    type: 'button', class: `card c-${c}${usable(c) ? '' : ' off'}`, 'data-key': `c-${i}`,
    'aria-pressed': String(selected === c && game.hand.indexOf(c) === i),
    onclick: () => {
      if (!usable(c)) { showCard(c); return; }
      selected = selected === c ? null : c;
      render();
    },
  }, picture(c), h('span', { class: 'name' }, cardName(c)), h('span', { class: 'does' }, CARDS[c][1]))));
  const clock = !over && h('div', { class: 'clock' }, h('i'));
  const seen = game.peeked && h('section', { class: 'seen' }, h('p', {}, 'ไพ่บนสุดตอนที่คุณมอง (เห็นคนเดียว)'),
    h('ol', {}, game.peeked.map((c) => h('li', {}, cardName(c)))));
  const log = h('ul', { class: 'log' }, [...game.log].reverse().map((e) => h('li', {}, describe(e))));
  const buttons = actions.length > 0 && h('div', { class: 'actions row' }, actions);
  const tools = h('div', { class: 'tools' }, guideButton(),
    settingsButton(),
    document.fullscreenEnabled && button('full', document.fullscreenElement ? 'ย่อจอ' : 'เต็มจอ', () => {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen().catch(() => {});
    }));

  if (scene) {
    scene.update(state, {
      seats: Object.fromEntries(game.players.map((p, i) => [p.id, seats[i]])),
      deck: h('div', { class: 'seat corner deck' }, deckText),
      discard: h(game.discardTop ? 'button' : 'div', {
        type: game.discardTop && 'button', class: 'seat corner discard', onclick: () => game.discardTop && showCard(game.discardTop),
      }, discardText),
    });
    return h('div', { class: 'arena' }, scene.el,
      !over && h('div', { class: 'turn' }, h('span', {}, title), clock),
      button('menu', 'เมนู', () => { menuOpen = !menuOpen; render(); }, { class: 'btn menu', 'aria-expanded': String(menuOpen) }),
      menuOpen && popup('เมนู', 'side', h('p', { class: 'way' }, way), log, tools,
        button('close', 'ปิด', () => { menuOpen = false; render(); }, { class: 'btn main' })),
      over && !menuOpen && popup(title, 'middle late', h('p', {}, hint), buttons),
      mine && game.phase === 'boom' && popup(title, 'middle danger late', h('p', {}, hint), buttons),
      h('div', { class: 'dock' },
        mine && game.phase === 'play' && selected && popup(cardName(selected), 'pick', picture(selected), h('p', {}, CARDS[selected][1]),
          h('div', { class: 'actions row' },
            NEEDS_TARGET.includes(selected)
              ? game.players.filter((p) => p.alive && p.id !== you).map((p) => button(`r-${p.id}`, nameOf(p.id), () => playSelected(p.id), { class: 'btn main' }))
              : button('play', 'ใช้ไพ่ใบนี้', () => playSelected(), { class: 'btn main' }),
            button('cancel', 'ยกเลิก', () => { selected = null; render(); }))),
        mine && !selected && ['play', 'draw'].includes(game.phase) && popup(title, 'small late', h('p', {}, hint),
          game.peeked && h('div', { class: 'row chips' }, game.peeked.map((c, k) => button(`seen-${k}`, `${k ? 'ใบที่ 2' : 'บนสุด'}: ${cardName(c)}`, () => showCard(c)))), buttons),
        hand));
  }
  return h('div', {},
    h('div', { class: 'line' }, seats),
    h('section', { class: 'table' }, h('div', { class: 'pile' }, deckText),
      h('div', { class: 'status' }, h('h2', {}, title), h('p', {}, hint), clock, buttons),
      h('div', { class: 'pile' }, discardText)),
    h('p', { class: 'way' }, way), seen,
    hand && h('h2', {}, `ไพ่ในมือ ${game.hand.length + umbrellas} ใบ`), hand, log, tools);
}

// One sound per move, plus a voice that reads out who used which card on whom.
function announce(old, next) {
  const { game, you } = next;
  if (!game || !old?.game || game.logCount < old.game.logCount) return;
  // When each clip starts, in seconds after the card is played: on the throw, and on the pointing finger
  const CLIP_AT = { cheese: 0.9, gulp: 2.45 };
  const called = (id) => next.players.find((p) => p.id === id)?.name ?? '';
  const fresh = Math.min(game.logCount - old.game.logCount, game.log.length);
  const events = fresh ? game.log.slice(-fresh) : [];
  let delay = 0;
  for (const e of events) {
    if (e.type === 'play') {
      play('card', delay);
      play(e.card, delay + 0.15);
      callout(called(e.player), e.card, e.target && called(e.target), delay + (e.card === 'gulp' ? 1.15 : 0.1), delay + (CLIP_AT[e.card] ?? 0.7));
      if (scene && ['cheese', 'gulp'].includes(e.card)) revealAt = Math.max(revealAt, performance.now() + 4300);
    } else if (e.type === 'shield') {
      play('shield', delay);
      play('shuffle', delay + 1.05);
      callout(called(e.player), 'shield', null, delay + 0.1, delay + 0.7);
    } else if (e.type === 'out') {
      play('draw', delay);
      play('boom', delay + 0.5);
      setTimeout(grandBoom, (delay + 0.5) * 1000, called(e.player), false);
      play('out', delay + 2.4);
    } else if (e.type === 'find') play('find', delay + 0.4);
    else if (e.type === 'win') play('win', delay + 4);
    else {
      play('draw', delay);
      if (e.card === 'shield') play('find', delay + 0.4);
      if (e.type === 'boom') {
        play('boom', delay + 0.5);
        setTimeout(grandBoom, (delay + 0.5) * 1000, called(e.player), true);
      }
    }
    delay += 0.35;
  }
  if (!events.length && old.game.phase === 'play' && game.phase === 'draw') play('pass');
  if (game.turn === you && old.game.turn !== you) play('turn', delay + 0.4);
}

function describe(e) {
  if (e.type === 'win') return `${e.players.map(nameOf).join(' และ ')} ชนะ`;
  const who = nameOf(e.player);
  if (e.type === 'draw' && e.card) return `${who} จั่วได้${cardName(e.card)}`;
  if (e.type === 'draw') return `${who} จั่วไพ่อย่างปลอดภัย`;
  if (e.type === 'find') return `${who} ไม่มีไพ่ในมือ เก็บ${cardName(e.card)}จากกองทิ้ง`;
  if (e.type === 'boom') return `${who} จั่วโดนพลุแตก แต่ยังมีร่ม`;
  if (e.type === 'shield') return `${who} ใช้ร่มกันพลุ แล้วสับกองจั่วใหม่`;
  if (e.type === 'out') return `${who} จั่วโดนพลุแตก ลอยขึ้นฟ้าไปแล้ว`;
  if (e.card === 'cheese') return `${who} ปาชีสใส่ ${nameOf(e.target)} ทำไพ่หล่น ${e.dropped.length} ใบ`;
  if (e.card === 'gulp') return `${who} ใช้หนูจั่วการ์ด ตาหน้า ${nameOf(e.target)} ต้องจั่ว 3 ใบ`;
  if (e.card !== 'recall') return `${who} ลง${cardName(e.card)}`;
  return `${who} ใช้ชนถาดหกใส่ ${nameOf(e.target)} ${e.lost ? `ทิ้ง${cardName(e.lost)}` : 'แต่ไม่มีไพ่ในมือ'}`;
}

function tick() {
  const clock = app.querySelector('.clock');
  if (!clock) return;
  const left = Math.max(0, clockEnd - performance.now());
  clock.firstChild.style.width = `${Math.min(100, left / 300)}%`;
  clock.classList.toggle('low', left < 8000);
}
setInterval(tick, 250);
document.addEventListener('fullscreenchange', render);
setInterval(() => { if (state && socket?.readyState === WebSocket.OPEN) send({ type: 'ping' }); }, 240_000);

render();
connect();
load3D();
