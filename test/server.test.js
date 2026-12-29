import test from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import { startServer } from '../server/index.js';
import * as rules from '../server/game.js';

async function connect(port) {
  const ws = new WebSocket(`ws://localhost:${port}/ws`);
  const inbox = [];
  let wake = () => {};
  ws.on('message', (d) => { inbox.push(JSON.parse(d)); wake(); });
  await new Promise((resolve, reject) => { ws.once('open', resolve); ws.once('error', reject); });
  return {
    ws,
    send: (m) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)),
    async next(match) {
      const end = Date.now() + 3000;
      for (;;) {
        const i = inbox.findIndex(match);
        if (i >= 0) return inbox.splice(0, i + 1).at(-1);
        assert.ok(Date.now() < end, 'timed out waiting for a message');
        await new Promise((r) => { wake = r; setTimeout(r, 50); });
      }
    },
  };
}
const type = (t) => (m) => m.type === t;

async function table(t, options) {
  const server = await startServer({ port: 0, ...options });
  t.after(() => server.stop());
  const a = await connect(server.port);
  a.send({ type: 'create', name: 'เอ' });
  a.seat = await a.next(type('joined'));
  const b = await connect(server.port);
  b.send({ type: 'join', room: a.seat.room.toLowerCase(), name: 'บี' });
  b.seat = await b.next(type('joined'));
  return { server, a, b };
}

test('create, join, start and take a turn', async (t) => {
  const { a, b } = await table(t);
  b.send({ type: 'start' });
  assert.equal((await b.next(type('error'))).code, 'not_host');
  a.send({ type: 'start' });
  const state = await a.next((m) => m.type === 'state' && m.game);
  await b.next((m) => m.type === 'state' && m.game);
  assert.equal(state.game.hand.length, 3);
  const [now, other] = state.game.turn === a.seat.you ? [a, b] : [b, a];
  other.send({ type: 'pass' });
  assert.equal((await other.next(type('error'))).code, 'not_your_turn');
  now.send({ type: 'pass' });
  assert.equal((await other.next(type('state'))).game.phase, 'draw');
});

test('bad messages get an error and do not crash the server', async (t) => {
  const { a } = await table(t);
  for (const bad of ['nope', 'null', '[]', '{"type":"__proto__"}']) {
    a.send(bad);
    assert.equal((await a.next(type('error'))).code, 'bad_message');
  }
  a.send({ type: 'draw' });
  assert.equal((await a.next(type('error'))).code, 'not_started');
});

test('a player can reconnect to the same seat and hand', async (t) => {
  const { server, a, b } = await table(t);
  a.send({ type: 'start' });
  const before = await b.next((m) => m.type === 'state' && m.game);
  b.ws.close();
  await a.next((m) => m.type === 'state' && m.players.some((p) => !p.connected));
  const again = await connect(server.port);
  again.send({ type: 'rejoin', room: b.seat.room, token: 'wrong' });
  assert.equal((await again.next(type('error'))).code, 'bad_token');
  again.send({ type: 'rejoin', room: b.seat.room, token: b.seat.token });
  const after = await again.next(type('state'));
  assert.equal(after.you, b.seat.you);
  assert.deepEqual(after.game.hand, before.game.hand);
});

test('timeouts play the whole game to a winner', async (t) => {
  const { a } = await table(t, { turnMs: 5, scenes: {} });
  a.send({ type: 'start' });
  const end = await a.next((m) => m.type === 'state' && m.game?.phase === 'over');
  assert.equal(end.game.winners.length, 1);
});

test('the room closes after everyone is gone, but not if one returns', async (t) => {
  const { server, a, b } = await table(t, { abandonMs: 150 });
  a.send({ type: 'start' });
  await b.next((m) => m.type === 'state' && m.game);
  a.ws.close();
  b.ws.close();
  await new Promise((r) => setTimeout(r, 60));
  const back = await connect(server.port);
  back.send({ type: 'rejoin', room: a.seat.room, token: a.seat.token });
  await back.next(type('joined'));
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(server.lobby.rooms.size, 1);
  back.ws.close();
  await new Promise((r) => setTimeout(r, 250));
  assert.equal(server.lobby.rooms.size, 0);
});

test('pages are compressed only for clients that accept it', async (t) => {
  const server = await startServer({ port: 0 });
  t.after(() => server.stop());
  for (const [accept, expected] of [['gzip', 'gzip'], ['identity', null], ['gzip;q=0', null]]) {
    const res = await fetch(`http://localhost:${server.port}/`, { headers: { 'accept-encoding': accept } });
    assert.equal(res.headers.get('content-encoding'), expected);
    assert.match(await res.text(), /<!doctype html>/);
  }
});

test('a dizzy player gets a full new clock', async (t) => {
  const { server, a } = await table(t, { turnMs: 1000 });
  a.send({ type: 'start' });
  const { game } = await a.next((m) => m.type === 'state' && m.game);
  const room = server.lobby.rooms.get(a.seat.room);
  const [now] = room.players.filter((p) => p.id === game.turn);
  room.game.players.find((p) => p.id === now.id).hand = ['reverse'];
  room.game.deck.unshift('swap');
  server.lobby.act(room, now, (g, id) => rules.play(g, id, 'reverse'));
  await new Promise((r) => setTimeout(r, 500));
  server.lobby.act(room, now, rules.draw);
  const next = await a.next((m) => m.type === 'state' && m.game?.dizzy);
  assert.equal(next.game.phase, 'draw');
  assert.ok(next.msLeft > 900);
});

test('nobody can move while a scene plays, and the clock starts after it', async (t) => {
  const { server, a } = await table(t, { turnMs: 1000, scenes: { cheese: 200 } });
  a.send({ type: 'start' });
  const { game } = await a.next((m) => m.type === 'state' && m.game);
  const room = server.lobby.rooms.get(a.seat.room);
  const now = room.players.find((p) => p.id === game.turn);
  const other = room.players.find((p) => p.id !== game.turn);
  room.game.players.find((p) => p.id === now.id).hand = ['cheese'];
  room.game.deck.unshift('swap');
  server.lobby.act(room, now, (g, id) => rules.play(g, id, 'cheese', other.id));
  const seen = await a.next((m) => m.type === 'state' && m.lockMs > 0);
  assert.ok(seen.lockMs <= 200 && seen.msLeft > 1100);
  assert.throws(() => server.lobby.act(room, now, rules.draw), (e) => e.code === 'busy');
  await new Promise((r) => setTimeout(r, 230));
  server.lobby.act(room, now, rules.draw);
  assert.equal((await a.next(type('state'))).lockMs, 0);
});

test('seats are shuffled every game, but the host stays the same', async (t) => {
  const { server, a, b } = await table(t);
  const c = await connect(server.port);
  c.send({ type: 'join', room: a.seat.room, name: 'ซี' });
  await c.next(type('joined'));
  const room = server.lobby.rooms.get(a.seat.room);
  const host = room.players[0];
  const orders = new Set();
  for (let i = 0; i < 60; i++) {
    server.lobby.start(room, host);
    const seats = room.game.players.map((p) => p.id);
    assert.deepEqual([...seats].sort(), ['p1', 'p2', 'p3']);
    orders.add(seats.join());
    room.game.phase = 'over';
  }
  assert.ok(orders.size > 3);
  assert.equal(room.players[0], host);
  b.send({ type: 'start' });
  assert.equal((await b.next(type('error'))).code, 'not_host');
});
