// The 3D temple-fair table. It only shows what the server already decided.
// Every model here is built from simple shapes; there are no outside assets.
import * as THREE from 'three';

const SEAT_RADIUS = 3.35;
const TABLE_TOP = 1;
const FURS = ['#a9b4c2', '#c58f62', '#ece3d6', '#6f6a86', '#d9b04f', '#8b5e54'];
const HATS = ['#f27ba5', '#ffd24a', '#5cc7b0', '#f0683c', '#8fb7ff', '#c6e36b'];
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

function cardFace([name, , picture]) {
  return canvasTexture(512, 720, (c, texture) => {
    const image = new Image();
    const draw = () => {
      c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 512, 720);
      c.fillStyle = '#143c46'; c.fillRect(28, 28, 456, 664);
      if (image.complete) c.drawImage(image, 28, 28, 456, 489);
      c.fillStyle = '#fffaf0'; c.textAlign = 'center'; c.textBaseline = 'middle';
      let size = 80;
      do c.font = `700 ${size -= 4}px Mali, sans-serif`; while (c.measureText(name).width > 420);
      c.fillText(name, 256, 608);
      texture.needsUpdate = true;
    };
    image.onload = draw;
    image.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="456" height="489" viewBox="0 0 224 240">${picture}</svg>`)}`;
    document.fonts.load('700 40px Mali', name).then(draw, () => {});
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

function setArm({ side, shoulder, elbow, muscle }, forward, out, bend, strong = 1, reach = 1) {
  shoulder.scale.setScalar(reach);
  shoulder.rotation.set(-forward, 0, side * out);
  elbow.rotation.set(0, 0, side * bend);
  muscle.scale.set(0.09 * strong, 0.12 * strong, 0.09 * strong);
}
const restArms = (rat) => rat.userData.arms.forEach((arm) => setArm(arm, 1.05, 0.2, -0.5));

function makeRat(index) {
  const rat = new THREE.Group();
  const fur = mat(FURS[index]);
  const pink = mat('#f2a0ae');
  const black = mat('#1b1b22', { roughness: 0.25 });
  const ball = new THREE.SphereGeometry(1, 24, 18);
  const arms = [];
  const belly = new THREE.Group();
  belly.add(mesh(ball, fur, [0, 0.45, 0], [0.42, 0.5, 0.38]), mesh(ball, mat('#fff3dc'), [0, 0.42, 0.13], [0.3, 0.38, 0.28]));
  rat.add(belly);
  rat.add(mesh(ball, fur, [0, 1.08, 0.06], [0.33, 0.3, 0.33]));
  const snout = mesh(new THREE.ConeGeometry(0.19, 0.42, 20), fur, [0, 1.02, 0.42]);
  snout.rotation.x = Math.PI / 2;
  rat.add(snout, mesh(ball, pink, [0, 1.02, 0.64], [0.06, 0.055, 0.055]));
  rat.add(mesh(new THREE.BoxGeometry(0.1, 0.12, 0.03), mat('#ffffff'), [0, 0.87, 0.5]));
  for (const side of [-1, 1]) {
    rat.add(mesh(ball, fur, [side * 0.34, 1.32, 0], [0.24, 0.24, 0.07]));
    rat.add(mesh(ball, pink, [side * 0.34, 1.32, 0.045], [0.17, 0.17, 0.05]));
    rat.add(mesh(ball, black, [side * 0.14, 1.15, 0.33], [0.05, 0.06, 0.04]));
    // Shoulder, upper arm with a muscle, elbow, forearm and paw, so the rat can act
    const shoulder = new THREE.Group();
    const elbow = new THREE.Group();
    shoulder.position.set(side * 0.33, 0.74, 0.06);
    elbow.position.y = -0.24;
    const muscle = mesh(ball, fur, [0, -0.13, 0], [0.09, 0.12, 0.09]);
    elbow.add(mesh(new THREE.CapsuleGeometry(0.07, 0.16, 4, 10), fur, [0, -0.1, 0]), mesh(ball, pink, [0, -0.24, 0], [0.09, 0.09, 0.09]));
    shoulder.add(mesh(new THREE.CapsuleGeometry(0.075, 0.16, 4, 10), fur, [0, -0.11, 0]), muscle, elbow);
    arms.push({ side, shoulder, elbow, muscle });
    rat.add(shoulder, mesh(ball, pink, [side * 0.18, 0.03, 0.34], [0.13, 0.07, 0.2]));
  }
  const tail = new THREE.CatmullRomCurve3([[0, 0.15, -0.3], [0.2, 0, -0.7], [-0.2, 0.1, -1], [0.1, 0.4, -1.15]]
    .map((p) => new THREE.Vector3(...p)));
  rat.add(new THREE.Mesh(new THREE.TubeGeometry(tail, 20, 0.045, 8), pink));
  rat.userData = { arms, belly };
  restArms(rat);
  return rat;
}

// ร่มกันพลุ is a card in the hand; this umbrella only appears when it is used.
function makeUmbrella(color) {
  const umbrella = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const panel = new THREE.ConeGeometry(0.5, 0.3, 3, 1, true, (i * Math.PI) / 4, Math.PI / 4);
    umbrella.add(mesh(panel, mat(i % 2 ? '#fffaf0' : color, { side: THREE.DoubleSide }), [0, 0.75, 0]));
  }
  umbrella.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.95, 8), mat('#8a4b3a'), [0, 0.45, 0]));
  return umbrella;
}

