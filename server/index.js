import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { gunzipSync, gzipSync } from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { WebSocketServer } from 'ws';
import { createRooms } from './rooms.js';
import * as rules from './game.js';

// Only these files are served, so a request can never reach anything else.
const FILES = {
  '/': ['index.html', 'text/html; charset=utf-8'],
  '/app.js': ['app.js', 'text/javascript; charset=utf-8'],
  '/cards.js': ['cards.js', 'text/javascript; charset=utf-8'],
  '/scene.js': ['scene.js', 'text/javascript; charset=utf-8'],
  '/sound.js': ['sound.js', 'text/javascript; charset=utf-8'],
  '/style.css': ['style.css', 'text/css; charset=utf-8'],
  '/vendor/three.module.js': ['../node_modules/three/build/three.module.js', 'text/javascript; charset=utf-8'],
  '/vendor/three.core.js': ['../node_modules/three/build/three.core.js', 'text/javascript; charset=utf-8'],
};
for (const id of ['peek', 'swap', 'shortcut', 'reverse', 'recall', 'cheese', 'gulp', 'shield']) {
  FILES[`/voice/${id}.mp3`] = [`voice/${id}.mp3`, 'audio/mpeg'];
}
const packed = new Map(); // the 3D library is large and never changes while running

async function load(path, [file]) {
  if (packed.has(path)) return packed.get(path);
  const body = gzipSync(await readFile(new URL(`../public/${file}`, import.meta.url)));
  if (path.startsWith('/vendor/')) packed.set(path, body);
  return body;
}

export function startServer({ port = 3000, ...options } = {}) {
  const lobby = createRooms(options);

  const http = createServer(async (req, res) => {
    const path = req.url.split('?')[0];
    const file = Object.hasOwn(FILES, path) && FILES[path];
    try {
      if (!file) throw new Error('not found');
      const zipped = await load(path, file);
      const gzip = /\bgzip\b(?!\s*;\s*q=0(\.0*)?\s*(,|$))/i.test(req.headers['accept-encoding'] ?? '');
      res.writeHead(200, {
        'content-type': file[1],
        ...(gzip && { 'content-encoding': 'gzip' }),
        vary: 'accept-encoding',
        'cache-control': path.startsWith('/vendor/') ? 'public, max-age=86400' : 'no-cache',
      }).end(gzip ? zipped : gunzipSync(zipped));
    } catch {
      res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('ไม่พบหน้านี้');
    }
  });

  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 2048 });

  wss.on('connection', (socket) => {
    let seat = null; // { room, player }
    const send = (message) => {
      if (message.type === 'closed' || message.type === 'replaced') seat = null;
      if (socket.readyState === socket.OPEN) socket.send(JSON.stringify(message));
    };
    const enter = (next) => {
      seat = next;
      send({ type: 'joined', room: seat.room.code, you: seat.player.id, token: seat.player.token });
      lobby.broadcast(seat.room);
    };

    socket.isAlive = true;
    socket.on('pong', () => { socket.isAlive = true; });
    socket.on('error', () => {});
    socket.on('close', () => { if (seat) lobby.disconnect(seat.room, seat.player, send); });
    socket.on('message', (data) => {
      try {
        let msg;
        try { msg = JSON.parse(data); } catch { msg = null; }
        if (!msg || typeof msg !== 'object') throw new rules.RuleError('bad_message', 'ข้อความไม่ถูกต้อง');

        if (msg.type === 'ping') return;
        if (['create', 'join', 'rejoin'].includes(msg.type)) {
          if (seat) throw new rules.RuleError('in_room', 'คุณอยู่ในห้องแล้ว');
          if (msg.type === 'create') enter(lobby.create(msg.name, send));
          if (msg.type === 'join') enter(lobby.join(msg.room, msg.name, send));
          if (msg.type === 'rejoin') enter(lobby.rejoin(msg.room, msg.token, send));
          return;
        }
        if (!seat) throw new rules.RuleError('no_seat', 'ยังไม่ได้เข้าห้อง');
        const { room, player } = seat;
        switch (msg.type) {
          case 'start': lobby.start(room, player); break;
          case 'play': lobby.act(room, player, (g, id) => rules.play(g, id, msg.card, msg.target)); break;
          case 'pass': lobby.act(room, player, rules.pass); break;
          case 'draw': lobby.act(room, player, rules.draw); break;
          case 'shield': lobby.act(room, player, rules.shield); break;
          case 'leave':
            lobby.leave(room, player);
            seat = null;
            send({ type: 'left' });
            break;
          default: throw new rules.RuleError('bad_message', 'ไม่รู้จักคำสั่งนี้');
        }
      } catch (error) {
        if (!(error instanceof rules.RuleError)) console.error(error);
        const known = error instanceof rules.RuleError;
        send({
          type: 'error',
          code: known ? error.code : 'server_error',
          message: known ? error.message : 'เซิร์ฟเวอร์มีปัญหา',
        });
      }
    });
  });

  // Notice phones that vanish without closing the connection.
  const heartbeat = setInterval(() => {
    for (const socket of wss.clients) {
      if (!socket.isAlive) { socket.terminate(); continue; }
      socket.isAlive = false;
      socket.ping();
    }
  }, 15_000);

  function stop() {
    clearInterval(heartbeat);
    for (const room of [...lobby.rooms.values()]) lobby.close(room);
    for (const socket of wss.clients) socket.terminate();
    wss.close();
    return new Promise((resolve) => http.close(resolve));
  }

  return new Promise((resolve, reject) => {
    http.once('error', reject);
    http.listen(port, () => resolve({ port: http.address().port, lobby, stop }));
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { port } = await startServer({ port: Number(process.env.PORT) || 3000 });
  console.log(`Nuu Phlu Taek: http://localhost:${port}`);
}
