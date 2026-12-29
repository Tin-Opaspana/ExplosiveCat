// The 3D temple-fair table. It only shows what the server already decided.
// Every model here is built from simple shapes; there are no outside assets.
import * as THREE from 'three';

const SEAT_RADIUS = 3.35;
const TABLE_TOP = 1;
const FURS = ['#a9b4c2', '#c58f62', '#ece3d6', '#6f6a86', '#d9b04f', '#8b5e54'];
const HATS = ['#f27ba5', '#ffd24a', '#5cc7b0', '#f0683c', '#8fb7ff', '#c6e36b'];
const TINTS = { peek: '#ffe08a', swap: '#a9e0d2', shortcut: '#c9d2f5', reverse: '#f9bfd3', recall: '#ffc7a1', boom: '#e5472f' };
const DECK_SPOT = new THREE.Vector3(-0.75, TABLE_TOP, 0);
const DISCARD_SPOT = new THREE.Vector3(0.75, TABLE_TOP, 0);
const FLAT = -Math.PI / 2;

const mat = (color, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...more });
function mesh(geometry, material, [x, y, z] = [0, 0, 0], scale) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  if (scale) m.scale.set(...scale);
  return m;
}

function canvasTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  paint(canvas.getContext('2d'), texture);
  return texture;
}

function cardFace(id, drawing) {
  return canvasTexture(256, 360, (c, texture) => {
    c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 256, 360);
    c.fillStyle = TINTS[id]; c.fillRect(16, 16, 224, 328);
    const image = new Image();
    image.onload = () => { c.drawImage(image, 38, 90, 180, 180); texture.needsUpdate = true; };
    const color = id === 'boom' ? '#fff3c4' : '#143c46';
    image.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 48 48" fill="none" stroke="${color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${drawing}</svg>`)}`;
  });
}

// Card backs look like the paper label on a box of fireworks.
const cardBack = () => canvasTexture(256, 360, (c) => {
  c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 256, 360);
  c.fillStyle = '#e24b7b'; c.fillRect(16, 16, 224, 328);
  c.translate(128, 180);
  for (let i = 0; i < 16; i++) {
    c.rotate(Math.PI / 8);
    c.fillStyle = i % 2 ? '#ffd24a' : '#fffaf0';
    c.beginPath(); c.moveTo(-9, -34); c.lineTo(0, i % 2 ? -92 : -66); c.lineTo(9, -34); c.fill();
  }
  c.fillStyle = '#143c46'; c.beginPath(); c.arc(0, 0, 26, 0, 7); c.fill();
});

const clothTexture = () => canvasTexture(512, 512, (c) => {
  c.translate(256, 256);
  for (let i = 0; i < 24; i++) {
    c.fillStyle = i % 2 ? '#fff3dc' : '#2f9c8f';
    c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 256, (i * Math.PI) / 12, ((i + 1) * Math.PI) / 12); c.fill();
  }
  c.fillStyle = '#1d6b66'; c.beginPath(); c.arc(0, 0, 176, 0, 7); c.fill();
});

function makeHat(kind, color) {
  const hat = new THREE.Group();
  const cloth = mat(color);
  if (kind % 3 === 0) { // party cone
    hat.add(mesh(new THREE.ConeGeometry(0.2, 0.46, 20), cloth, [0, 0.23, 0]));
    hat.add(mesh(new THREE.SphereGeometry(0.07, 12, 8), mat('#fffaf0'), [0, 0.48, 0]));
  } else if (kind % 3 === 1) { // wide market hat
    hat.add(mesh(new THREE.ConeGeometry(0.46, 0.24, 24), cloth, [0, 0.12, 0]));
  } else { // bucket hat
    hat.add(mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.22, 20), cloth, [0, 0.13, 0]));
    hat.add(mesh(new THREE.CylinderGeometry(0.25, 0.38, 0.07, 20), cloth, [0, 0.03, 0]));
  }
  return hat;
}

