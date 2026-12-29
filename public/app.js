// Draws whatever the server's newest `state` says. See API.md.
const CARDS = {
  peek: ['ช่องมองหมอก', 'แอบดู 2 ใบบนสุด แล้วลงไพ่อื่นได้อีก 1 ใบ',
    '<circle cx="24" cy="24" r="17"/><path d="M8 27q8-6 16 0t16 0M11 34q7-5 13 0t13 0"/><circle cx="24" cy="17" r="4"/>'],
  swap: ['สลับตราไปรษณีย์', 'สลับที่ไพ่ 2 ใบบนสุด โดยไม่เห็นหน้าไพ่',
    '<path d="M6 8h18v18H6zM24 22h18v18H24z"/><path d="M30 8q9 0 9 8m-4-3 4 4 4-4M18 40q-9 0-9-8m4 3-4-4-4 4"/>'],
  shortcut: ['ตราทางลัด', 'ตานี้จั่วจากล่างสุดแทนบนสุด',
    '<path d="M8 8h32M8 15h32M8 22h32"/><path d="M24 22v18m-7-7 7 7 7-7"/>'],
  reverse: ['กลับเส้นทาง', 'กลับทิศการเดินตา',
    '<path d="M40 16H12q-5 0-5 8t5 8h26"/><path d="m31 25 8 7-8 8"/><circle cx="40" cy="16" r="3"/>'],
  recall: ['เรียกคืนซอง', 'เลือกผู้เล่น 1 คน สุ่มทิ้งไพ่ในมือเขา 1 ใบ',
    '<path d="M5 14h30v22H5zM5 14l15 12 15-12"/><path d="M43 8v18m-5-5 5 5 5-5"/>'],
  dark: ['แสงดับ', 'ผู้จั่วตกรอบทันที',
    '<path d="M15 16h18l4 24H11zM18 16a6 6 0 0 1 12 0"/><path d="m19 24 10 10m0-10L19 34"/>'],
};
const cardName = (id) => CARDS[id][0];

const app = document.getElementById('app');
const toast = document.getElementById('toast');
let socket, state = null, seat = read(sessionStorage), selected = null, clockEnd = 0, retry = 0, toastTimer;