export function createScene(cards, viewCard) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const el = document.createElement('div');
  el.className = 'stage';
  const labels = document.createElement('div');
  renderer.domElement.setAttribute('aria-hidden', 'true');
  const note = document.createElement('div');
  note.className = 'found';
  note.hidden = true;
  el.append(renderer.domElement, labels, note);

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#143c46');
  scene.fog = new THREE.Fog('#143c46', 16, 42);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);

  const sky = new THREE.HemisphereLight('#bfe6ff', '#4a3a4f', 1.7);
  scene.add(sky);
  const moon = new THREE.DirectionalLight('#fff0d0', 1.9);
  moon.position.set(5, 9, 7);
  const spot = new THREE.PointLight('#ffd24a', 0, 6, 1.4);
  // Only used by the ส่องไฟฉาย cutscene
  const torch = new THREE.SpotLight('#fff1c9', 0, 12, 0.42, 0.55, 1.2);
  scene.add(moon, spot, torch, torch.target);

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
  const faces = Object.fromEntries(Object.entries(cards).map(([id, card]) => [id, mat('#ffffff', { map: cardFace(card) })]));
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

  // Three little stars circle the head of a dizzy rat
  const stars = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI * 2) / 3;
    stars.add(mesh(new THREE.OctahedronGeometry(0.11), new THREE.MeshBasicMaterial({ color: '#ffd24a' }), [Math.sin(a) * 0.55, 0, Math.cos(a) * 0.55]));
  }
  stars.visible = false;
  scene.add(stars);

  // Someone took a card from the pile, so show the new top card
  function takeFromDiscard(top) {
    const pile = discard.children;
    if (pile.length) discard.remove(pile[pile.length - 1]);
    if (!top) return;
    if (pile.length) discard.remove(pile[pile.length - 1]);
    addToDiscard(top);
  }

  function addToDiscard(id) {
    const n = discard.children.length;
    const card = makeCard(id);
    card.position.set(DISCARD_SPOT.x, TABLE_TOP + 0.02 + Math.min(n, 50) * 0.012, DISCARD_SPOT.z);
    card.rotation.set(FLAT, 0, Math.sin(n * 5.1) * 0.22);
    discard.add(card);
  }

  // A quick wobble so everyone sees the deck being shuffled
  function shuffleDeck() {
    animate(0.8, (t) => { deck.position.x = Math.sin(t * Math.PI * 8) * 0.16 * (1 - t); });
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

  // Acting. Every scene is a set of tracks: [time in seconds, value], ...
  function track(t, ...keys) {
    let [from] = keys;
    if (t <= from[0]) return from[1];
    for (const to of keys) {
      if (t < to[0]) {
        const k = (t - from[0]) / (to[0] - from[0]);
        return from[1] + (to[1] - from[1]) * k * k * (3 - 2 * k);
      }
      from = to;
    }
    return from[1];
  }
  const hatSpot = new THREE.Vector3();
  function strike(seat, { x = 0, y = 0, z = 0, turn = 0, lean = 0, roll = 0, fat = 1, big = 1 } = {}) {
    const { rat, hat } = seat;
    rat.position.set(x, 0.56 + y, z);
    rat.rotation.set(lean, turn, roll, 'YXZ');
    rat.userData.belly.scale.set(fat, 1, fat);
    rat.scale.setScalar(big);
    hat.scale.setScalar(big);
    hat.quaternion.copy(rat.quaternion);
    hat.position.copy(hatSpot.set(0, 1.34 * big, 0.02).applyQuaternion(rat.quaternion)).add(rat.position);
  }
  // Which way a rat must turn, from facing the table, to look at a point
  function towards(seat, point) {
    const local = seat.group.worldToLocal(point.clone());
    return Math.atan2(local.x, local.z);
  }
  function perform(id, seconds, step, delay) {
    const seat = seats.get(id);
    if (!seat || seat.gone) return;
    const act = {};
    animate(seconds, (k) => {
      seat.act ??= act;
      if (seat.act !== act || seat.gone) return;
      step(k * seconds, seat);
    }, () => {
      if (seat.act !== act) return;
      seat.act = null;
      restArms(seat.rat);
      if (!seat.gone) strike(seat);
    }, delay);
  }

  const close = { point: new THREE.Vector3(), amount: 0 }; // the camera leans in on the action
  function follow(seconds, where, delay) {
    animate(seconds, (k) => {
      const t = k * seconds;
      close.amount = track(t, [0, 0], [0.4, 1], [seconds - 0.5, 1], [seconds, 0]);
      close.point.copy(where(t));
    }, () => { close.amount = 0; }, delay);
  }
  let jolt = 0;

  function say(id, text, delay, seconds) {
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.textContent = text;
    bubble.hidden = true;
    el.append(bubble);
    const pin = [bubble, above(id, 2.95)];
    bubbles.add(pin);
    animate(seconds, () => { bubble.hidden = false; }, () => { bubbles.delete(pin); bubble.remove(); }, delay);
  }

  // ปาชีส: throw, chase, feast, waddle home
  function throwCheese(from, to, delay) {
    const target = seats.get(to);
    if (!target || target.gone) return;
    const wedge = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.5, 20, 1, false, 0, 0.9), mat('#ffd24a', { emissive: '#c98a00', emissiveIntensity: 0.55 }));
    const start = above(from, 2);
    const land = above(to, 0.2).multiplyScalar(1.22).setY(0.3);
    land.z += to === [...seats.keys()][0] ? 0 : 1.1; // on the camera's side, so everyone sees the feast
    const spotAt = target.group.worldToLocal(land.clone());
    wedge.visible = false;
    scene.add(wedge);
    follow(5, (t) => above(t < 0.9 ? from : to, 1.2).lerp(land, t > 1.5 && t < 3.6 ? 0.5 : 0), delay);
    perform(from, 1.5, (t, seat) => {
      strike(seat, { y: track(t, [0, 0], [0.25, 0.22], [1.2, 0.22], [1.5, 0]), turn: track(t, [0, 0], [0.3, towards(seat, land)], [1.2, towards(seat, land)], [1.5, 0]), lean: track(t, [0.2, 0], [0.6, -0.35], [0.8, 0.45], [1.2, 0]) });
      setArm(seat.rat.userData.arms[1], track(t, [0, 1.05], [0.55, 3.7], [0.8, 1.2], [1.5, 1.05]), 0.1, 0);
    }, delay);
    animate(0.8, (k) => {
      wedge.visible = true;
      wedge.position.lerpVectors(start, land, k);
      wedge.position.y += Math.sin(k * Math.PI) * 2.6;
      wedge.rotation.set(k * 9, k * 6, 0);
    }, null, delay + 0.75);
    animate(1.6, (k) => { wedge.scale.setScalar(k < 0.45 ? 1 : Math.max(0.001, 1 - (k - 0.45) / 0.55)); }, () => scene.remove(wedge), delay + 2.1);
    say(to, 'ชีสสส!', delay + 1.2, 1.2);
    say(to, 'เอิ๊ก!', delay + 4.1, 0.8);
    perform(to, 4.1, (t, seat) => {
      const out = towards(seat, land);
      const away = track(t, [0.45, 0], [1.2, 0.62], [2.7, 0.62], [3.6, 0]);
      const running = (t > 0.45 && t < 1.2) || (t > 2.7 && t < 3.6);
      const eating = t > 1.25 && t < 2.65;
      const heavy = t > 2.7;
      strike(seat, {
        x: spotAt.x * away + (running && !heavy ? Math.sin(t * 22) * 0.16 : 0),
        // hop with surprise, scamper, then climb back on the stool
        y: track(t, [0, 0], [0.18, 0.5], [0.4, 0], [0.5, 0.1], [1.2, -0.5], [2.8, -0.5], [3.6, 0]) + (running ? Math.abs(Math.sin(t * (heavy ? 9 : 24))) * 0.18 : 0),
        z: spotAt.z * away,
        turn: track(t, [0.1, 0], [0.4, out], [2.6, out], [2.85, 0]),
        lean: eating ? 0.45 + Math.sin(t * 26) * 0.16 : track(t, [0.45, 0], [0.6, 0.35], [1.2, 0.4], [2.7, 0], [3.65, 0], [3.8, -0.3], [4.1, 0]),
        roll: heavy && running ? Math.sin(t * 9) * 0.2 : 0,
        fat: track(t, [1.3, 1], [2.6, 1.55], [3.7, 1.55], [4.1, 1]),
      });
      for (const arm of seat.rat.userData.arms) setArm(arm, running && !heavy ? 2.6 + Math.sin(t * 24 + arm.side) * 0.4 : eating ? 1.7 : 1.05, 0.2, -0.5);
    }, delay + 0.95);
  }

  // หนูจั่วการ์ด: stand up, flex twice, slam the table, point at the victim
  function flexAndPoint(from, to, delay) {
    const target = seats.get(to);
    if (!target) return;
    follow(3.9, (t) => above(from, 1.5).lerp(above(to, 1.3), track(t, [1.9, 0], [2.3, 0.5])), delay);
    say(from, 'ฮึบ! ฮึบ!', delay + 0.4, 0.95);
    say(from, 'จั่วไปเลย 3 ใบ!', delay + 2.05, 1.6);
    perform(from, 3.9, (t, seat) => {
      const [left, right] = seat.rat.userData.arms;
      const show = towards(seat, camera.position);
      const aim = towards(seat, target.group.position);
      const pump = 1 + 1.3 * Math.max(0, track(t, [0.35, 0], [0.6, 1], [0.8, 0.35], [1.05, 1], [1.35, 0]));
      const shake = t > 0.5 && t < 1.2 ? Math.sin(t * 50) * 0.02 : 0;
      strike(seat, {
        x: shake,
        big: track(t, [0, 1], [0.35, 1.4], [3.4, 1.4], [3.9, 1]),
        y: track(t, [0, 0], [0.3, 0.12], [3.4, 0.12], [3.9, 0]),
        z: track(t, [1.3, 0], [1.6, 0.28], [2, 0.1], [3.4, 0.1], [3.9, 0]),
        turn: track(t, [0, 0], [0.3, show], [1.2, show], [1.45, 0], [1.75, 0], [2.05, aim], [3.4, aim], [3.9, 0]),
        lean: track(t, [1.3, 0], [1.45, -0.3], [1.62, 0.5], [1.85, 0.15], [2.1, 0.12], [3.4, 0.12], [3.9, 0]),
      });
      if (t < 1.3) for (const arm of [left, right]) setArm(arm, track(t, [0, 1.05], [0.3, 0]), track(t, [0, 0.2], [0.3, 1.5]), track(t, [0, -0.5], [0.3, 1.9], [0.6, 2.4], [0.8, 1.7], [1.05, 2.4]), pump, track(t, [0, 1], [0.35, 1.25]));
      else if (t < 1.95) for (const arm of [left, right]) setArm(arm, track(t, [1.3, 1.2], [1.48, 3.1], [1.62, 1]), 0.15, 0, 1.3, 1.5);
      else {
        setArm(right, track(t, [1.95, 1], [2.15, 1.65], [3.4, 1.65], [3.9, 1.05]) + (t < 3.3 ? Math.sin(t * 16) * 0.06 : 0), 0, 0, 1, track(t, [1.95, 1.5], [2.2, 2.1], [3.4, 2.1], [3.9, 1]));
        setArm(left, 0.2, 0.9, -1.6);
      }
    }, delay);
    animate(0.55, (k) => {
      jolt = (1 - k) * 0.09;
      const bounce = Math.abs(Math.sin(k * Math.PI * 2)) * (1 - k) * 0.3;
      deck.position.y = bounce;
      discard.position.y = bounce;
    }, () => { jolt = 0; deck.position.y = 0; discard.position.y = 0; }, delay + 1.62);
    perform(to, 2.1, (t, seat) => {
      strike(seat, { x: Math.sin(t * 60) * 0.035 * track(t, [0, 0], [0.2, 1], [1.8, 1], [2.1, 0]), y: track(t, [0, 0], [0.12, 0.35], [0.3, 0], [2.1, 0]), lean: track(t, [0.3, 0], [0.6, -0.25], [1.8, -0.25], [2.1, 0]) });
      for (const arm of seat.rat.userData.arms) setArm(arm, 2.3, 0.1, -0.6);
    }, delay + 1.65);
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

  // Cutscene for the one player who used ส่องไฟฉาย: lights out, move in on the
  // deck, then the cards they may see rise into the torch beam.
  const closeUp = new THREE.PerspectiveCamera();
  closeUp.position.set(DECK_SPOT.x, TABLE_TOP + 3.1, 2.5);
  closeUp.lookAt(DECK_SPOT.x, TABLE_TOP + 0.5, 0);
  let focus = 0; // 0 = normal view, 1 = fully moved in
  let show = null;
  function lookAtCards(ids) {
    endShow(true);
    const mine = { cards: [], timer: 0 };
    show = mine;
    el.classList.add('peeking');
    note.hidden = true;
    animate(0.9, (t) => { if (show === mine) focus = t * t * (3 - 2 * t); }, () => {
      if (show !== mine) return;
      const ahead = new THREE.Vector3(0, 0, -2.3).applyQuaternion(closeUp.quaternion).add(closeUp.position);
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(closeUp.quaternion);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(closeUp.quaternion);
      const size = Math.min(0.95, camera.aspect * 0.95);
      const flat = new THREE.Quaternion().setFromEuler(new THREE.Euler(FLAT, 0, 0));
      ids.forEach((id, i) => {
        const card = makeCard(id);
        const spin = new THREE.Quaternion();
        const to = ahead.clone().addScaledVector(right, (i - (ids.length - 1) / 2) * 0.82 * size).addScaledVector(up, 0.12);
        const from = DECK_SPOT.clone().setY(TABLE_TOP + deck.count * 0.026);
        card.userData.id = id;
        mine.cards.push(card);
        card.scale.setScalar(0.001);
        scene.add(card);
        animate(0.6, (t) => {
          const s = 1 - (1 - t) ** 3;
          card.position.lerpVectors(from, to, s);
          card.scale.setScalar(Math.max(0.001, s * size));
          spin.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (1 - s) * Math.PI * 2);
          card.quaternion.slerpQuaternions(flat, closeUp.quaternion, s).multiply(spin);
        }, null, i * 0.3);
      });
      note.replaceChildren(...ids.map((id, i) => {
        const line = document.createElement('button');
        line.type = 'button';
        line.className = 'what';
        const name = document.createElement('strong');
        name.textContent = `${i ? 'ใบที่ 2' : 'ใบบนสุด'}: ${cards[id][0]}`;
        line.append(name, cards[id][1]);
        line.addEventListener('click', () => inspect(id));
        return line;
      }));
      const close = document.createElement('button');
      close.type = 'button';
      close.className = 'btn main';
      close.textContent = 'ปิดไฟฉาย';
      close.addEventListener('click', () => endShow(false));
      note.append(close);
      note.hidden = false;
      close.focus({ preventScroll: true });
      mine.timer = setTimeout(() => { if (show === mine) endShow(false); }, 10000);
    }, 0.25);
  }
  // Reading a card stops the torch from going out by itself
  function inspect(id) {
    clearTimeout(show?.timer);
    viewCard(id);
  }
  function endShow(now) {
    if (!show) return;
    clearTimeout(show.timer);
    for (const card of show.cards) scene.remove(card);
    show = null;
    note.hidden = true;
    el.classList.remove('peeking');
    if (now) focus = 0;
    else {
      const from = focus;
      animate(0.6, (t) => { if (!show) focus = from * (1 - t); });
    }
  }

  // Seats
  let seats = new Map();
  let seatKey = '';
  let seen = null; // events already shown
  let game = null;
  let pins = [];
  const bubbles = new Set();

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
      const umbrella = makeUmbrella(HATS[i]);
      restUmbrella(umbrella);
      group.add(stool, rat, hat, umbrella);
      scene.add(group);
      seats.set(p.id, { group, rat, hat, umbrella, index: i, gone: false });
    });
  }
  const above = (id, y) => {
    const { group } = seats.get(id);
    return new THREE.Vector3(group.position.x, y, group.position.z);
  };

  function restUmbrella(umbrella) {
    umbrella.position.set(0, 1.2, 0.1);
    umbrella.rotation.set(0, 0, 0);
    umbrella.scale.setScalar(0.01);
    umbrella.visible = false;
  }
  // Swings overhead, takes the blast, then blows away.
  function openUmbrella(id, delay) {
    const { umbrella, index } = seats.get(id);
    fly('shield', above(id, 1.4), above(id, 2.6), delay, () => { umbrella.visible = true; });
    animate(0.45, (t) => {
      umbrella.position.y = 1.2 + t * 0.45;
      umbrella.scale.setScalar(0.01 + t * 1.69);
    }, () => {
      if (!calm.matches && !document.hidden) burst(above(id, 3.1), HATS[index]);
      animate(0.9, (t) => {
        umbrella.position.y = 1.65 + t * t * 5;
        umbrella.rotation.set(t * 3, t * 9, 0);
      }, () => { restUmbrella(umbrella); });
    }, delay + 0.6);
  }

  function leaveHat(seat) {
    seat.gone = true;
    seat.umbrella.visible = false;
    seat.rat.visible = false;
    seat.hat.position.set(0, 0.57, 0);
  }
  function launch(id, delay) {
    const seat = seats.get(id);
    if (!seat || seat.gone) return;
    seat.gone = true;
    seat.act = null;
    animate(1, (t) => {
      seat.rat.position.y = 0.56 + t * t * 6;
      seat.rat.rotation.y = t * 14;
      seat.hat.position.y = 1.9 - (1.9 - 0.57) * Math.min(1, t * t * 3);
    }, () => {
      leaveHat(seat);
      if (!calm.matches && !document.hidden) {
        for (let k = 0; k < 7; k++) {
          animate(0.01, () => {}, () => burst(
            above(id, 5).add(new THREE.Vector3(Math.sin(k * 2.4) * k * 0.55, Math.cos(k * 1.7) * 1.1, 0)), HATS[(seat.index + k) % 6],
          ), k * 0.17);
        }
      }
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
      close.amount = 0;
      jolt = 0;
      for (const [bubble] of bubbles) bubble.remove();
      bubbles.clear();
      deck.position.y = 0;
      discard.position.y = 0;
      for (const card of [...discard.children]) discard.remove(card);
    }
    if (seen === null) {
      // First look at this game: show how things stand, without replaying it.
      for (const p of next.players) {
        const seat = seats.get(p.id);
        if (!p.alive) leaveHat(seat);
      }
    } else {
      const fresh = Math.min(next.logCount - seen, next.log.length);
      let delay = 0;
      for (const e of fresh ? next.log.slice(-fresh) : []) {
        if (e.type === 'play') {
          fly(e.card, above(e.player, 1.6), DISCARD_SPOT, delay, () => addToDiscard(e.card));
          if (e.card === 'cheese') {
            throwCheese(e.player, e.target, delay + 0.4);
            e.dropped.forEach((id, k) => fly(id, above(e.target, 1.4), DISCARD_SPOT, delay + 1.9 + k * 0.12, () => addToDiscard(id)));
          }
          if (e.card === 'gulp') flexAndPoint(e.player, e.target, delay + 0.4);
          if (e.lost) fly(e.lost, above(e.target, 1.6), DISCARD_SPOT, delay + 0.35, () => addToDiscard(e.lost));
        } else if (e.type === 'draw') {
          fly(e.card ?? null, DECK_SPOT, above(e.player, 1.4), delay);
        } else if (e.type === 'find') {
          animate(0.01, () => {}, () => takeFromDiscard(next.discardTop), delay + 0.6);
          fly(e.card, DISCARD_SPOT, above(e.player, 1.4), delay + 0.6);
        } else if (e.type === 'boom') {
          fly('boom', DECK_SPOT, above(e.player, 1.4), delay);
        } else if (e.type === 'shield') {
          openUmbrella(e.player, delay);
          fly('boom', above(e.player, 1.6), DECK_SPOT, delay + 1.05, shuffleDeck);
        } else if (e.type === 'out') {
          fly('boom', DECK_SPOT, above(e.player, 1.4), delay);
          launch(e.player, delay + 2.4);
        }
        delay += 0.35;
      }
    }
    if (seen === null && next.discardTop) addToDiscard(next.discardTop);
    if (seen !== null && next.peeked && !game?.peeked) lookAtCards(next.peeked);
    if (show && !next.peeked) endShow(false); // their turn ended while looking
    seen = next.logCount;
    game = next;
    deck.count = next.deckCount;
    arrows.forEach((a) => { a.scale.x = -next.direction; });

    pins = Object.entries(tags.seats).map(([id, tag]) => [tag, above(id, id === state.you ? 0.1 : 2.75)]);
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
  const aim = new THREE.Raycaster();
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!grab || Math.abs(e.clientX - grab.x) > 6) return;
    const area = el.getBoundingClientRect();
    aim.setFromCamera(new THREE.Vector2(((e.clientX - area.left) / area.width) * 2 - 1, 1 - ((e.clientY - area.top) / area.height) * 2), camera);
    const [hit] = aim.intersectObjects(show ? show.cards : discard.children.slice(-1));
    if (!hit) return;
    if (show) inspect(hit.object.userData.id);
    else if (game.discardTop) viewCard(game.discardTop);
  });
  for (const type of ['pointerup', 'pointercancel']) renderer.domElement.addEventListener(type, () => { grab = null; });

  let width = 0;
  let height = 0;
  let covered = 0; // pixels at the bottom hidden behind the hand
  let applied = -1;
  function resize() {
    const inset = covered * (1 - focus);
    if (el.clientWidth === width && el.clientHeight === height && inset === applied) return;
    if (el.clientWidth !== width || el.clientHeight !== height) {
      width = el.clientWidth;
      height = el.clientHeight;
      if (width && height) renderer.setSize(width, height, false);
    }
    if (!width || !height) return;
    applied = inset;
    // Centre the table in the part of the screen that the hand does not cover.
    const free = Math.max(height * 0.45, height - inset);
    camera.aspect = width / free;
    camera.setViewOffset(width, free, 0, 0, width, height);
  }
  function frame(bottom) { covered = bottom; }

  const point = new THREE.Vector3();
  const aimAt = new THREE.Vector3();
  let clock = 0;
  function draw(dt) {
    if (!game) return;
    clock += dt;
    for (const a of [...running]) {
      a.age += dt;
      if (a.age < 0) continue;
      const t = Math.min(1, a.age / a.seconds);
      a.step(t);
      if (t === 1) { running.delete(a); a.done?.(); }
    }
    resize();
    if (!width || !height) return;
    const wide = Math.tan(THREE.MathUtils.degToRad(21)) * camera.aspect;
    // Narrow screens: step back just enough for the outer seats, and look from higher up.
    const reach = Math.max(...[...seats.values()].map((s) => Math.abs(s.group.position.x)), 2.4) + 0.85;
    const far = Math.max(8.7, reach / wide + 0.8);
    const tilt = camera.aspect < 1.2 ? 0.85 : 0.72;
    camera.position.set(Math.sin(look) * far * Math.cos(tilt), 1 + far * Math.sin(tilt), Math.cos(look) * far * Math.cos(tilt));
    const lean = close.amount * (1 - focus);
    camera.position.lerp(aimAt.copy(close.point).setY(3.6), lean * 0.2);
    camera.lookAt(aimAt.set(0, 0.95, 0).lerp(close.point, lean * 0.45));
    camera.position.x += Math.sin(clock * 70) * jolt;
    camera.position.y += Math.cos(clock * 83) * jolt;
    camera.position.lerp(closeUp.position, focus);
    camera.quaternion.slerp(closeUp.quaternion, focus);
    sky.intensity = 1.7 * (1 - focus * 0.96);
    moon.intensity = 1.9 * (1 - focus);
    torch.intensity = focus * 9;
    torch.position.copy(camera.position);
    torch.target.position.set(DECK_SPOT.x, TABLE_TOP + 0.5, 0);

    if (!calm.matches) {
      wheel.rotation.z = clock * 0.08;
      for (const cabin of cabins) cabin.rotation.z = -wheel.rotation.z;
      way.rotation.y = -game.direction * clock * 0.25;
    }
    const now = game.turn && seats.get(game.turn);
    spot.intensity = now ? 9 * (1 - focus) : 0;
    if (now) spot.position.set(now.group.position.x * 0.9, 3.1, now.group.position.z * 0.9 + 0.5);
    for (const seat of seats.values()) {
      if (seat.gone || seat.act) continue;
      const hop = seat === now && !calm.matches ? Math.abs(Math.sin(clock * 4)) * 0.14 : 0;
      seat.rat.position.y = 0.56 + hop;
      seat.hat.position.y = 1.9 + hop;
    }
    stars.visible = Boolean(now && game.dizzy && !now.gone);
    if (stars.visible) {
      stars.position.set(now.group.position.x, 2.65, now.group.position.z);
      if (!calm.matches) stars.rotation.y = clock * 4;
    }
    renderer.render(scene, camera);
    for (const [tag, at] of [...pins, ...bubbles]) {
      point.copy(at).project(camera);
      const half = tag.offsetWidth / 2 + 4;
      const x = THREE.MathUtils.clamp((point.x + 1) * width / 2, half, width - half);
      const y = THREE.MathUtils.clamp((1 - point.y) * height / 2 - tag.offsetHeight, 4, height - tag.offsetHeight - 4);
      tag.style.transform = `translate(${x}px, ${y}px) translateX(-50%)`;
    }
  }

  let last = 0;
  renderer.setAnimationLoop((time) => {
    const dt = Math.min(0.05, (time - last) / 1000);
    last = time;
    if (el.isConnected) draw(dt);
  });

  return { el, update, frame };
}