function makeRat(index) {
  const rat = new THREE.Group();
  const fur = mat(FURS[index]);
  const pink = mat('#f2a0ae');
  const black = mat('#1b1b22', { roughness: 0.25 });
  const ball = new THREE.SphereGeometry(1, 24, 18);
  rat.add(mesh(ball, fur, [0, 0.45, 0], [0.42, 0.5, 0.38]));
  rat.add(mesh(ball, mat('#fff3dc'), [0, 0.42, 0.13], [0.3, 0.38, 0.28]));
  rat.add(mesh(ball, fur, [0, 1.08, 0.06], [0.33, 0.3, 0.33]));
  const snout = mesh(new THREE.ConeGeometry(0.19, 0.42, 20), fur, [0, 1.02, 0.42]);
  snout.rotation.x = Math.PI / 2;
  rat.add(snout, mesh(ball, pink, [0, 1.02, 0.64], [0.06, 0.055, 0.055]));
  rat.add(mesh(new THREE.BoxGeometry(0.1, 0.12, 0.03), mat('#ffffff'), [0, 0.87, 0.5]));
  for (const side of [-1, 1]) {
    rat.add(mesh(ball, fur, [side * 0.34, 1.32, 0], [0.24, 0.24, 0.07]));
    rat.add(mesh(ball, pink, [side * 0.34, 1.32, 0.045], [0.17, 0.17, 0.05]));
    rat.add(mesh(ball, black, [side * 0.14, 1.15, 0.33], [0.05, 0.06, 0.04]));
    const arm = mesh(new THREE.CapsuleGeometry(0.075, 0.3, 4, 10), fur, [side * 0.36, 0.58, 0.24]);
    arm.rotation.set(-1.1, 0, side * 0.35);
    rat.add(arm, mesh(ball, pink, [side * 0.18, 0.03, 0.34], [0.13, 0.07, 0.2]));
  }
  const tail = new THREE.CatmullRomCurve3([[0, 0.15, -0.3], [0.2, 0, -0.7], [-0.2, 0.1, -1], [0.1, 0.4, -1.15]]
    .map((p) => new THREE.Vector3(...p)));
  rat.add(new THREE.Mesh(new THREE.TubeGeometry(tail, 20, 0.045, 8), pink));
  return rat;
}

