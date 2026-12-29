// Rooms, seats, reconnects and timers. Knows nothing about sockets except send().
import { randomInt, randomUUID } from 'node:crypto';
import * as rules from './game.js';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I, O, 0, 1
const fail = (code, message) => { throw new rules.RuleError(code, message); };

// How long each scene runs on screen, voice included. Nobody can move until it ends.
export const SCENES = { boom: 2600, shield: 2600, out: 5600, cheese: 5600, gulp: 4500 };

export function createRooms({ turnMs = 30_000, scenes = SCENES, abandonMs = 300_000, maxRooms = 500 } = {}) {
  const rooms = new Map();

  function cleanName(name) {
    const text = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim() : '';
    if (!text) fail('bad_name', 'กรุณาใส่ชื่อ');
    return [...text].slice(0, 16).join('');
  }

  function addPlayer(room, name, send) {
    const player = { id: `p${++room.nextId}`, token: randomUUID(), name, send };
    room.players.push(player);
    return player;
  }

  const hostOf = (room) => room.players.find((p) => p.send) ?? room.players[0];

  function create(name, send) {
    const safeName = cleanName(name);
    if (rooms.size >= maxRooms) fail('server_full', 'เซิร์ฟเวอร์เต็ม ลองใหม่ภายหลัง');
    let code;
    do code = Array.from({ length: 5 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
    while (rooms.has(code));
    const room = { code, players: [], nextId: 0, game: null, turnTimer: null, abandonTimer: null, deadline: 0, busyUntil: 0 };
    rooms.set(code, room);
    return { room, player: addPlayer(room, safeName, send) };
  }

  function find(code) {
    const room = typeof code === 'string' && rooms.get(code.trim().toUpperCase());
    return room || fail('no_room', 'ไม่พบห้องนี้');
  }

  function join(code, name, send) {
    const room = find(code);
    const safeName = cleanName(name);
    if (room.game) fail('started', 'ห้องนี้เริ่มเกมไปแล้ว');
    if (room.players.length >= rules.MAX_PLAYERS) fail('room_full', 'ห้องเต็มแล้ว');
    const player = addPlayer(room, safeName, send);
    watchAbandoned(room);
    return { room, player };
  }

  function rejoin(code, token, send) {
    const room = find(code);
    const player = room.players.find((p) => p.token === token)
      ?? fail('bad_token', 'กลับเข้าห้องไม่ได้');
    const old = player.send;
    player.send = send;
    if (old && old !== send) old({ type: 'replaced' });
    watchAbandoned(room);
    return { room, player };
  }

  function disconnect(room, player, send) {
    if (player.send !== send) return; // a newer connection already took this seat
    player.send = null;
    watchAbandoned(room);
    broadcast(room);
  }

  function leave(room, player) {
    if (room.game && room.game.phase !== 'over') fail('in_game', 'ออกระหว่างเกมไม่ได้');
    room.players = room.players.filter((p) => p !== player);
    if (!room.players.length) close(room);
    else {
      watchAbandoned(room);
      broadcast(room);
    }
  }

  // Close when everyone who matters has been offline for abandonMs without a break.
  function watchAbandoned(room) {
    const playing = room.game && room.game.phase !== 'over';
    const relevant = playing
      ? room.players.filter((p) => room.game.players.some((g) => g.id === p.id && g.alive))
      : room.players;
    if (relevant.some((p) => p.send)) {
      clearTimeout(room.abandonTimer);
      room.abandonTimer = null;
    } else {
      room.abandonTimer ??= setTimeout(() => close(room), abandonMs);
    }
  }

  function close(room) {
    clearTimeout(room.turnTimer);
    clearTimeout(room.abandonTimer);
    rooms.delete(room.code);
    for (const p of room.players) p.send?.({ type: 'closed', message: 'ห้องถูกปิดแล้ว' });
  }

  function start(room, player) {
    if (hostOf(room) !== player) fail('not_host', 'เฉพาะหัวหน้าห้องที่เริ่มเกมได้');
    if (room.game && room.game.phase !== 'over') fail('started', 'เกมเริ่มไปแล้ว');
    const online = room.players.filter((p) => p.send);
    const game = rules.createGame(rules.shuffle(online.map((p) => p.id))); // new seats every game; room order still decides the host
    room.players = online;
    room.game = game;
    room.busyUntil = 0;
    restartTimer(room);
    broadcast(room);
  }

  function act(room, player, action) {
    const game = room.game ?? fail('not_started', 'เกมยังไม่เริ่ม');
    if (Date.now() < room.busyUntil) fail('busy', 'รอให้ฉากจบก่อน');
    move(room, () => action(game, player.id));
  }

  // A dizzy player goes straight to 'draw', so the phase alone cannot mark a new step.
  const stepOf = (game) => `${game.turn}:${game.phase}:${game.drawsLeft}`;

  function move(room, change) {
    const { game } = room;
    const oldStep = stepOf(game);
    const seen = game.log.length;
    change();
    const length = Math.max(0, ...game.log.slice(seen).map((e) => scenes[e.type === 'play' ? e.card : e.type] ?? 0));
    if (length) room.busyUntil = Date.now() + length;
    // The clock covers a whole phase, so using ส่องไฟฉาย does not add time.
    if (stepOf(game) !== oldStep) restartTimer(room);
    watchAbandoned(room);
    broadcast(room);
  }

  function restartTimer(room) {
    clearTimeout(room.turnTimer);
    if (room.game.phase === 'over') return;
    // The clock starts when the scene ends.
    room.deadline = Math.max(Date.now(), room.busyUntil) + turnMs;
    room.turnTimer = setTimeout(() => {
      move(room, () => rules.timeout(room.game));
    }, room.deadline - Date.now());
  }

  function broadcast(room) {
    const host = hostOf(room);
    const players = room.players.map((p) => ({
      id: p.id, name: p.name, connected: Boolean(p.send), host: p === host,
    }));
    for (const p of room.players) {
      p.send?.({
        type: 'state',
        room: room.code,
        you: p.id,
        players,
        msLeft: room.game && room.game.phase !== 'over' ? Math.max(0, room.deadline - Date.now()) : null,
        lockMs: Math.max(0, room.busyUntil - Date.now()),
        game: room.game && rules.viewFor(room.game, p.id),
      });
    }
  }

  return { rooms, create, join, rejoin, disconnect, leave, start, act, broadcast, close };
}