function read(store) {
  try { return JSON.parse(store.getItem('lostlight-seat')); } catch { return null; }
}
function remember(value) {
  seat = value;
  for (const store of [sessionStorage, localStorage]) {
    try {
      if (value) store.setItem('lostlight-seat', JSON.stringify(value));
      else store.removeItem('lostlight-seat');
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
function art(inner, viewBox = '0 0 48 48') { // only ever called with the fixed drawings in this file
  const box = document.createElement('template');
  box.innerHTML = `<svg viewBox="${viewBox}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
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
    state = message;
    clockEnd = performance.now() + (message.msLeft ?? 0);
    const game = message.game;
    if (!game || game.phase !== 'play' || game.turn !== message.you || old?.turn !== game.turn
      || !game.hand.includes(selected) || (selected === 'peek' && !game.canPeek)) selected = null;
    render();
  } else if (message.type === 'error') {
    say(message.message);
    if (['no_room', 'bad_token'].includes(message.code) && !state) { remember(null); render(); }
  } else if (['left', 'closed', 'replaced'].includes(message.type)) {
    if (message.type === 'replaced') {
      seat = null; // the other window owns the seat now, so leave the saved copy alone
      try { sessionStorage.removeItem('lostlight-seat'); } catch { /* nothing saved */ }
      say('ที่นั่งนี้ถูกเปิดในหน้าต่างอื่น');
    } else {
      remember(null);
      if (message.message) say(message.message);
    }
    state = null;
    render();
  }
}

function render() {
  const key = document.activeElement?.dataset?.key;
  app.replaceChildren(!state ? home() : !state.game ? lobby() : table());
  if (key) app.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus();
  tick();
}

function home() {
  let saved = '';
  try { saved = localStorage.getItem('lostlight-name') ?? ''; } catch { /* no storage */ }
  const name = h('input', { id: 'name', maxlength: 16, autocomplete: 'nickname', value: saved });
  const room = h('input', {
    id: 'room', maxlength: 5, autocomplete: 'off', autocapitalize: 'characters',
    value: new URLSearchParams(location.search).get('room')?.slice(0, 5) ?? '',
  });
  const go = (message) => {
    if (!name.value.trim()) { say('กรุณาใส่ชื่อ'); name.focus(); return; }
    try { localStorage.setItem('lostlight-name', name.value.trim()); } catch { /* no storage */ }
    send({ ...message, name: name.value });
  };
  const last = !seat && read(localStorage);
  return h('section', { class: 'sheet' },
    h('header', {}, h('h1', {}, 'หอจดหมายแสงหลง'),
      h('p', {}, 'ส่งจดหมายข้ามทะเลหมอก และอย่าให้ตะเกียงของคุณดับ สำหรับ 2–6 คน')),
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
      h('button', { class: 'btn', 'data-key': 'join' }, 'เข้าห้อง'))));
}

function lobby() {
  const host = state.players.find((p) => p.host);
  const ready = state.players.filter((p) => p.connected).length >= 2;
  const link = `${location.origin}/?room=${state.room}`;
  return h('section', { class: 'sheet' },
    h('header', {}, h('h1', {}, 'รอผู้ส่งจดหมาย')),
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
      button('leave', 'ออกจากห้อง', () => send({ type: 'leave' }))));
}

const nameOf = (id) => (id === state.you ? 'คุณ' : state.players.find((p) => p.id === id)?.name ?? 'ผู้เล่นที่ออกไปแล้ว');

function playSelected(target) {
  send({ type: 'play', card: selected, target });
  selected = null;
}

function table() {
  const { game, you } = state;
  const mine = game.turn === you;
  const choosing = mine && game.phase === 'play' && selected === 'recall';
  const over = game.phase === 'over';
  const alive = game.players.find((p) => p.id === you)?.alive;

  const lanterns = game.players.map((p) => {
    const info = state.players.find((x) => x.id === p.id);
    const pick = choosing && p.alive && p.id !== you;
    return h('li', { style: 'flex:1;min-width:0;display:flex' }, h(pick ? 'button' : 'div', {
      type: pick && 'button', 'data-key': `t-${p.id}`,
      class: `lantern${p.alive ? '' : ' out'}${p.id === game.turn ? ' now' : ''}`,
      onclick: pick ? () => playSelected(p.id) : undefined,
    },
    art('<circle class="glow" cx="24" cy="38" r="26" stroke="none"/><path d="M24 0v14M17 22a7 7 0 0 1 14 0"/><path class="glass" d="M14 22h20l4 30H10z"/><path class="flame" stroke="none" d="M24 28q7 9 0 17-7-8 0-17"/>', '0 0 48 56'),
    h('span', { class: 'name' }, nameOf(p.id)),
    h('small', {}, p.alive ? `${p.handCount} ใบ` : 'ตกรอบ'),
    info && !info.connected && h('small', {}, 'หลุด')));
  });

  let title, hint = '';
  if (over) {
    title = game.winners.includes(you) ? 'คุณชนะ' : `${game.winners.map(nameOf).join(' และ ')} ชนะ`;
    hint = 'ตะเกียงดวงสุดท้ายยังส่องอยู่';
  } else if (!mine) {
    title = `ตาของ ${nameOf(game.turn)}`;
    hint = alive ? (game.phase === 'play' ? 'กำลังเลือกไพ่' : 'กำลังจะจั่ว') : 'ตะเกียงของคุณดับแล้ว ดูต่อได้';
  } else if (choosing) {
    title = 'เลือกตะเกียงของผู้เล่น';
    hint = 'แตะผู้เล่นที่จะให้ทิ้งไพ่';
  } else if (game.phase === 'play') {
    title = 'ตาของคุณ';
    hint = game.peeked ? 'ลงไพ่อื่นได้อีก 1 ใบ หรือข้ามไปจั่ว' : 'ลงไพ่ 1 ใบ หรือข้ามไปจั่ว';
  } else {
    title = 'จั่วไพ่';
    hint = game.fromBottom ? 'ตานี้จั่วจากล่างสุด' : 'จั่วจากบนสุด';
  }

  const isHost = state.players.find((p) => p.host)?.id === you;
  const enough = state.players.filter((p) => p.connected).length >= 2;
  const actions = over ? [
    isHost ? button('again', 'เล่นอีกครั้ง', () => send({ type: 'start' }), { class: 'btn main', disabled: !enough })
      : h('p', {}, 'รอหัวหน้าห้องเริ่มเกมใหม่'),
    button('leave', 'ออกจากห้อง', () => send({ type: 'leave' })),
  ] : mine && game.phase === 'play' ? [
    selected && selected !== 'recall'
      && button('play', `ลง${cardName(selected)}`, () => playSelected(), { class: 'btn main' }),
    button('pass', 'ข้ามไปจั่ว', () => send({ type: 'pass' })),
  ] : mine ? [button('draw', 'จั่วไพ่', () => send({ type: 'draw' }), { class: 'btn main' })] : [];

  return h('div', {},
    h('ul', { class: 'line' }, lanterns),
    h('p', { class: 'way' }, game.direction === 1 ? 'เดินตาจากซ้ายไปขวา' : 'เดินตาจากขวาไปซ้าย'),
    h('section', { class: 'table' },
      h('div', { class: 'pile' }, h('div', { class: 'face back', style: 'color:#f2b632' }, art('<path d="M6 12h36v26H6zM6 12l18 15 18-15"/>')),
        `กองจั่ว ${game.deckCount}`, h('br'), `แสงดับ ${game.darkLeft}`),
      h('div', { class: 'status' }, h('h2', {}, title), h('p', {}, hint),
        !over && h('div', { class: 'clock' }, h('i'))),
      h('div', { class: 'pile' },
        h('div', { class: `face ${game.discardTop ? `c-${game.discardTop}` : 'empty'}`, style: game.discardTop && 'background:var(--tint)' },
          game.discardTop && art(CARDS[game.discardTop][2])),
        `กองทิ้ง ${game.discardCount}`, h('br'), game.discardTop ? cardName(game.discardTop) : 'ว่าง')),
    game.peeked && h('section', { class: 'seen' }, h('p', {}, 'ไพ่บนสุดตอนที่คุณมอง (เห็นคนเดียว)'),
      h('ol', {}, game.peeked.map((c) => h('li', {}, cardName(c))))),
    alive && !over && h('section', {}, h('h2', {}, `ไพ่ในมือ ${game.hand.length} ใบ`),
      h('div', { class: 'hand' }, game.hand.map((c, i) => h('button', {
        type: 'button', class: `card c-${c}`, 'data-key': `c-${i}`,
        'aria-pressed': String(selected === c && game.hand.indexOf(c) === i),
        disabled: !mine || game.phase !== 'play' || (c === 'peek' && !game.canPeek),
        onclick: () => { selected = selected === c ? null : c; render(); },
      }, art(CARDS[c][2]), h('span', { class: 'name' }, cardName(c)), h('span', {}, CARDS[c][1]))))),
    actions.length > 0 && h('div', { class: 'actions row' }, actions),
    h('ul', { class: 'log' }, [...game.log].reverse().map((e) => h('li', {}, describe(e)))));
}

function describe(e) {
  if (e.type === 'win') return `${e.players.map(nameOf).join(' และ ')} ชนะ`;
  const who = nameOf(e.player);
  if (e.type === 'draw') return `${who} จั่วไพ่อย่างปลอดภัย`;
  if (e.type === 'out') return `${who} จั่วแสงดับและตกรอบ`;
  if (e.card !== 'recall') return `${who} ลง${cardName(e.card)}`;
  return `${who} ลงเรียกคืนซองใส่ ${nameOf(e.target)} ${e.lost ? `ทิ้ง${cardName(e.lost)}` : 'แต่ไม่มีไพ่ในมือ'}`;
}

function tick() {
  const clock = app.querySelector('.clock');
  if (!clock) return;
  const left = Math.max(0, clockEnd - performance.now());
  clock.firstChild.style.width = `${Math.min(100, left / 300)}%`;
  clock.classList.toggle('low', left < 8000);
}
setInterval(tick, 250);

render();
connect();