export function createScene(drawings) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const el = document.createElement('div');
  el.className = 'stage';
  const labels = document.createElement('div');
  renderer.domElement.setAttribute('aria-hidden', 'true');
  el.append(renderer.domElement, labels);

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#143c46');
  scene.fog = new THREE.Fog('#143c46', 16, 42);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);

  scene.add(new THREE.HemisphereLight('#bfe6ff', '#4a3a4f', 1.7));
  const moon = new THREE.DirectionalLight('#fff0d0', 1.9);
  moon.position.set(5, 9, 7);
  const spot = new THREE.PointLight('#ffd24a', 0, 6, 1.4);
  scene.add(moon, spot);

  // Ground, table and the fair behind it
  const ground = mesh(new THREE.CircleGeometry(40, 48), mat('#28505a', { roughness: 1 }));
  ground.rotation.x = FLAT;
  scene.add(ground);
  scene.add(mesh(new THREE.CylinderGeometry(2.35, 2.35, 0.12, 64), mat('#fff3dc'), [0, TABLE_TOP - 0.07, 0]));
  const cloth = mesh(new THREE.CircleGeometry(2.35, 64), mat('#ffffff', { map: clothTexture() }), [0, TABLE_TOP - 0.005, 0]);
  cloth.rotation.x = FLAT;
  scene.add(cloth, mesh(new THREE.CylinderGeometry(0.3, 0.7, TABLE_TOP, 20), mat('#8a4b3a'), [0, 0.45, 0]));

  const wheel = new THREE.Group();
  wheel.position.set(-5.5, 3.6, -14);
  wheel.add(new THREE.Mesh(new THREE.TorusGeometry(4, 0.09, 8, 64), mat('#f27ba5', { emissive: '#f27ba5', emissiveIntensity: 0.5 })));
  const cabins = [];
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5;
    const spoke = mesh(new THREE.BoxGeometry(0.06, 4, 0.06), mat('#fff3dc'), [Math.sin(a) * 2, Math.cos(a) * 2, 0]);
    spoke.rotation.z = -a;
    const cabin = mesh(new THREE.BoxGeometry(0.8, 0.7, 0.6), mat(HATS[i % 6], { emissive: HATS[i % 6], emissiveIntensity: 0.3 }), [Math.sin(a) * 4, Math.cos(a) * 4, 0]);
    cabins.push(cabin);
    wheel.add(spoke, cabin);
  }
  scene.add(wheel);
  [[3.5, -11, 1], [8.5, -9, 2], [-10.5, -9, 4]].forEach(([x, z, c]) => {
    scene.add(mesh(new THREE.BoxGeometry(2.6, 1.7, 2), mat('#fff3dc'), [x, 0.85, z]));
    const roof = mesh(new THREE.ConeGeometry(2.3, 1.3, 4), mat(HATS[c]), [x, 2.35, z]);
    roof.rotation.y = Math.PI / 4;
    scene.add(roof);
  });
  // Strings of bulbs
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 72);
  const spotOf = new THREE.Matrix4();
  for (let i = 0; i < 72; i++) {
    const row = Math.floor(i / 24);
    const t = (i % 24) / 23;
    const sag = Math.abs(Math.sin(t * Math.PI * 3)) * 0.8;
    bulbs.setMatrixAt(i, spotOf.makeTranslation(-11 + t * 22, 5.1 - sag + row * 0.35, -6 - row * 2.4));
    bulbs.setColorAt(i, new THREE.Color(['#ffd24a', '#ff9dbd', '#9df0dc'][i % 3]));
  }
  scene.add(bulbs);

  // Chevrons on the cloth that travel in the direction of play
  const way = new THREE.Group();
  way.position.y = TABLE_TOP + 0.01;
  const chevron = new THREE.ShapeGeometry(new THREE.Shape([[-0.12, -0.13], [0.02, -0.13], [0.15, 0], [0.02, 0.13], [-0.12, 0.13], [0.01, 0]].map((p) => new THREE.Vector2(...p))));
  const chevronMat = new THREE.MeshBasicMaterial({ color: '#ffd24a', side: THREE.DoubleSide });
  const arrows = Array.from({ length: 12 }, (_, i) => {
    const holder = new THREE.Group();
    const arrow = mesh(chevron, chevronMat, [0, 0, 1.45]);
    arrow.rotation.x = FLAT;
    holder.rotation.y = (i * Math.PI) / 6;
    holder.add(arrow);
    way.add(holder);
    return arrow;
  });
  scene.add(way);

  // Cards
  const back = mat('#ffffff', { map: cardBack() });
  const edge = mat('#fffaf0');
  const faces = Object.fromEntries(Object.entries(drawings).map(([id, d]) => [id, mat('#ffffff', { map: cardFace(id, d) })]));
  const cardShape = new THREE.BoxGeometry(0.72, 1.01, 0.025);
  // Lying flat, side 4 of the box faces up.
  const makeCard = (id) => new THREE.Mesh(cardShape, [edge, edge, edge, edge, id ? faces[id] : back, back]);
  const deck = new THREE.InstancedMesh(cardShape, [edge, edge, edge, edge, back, back], 48);
  const pose = new THREE.Object3D();
  for (let i = 0; i < 48; i++) {
    pose.position.set(DECK_SPOT.x, TABLE_TOP + 0.02 + i * 0.026, DECK_SPOT.z);
    pose.rotation.set(FLAT, 0, Math.sin(i * 7.3) * 0.05);
    pose.updateMatrix();
    deck.setMatrixAt(i, pose.matrix);
  }
  deck.frustumCulled = false;
  scene.add(deck);
  const discard = new THREE.Group();
  scene.add(discard);

  function addToDiscard(id) {
    const n = discard.children.length;
    const card = makeCard(id);
    card.position.set(DISCARD_SPOT.x, TABLE_TOP + 0.02 + Math.min(n, 50) * 0.012, DISCARD_SPOT.z);
    card.rotation.set(FLAT, 0, Math.sin(n * 5.1) * 0.22);
    discard.add(card);
  }

  // Animations: each runs step(0..1), then done()
  const running = new Set();
  function animate(seconds, step, done, delay = 0) {
    if (calm.matches || document.hidden) { step(1); done?.(); return; }
    running.add({ age: -delay, seconds, step, done });
  }
  function fly(id, from, to, delay, done) {
    const card = makeCard(id);
    card.visible = false;
    scene.add(card);
    animate(0.6, (t) => {
      card.visible = true;
      const s = t * t * (3 - 2 * t);
      card.position.lerpVectors(from, to, s);
      card.position.y += Math.sin(s * Math.PI) * 1.3;
      card.rotation.set(FLAT, 0, s * Math.PI * 2);
    }, () => { scene.remove(card); done?.(); }, delay);
  }

  function burst(at, color) {
    const count = 110;
    const start = new Float32Array(count * 3);
    const speed = Array.from({ length: count }, () => new THREE.Vector3().randomDirection().multiplyScalar(1.6 + Math.random() * 1.6));
    const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(start, 3));
    const material = new THREE.PointsMaterial({ color, size: 0.17, transparent: true, depthWrite: false, fog: false });
    const points = new THREE.Points(geometry, material);
    points.position.copy(at);
    points.frustumCulled = false;
    scene.add(points);
    animate(1.5, (t) => {
      const spread = 1 - (1 - t) ** 3;
      speed.forEach((v, i) => geometry.attributes.position.setXYZ(i, v.x * spread, v.y * spread - t * t * 1.2, v.z * spread));
      geometry.attributes.position.needsUpdate = true;
      material.opacity = 1 - t * t;
    }, () => { scene.remove(points); geometry.dispose(); material.dispose(); });
  }

  // Seats
  let seats = new Map();
  let seatKey = '';
  let seen = null; // events already shown
  let game = null;
  let pins = [];

  function buildSeats(players, you) {
    for (const seat of seats.values()) scene.remove(seat.group);
    seats = new Map();
    const mine = Math.max(0, players.findIndex((p) => p.id === you));
    players.forEach((p, i) => {
      // You sit nearest the camera; play goes clockwise as seen from above.
      const angle = ((i - mine) * 2 * Math.PI) / players.length;
      const group = new THREE.Group();
      group.position.set(-Math.sin(angle) * SEAT_RADIUS, 0, Math.cos(angle) * SEAT_RADIUS);
      group.lookAt(0, 0, 0);
      const stool = mesh(new THREE.CylinderGeometry(0.4, 0.52, 0.55, 4), mat(HATS[i], { roughness: 0.4 }), [0, 0.28, 0]);
      stool.rotation.y = Math.PI / 4;
      const rat = makeRat(i);
      rat.position.y = 0.56;
      const hat = makeHat(i, HATS[i]);
      hat.position.set(0, 1.9, 0.02);
      group.add(stool, rat, hat);
      scene.add(group);
      seats.set(p.id, { group, rat, hat, index: i, gone: false });
    });
  }
  const above = (id, y) => {
    const { group } = seats.get(id);
    return new THREE.Vector3(group.position.x, y, group.position.z);
  };

  function leaveHat(seat) {
    seat.gone = true;
    seat.rat.visible = false;
    seat.hat.position.set(0, 0.57, 0);
  }
  function launch(id, delay) {
    const seat = seats.get(id);
    if (!seat || seat.gone) return;
    seat.gone = true;
    animate(1, (t) => {
      seat.rat.position.y = 0.56 + t * t * 6;
      seat.rat.rotation.y = t * 14;
      seat.hat.position.y = 1.9 - (1.9 - 0.57) * Math.min(1, t * t * 3);
    }, () => {
      leaveHat(seat);
      if (!calm.matches && !document.hidden) burst(above(id, 5), HATS[seat.index]);
    }, delay);
  }

  function update(state, tags) {
    const next = state.game;
    const key = [state.you, ...next.players.map((p) => p.id)].join();
    if (key !== seatKey || (seen !== null && next.logCount < seen)) {
      buildSeats(next.players, state.you);
      seatKey = key;
      seen = null;
      running.clear();
      for (const card of [...discard.children]) discard.remove(card);
    }
    if (seen === null) {
      // First look at this game: show how things stand, without replaying it.
      for (const p of next.players) if (!p.alive) leaveHat(seats.get(p.id));
    } else {
      const fresh = Math.min(next.logCount - seen, next.log.length);
      let delay = 0;
      for (const e of fresh ? next.log.slice(-fresh) : []) {
        if (e.type === 'play') {
          fly(e.card, above(e.player, 1.6), DISCARD_SPOT, delay, () => addToDiscard(e.card));
          if (e.lost) fly(e.lost, above(e.target, 1.6), DISCARD_SPOT, delay + 0.35, () => addToDiscard(e.lost));
        } else if (e.type === 'draw') {
          fly(null, DECK_SPOT, above(e.player, 1.4), delay);
        } else if (e.type === 'out') {
          fly('boom', DECK_SPOT, above(e.player, 1.4), delay);
          launch(e.player, delay + 0.6);
        }
        delay += 0.35;
      }
    }
    if (seen === null && next.discardTop) addToDiscard(next.discardTop);
    seen = next.logCount;
    game = next;
    deck.count = next.deckCount;
    arrows.forEach((a) => { a.scale.x = -next.direction; });

    pins = Object.entries(tags.seats).map(([id, tag]) => [tag, above(id, 0.2)]);
    labels.replaceChildren(tags.deck, tags.discard, ...pins.map(([tag]) => tag));
    draw(0);
  }

  // Drag sideways to look around the table
  let look = 0;
  let grab = null;
  renderer.domElement.addEventListener('pointerdown', (e) => {
    grab = { x: e.clientX, look };
    renderer.domElement.setPointerCapture(e.pointerId);
  });
  renderer.domElement.addEventListener('pointermove', (e) => {
    if (grab) look = THREE.MathUtils.clamp(grab.look - (e.clientX - grab.x) * 0.005, -0.6, 0.6);
  });
  for (const type of ['pointerup', 'pointercancel']) renderer.domElement.addEventListener(type, () => { grab = null; });

  let width = 0;
  let height = 0;
  function resize() {
    if (el.clientWidth === width && el.clientHeight === height) return;
    width = el.clientWidth;
    height = el.clientHeight;
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  const point = new THREE.Vector3();
  let clock = 0;
  function draw(dt) {
    resize();
    if (!width || !height || !game) return;
    clock += dt;
    const wide = Math.tan(THREE.MathUtils.degToRad(21)) * camera.aspect;
    // Narrow screens: step back just enough for the outer seats, and look from higher up.
    const reach = Math.max(...[...seats.values()].map((s) => Math.abs(s.group.position.x)), 2.4) + 1.05;
    const far = Math.max(10.5, reach / wide + 0.8);
    const tilt = camera.aspect < 1.2 ? 0.75 : 0.56;
    camera.position.set(Math.sin(look) * far * Math.cos(tilt), 1 + far * Math.sin(tilt), Math.cos(look) * far * Math.cos(tilt));
    camera.lookAt(0, 0.95, 0);

    for (const a of [...running]) {
      a.age += dt;
      if (a.age < 0) continue;
      const t = Math.min(1, a.age / a.seconds);
      a.step(t);
      if (t === 1) { running.delete(a); a.done?.(); }
    }
    if (!calm.matches) {
      wheel.rotation.z = clock * 0.08;
      for (const cabin of cabins) cabin.rotation.z = -wheel.rotation.z;
      way.rotation.y = -game.direction * clock * 0.25;
    }
    const now = game.turn && seats.get(game.turn);
    spot.intensity = now ? 9 : 0;
    if (now) spot.position.set(now.group.position.x * 0.9, 3.1, now.group.position.z * 0.9 + 0.5);
    for (const seat of seats.values()) {
      if (seat.gone) continue;
      const hop = seat === now && !calm.matches ? Math.abs(Math.sin(clock * 4)) * 0.14 : 0;
      seat.rat.position.y = 0.56 + hop;
      seat.hat.position.y = 1.9 + hop;
    }
    renderer.render(scene, camera);
    for (const [tag, at] of pins) {
      point.copy(at).project(camera);
      const half = tag.offsetWidth / 2 + 4;
      const x = THREE.MathUtils.clamp((point.x + 1) * width / 2, half, width - half);
      const y = Math.min((1 - point.y) * height / 2, height - tag.offsetHeight - 4);
      tag.style.transform = `translate(${x}px, ${y}px) translateX(-50%)`;
    }
  }

  let last = 0;
  renderer.setAnimationLoop((time) => {
    const dt = Math.min(0.05, (time - last) / 1000);
    last = time;
    if (el.isConnected) draw(dt);
  });

  return { el, update };
}
