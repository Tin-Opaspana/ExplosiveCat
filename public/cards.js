// The cards: name, what it does, picture, background colour.
// Every picture is drawn here from simple shapes, with our own rats.
const INK = '#143c46';
const PINK = '#f2a0ae';

const LINE = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;

function hat(kind, color) {
  if (kind === 'cone') return `<path d="M-17-77Q0-70 17-77L0-118z" fill="${color}" ${LINE}/><path d="M-11-90 6-83M-6-101 4-97" stroke="#fffdf8" stroke-width="4" stroke-linecap="round"/><circle cy="-119" r="7" fill="#fffdf8" ${LINE}/>`;
  if (kind === 'wide') return `<path d="M-48-72Q-26-80-19-98 0-110 19-98 26-80 48-72 0-58-48-72z" fill="${color}" ${LINE}/><path d="M-23-84Q0-74 23-84" stroke="#e5472f" stroke-width="6" fill="none"/>`;
  if (kind === 'bucket') return `<path d="M-34-70-20-79-16-102Q0-108 16-102L20-79 34-70Q0-60-34-70z" fill="${color}" ${LINE}/><path d="M-19-82Q0-76 19-82" stroke="#fffdf8" stroke-width="5" fill="none"/>`;
  return '';
}
const pupil = (x, y) => `<ellipse cx="${x}" cy="${y}" rx="5.5" ry="7"/><circle cx="${x + 2}" cy="${y - 3}" r="2.2" fill="#fff"/>`;
const spiral = (x) => `<circle cx="${x}" cy="-55" r="10" fill="#fffdf8" stroke="${INK}" stroke-width="2"/><path d="M${x}-55q3-3 4 1t-5 4-6-6 7-7 8 5" fill="none" stroke="${INK}" stroke-width="2"/>`;
const EYES = {
  calm: pupil(-12, -55) + pupil(12, -55),
  happy: `<path d="M-19-53q7-10 14 0M5-53q7-10 14 0" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
  sly: `${pupil(-10, -53)}${pupil(14, -53)}<path d="M-20-66-5-62M22-66 7-62" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`,
  shock: `<g fill="#fffdf8" stroke="${INK}" stroke-width="2.5"><circle cx="-13" cy="-57" r="11"/><circle cx="13" cy="-57" r="11"/></g><circle cx="-13" cy="-57" r="3.5"/><circle cx="13" cy="-57" r="3.5"/>`,
  dizzy: spiral(-13) + spiral(13),
};
const MOUTHS = {
  smile: `<path d="M-9-37q9 9 18 0" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/><path d="M-4-34h8v7h-8z" fill="#fff" stroke="${INK}" stroke-width="1.5"/>`,
  open: `<path d="M-9-38h18q0 17-9 17t-9-17z" fill="#8c2447" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M-4-37h8v6h-8z" fill="#fff"/>`,
  wobble: `<path d="M-10-33q5-6 10 0t10 0" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`,
};
const head = (fur, eyes, mouth, cap) => `
<g ${LINE}><circle cx="-29" cy="-77" r="21" fill="${fur}"/><circle cx="29" cy="-77" r="21" fill="${fur}"/></g><circle cx="-29" cy="-76" r="13" fill="${PINK}"/><circle cx="29" cy="-76" r="13" fill="${PINK}"/>
<ellipse cy="-53" rx="35" ry="29" fill="${fur}" ${LINE}/>
<ellipse cy="-39" rx="17" ry="12" fill="#fff3dc"/><ellipse cx="-24" cy="-42" rx="6.5" ry="4.5" fill="#f27ba5" opacity=".75"/><ellipse cx="24" cy="-42" rx="6.5" ry="4.5" fill="#f27ba5" opacity=".75"/>
<path d="M-22-38l-19-4M-22-34l-19 4M22-38l19-4M22-34l19 4" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/>
<g fill="${INK}">${EYES[eyes]}</g>${MOUTHS[mouth]}<ellipse cy="-45" rx="7" ry="5" fill="#f27ba5" stroke="${INK}" stroke-width="2"/>${cap}`;
const paw = (x, y) => `<circle cx="${x}" cy="${y}" r="8" fill="${PINK}" stroke="${INK}" stroke-width="2.5"/>`;
const limb = (d, fur) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="17" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${fur}" stroke-width="11.5" stroke-linecap="round"/>`;
const tailLine = (d) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${PINK}" stroke-width="5.5" stroke-linecap="round"/>`;

// left and right say where each paw reaches, measured from the middle of the body.
function rat({ at, size = 1, turn = 0, fur, eyes = 'calm', left = [-34, 14], right = [34, 14], cap = '', mouth = 'smile', tail = 1 }) {
  const arm = (side, [x, y]) => limb(`M${side * 21}-16Q${side * 36}-6 ${x} ${y}`, fur) + paw(x, y);
  return `<g transform="translate(${at[0]} ${at[1]}) rotate(${turn}) scale(${size})">
${tailLine(`M${18 * tail} 26Q${56 * tail} 36 ${52 * tail} 8T${68 * tail}-10`)}
<g ${LINE} fill="${PINK}"><ellipse cx="-15" cy="37" rx="15" ry="8"/><ellipse cx="15" cy="37" rx="15" ry="8"/></g>
<ellipse rx="31" ry="38" fill="${fur}" ${LINE}/><ellipse cy="7" rx="20" ry="26" fill="#fff3dc"/>
${arm(-1, left)}${arm(1, right)}${head(fur, eyes, mouth, cap)}</g>`;
}
// Seen from the side, on all fours
const crawler = (x, y, fur) => `<g transform="translate(${x} ${y})">${tailLine('M-52 0Q-84 4-80-20T-94-40')}
${limb('M-36 14-42 34', fur)}${limb('M14 16 12 36', fur)}<ellipse cx="-12" rx="46" ry="27" fill="${fur}" ${LINE}/><ellipse cx="-10" cy="12" rx="30" ry="12" fill="#fff3dc"/>
${limb('M-22 16-24 36', fur)}${paw(-24, 36)}${limb('M26 14 40 34', fur)}${paw(40, 34)}<g transform="translate(40 38) scale(.92)">${head(fur, 'sly', 'smile', '')}</g></g>`;
const star = (x, y, r, color) => {
  const points = Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const d = i % 2 ? r * 0.45 : r;
    return `${(x + Math.cos(a) * d).toFixed(1)},${(y + Math.sin(a) * d).toFixed(1)}`;
  });
  return `<polygon points="${points.join(' ')}" fill="${color}"/>`;
};
const box = (x, y, color, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn})"><rect x="-30" y="-26" width="60" height="52" rx="4" fill="${color}" ${LINE}/><path d="M-30-11h60M-30 11h60" stroke="${INK}" stroke-width="2.5"/><circle r="15" fill="#fffdf8" ${LINE}/>${star(0, 0, 11, '#e5472f')}</g>`;
const back = (x, y, turn = 0) => `<g transform="translate(${x} ${y}) rotate(${turn})"><rect x="-21" y="-29" width="42" height="58" rx="5" fill="#fffdf8" ${LINE}/><rect x="-15" y="-23" width="30" height="46" rx="2" fill="#e24b7b"/>${star(0, 0, 13, '#ffd24a')}</g>`;
const ball = (x, y) => `<circle cx="${x}" cy="${y}" r="12" fill="#b8683a" ${LINE}/><circle cx="${x - 4}" cy="${y - 4}" r="3.5" fill="#f0b98a"/>`;
const rays = (x, y, from, to, count, colors) => Array.from({ length: count }, (_, i) => {
  const a = (i * 2 * Math.PI) / count;
  const w = Math.PI / count / 1.6;
  const p = (angle, d) => `${(x + Math.cos(angle) * d).toFixed(1)} ${(y + Math.sin(angle) * d).toFixed(1)}`;
  return `<path d="M${p(a, from)}L${p(a - w, to)}L${p(a + w, to)}z" fill="${colors[i % colors.length]}"/>`;
}).join('');
const umbrella = (x, y, r) => {
  const top = y - r * 0.78;
  const edge = [-1, -0.62, -0.22, 0.22, 0.62, 1].map((k) => x + k * r);
  const panels = edge.slice(1).map((right, i) => {
    const left = edge[i];
    const bend = (at) => `${(x + (at - x) * 0.92).toFixed(1)} ${(top + r * 0.16).toFixed(1)}`;
    return `<path d="M${x} ${top}Q${bend(left)} ${left} ${y}Q${(left + right) / 2} ${y - 13} ${right} ${y}Q${bend(right)} ${x} ${top}z" fill="${i % 2 ? '#fffdf8' : '#2f9c8f'}" ${LINE}/>`;
  });
  return `<path d="M${x} ${top}v${r * 1.5}" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M${x} ${top}v${r * 1.5}" stroke="#c98a4b" stroke-width="5" stroke-linecap="round"/>${panels.join('')}<circle cx="${x}" cy="${top - 4}" r="6" fill="#ffd24a" ${LINE}/>`;
};
const burst = (x, y, r, color) => `<g stroke="${color}" stroke-width="4" stroke-linecap="round">${Array.from({ length: 10 }, (_, i) => `<path d="M${x + r * 0.35} ${y}H${x + r}" transform="rotate(${i * 36} ${x} ${y})"/>`).join('')}</g><circle cx="${x}" cy="${y}" r="${r * 0.16}" fill="${color}"/>`;
const bulbs = (y, colors) => `<path d="M0 ${y}Q56 ${y + 26} 112 ${y}T224 ${y}" fill="none" stroke="${INK}" stroke-width="2.5"/>${[14, 42, 70, 98, 126, 154, 182, 210].map((x, i) => `<circle cx="${x}" cy="${y + (i < 4 ? 11 : -4) + (i % 4 === 1 || i % 4 === 2 ? (i < 4 ? 3 : -6) : 0)}" r="5.5" fill="${colors[i % colors.length]}" stroke="${INK}" stroke-width="2"/>`).join('')}`;

const floor = (color) => `<path d="M0 206h224v34H0z" fill="${color}"/>`;

export const CARDS = {
  peek: ['ส่องไฟฉาย', 'แอบดู 2 ใบบนสุด แล้วลงไพ่อื่นได้อีก 1 ใบ',
    `<path d="M0 0h224v240H0z" fill="#1d3f55"/>${star(28, 26, 6, '#ffe08a')}${star(120, 22, 5, '#ffe08a')}${star(74, 46, 4, '#fffdf8')}<path d="M0 212h224v28H0z" fill="#122c3c"/>
<path d="M116 126 224 44v180z" fill="#ffe08a"/><path d="M116 126 224 76v112z" fill="#fff3c4"/>${back(166, 138, -10)}${back(198, 144, 10)}
${rat({ at: [62, 170], fur: '#a9b4c2', eyes: 'sly', right: [34, -26], cap: hat('cone', '#f27ba5'), tail: -1 })}
<g transform="translate(104 136) rotate(-12)"><path d="M-20-8H4L16-17V17L4 8h-24z" fill="#e5472f" ${LINE}/><path d="M16-17v34" stroke="#fffdf8" stroke-width="5" stroke-linecap="round"/><path d="M-12-2h9" stroke="#ffd24a" stroke-width="5" stroke-linecap="round"/></g>`, '#ffe08a'],
  swap: ['สลับลัง', 'สลับที่ไพ่ 2 ใบบนสุด โดยไม่เห็นหน้าไพ่',
    `<path d="M0 0h224v240H0z" fill="#a9e0d2"/><circle cx="112" cy="124" r="96" fill="#c9eee4"/>${floor('#2f9c8f')}
<g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="${INK}" stroke-width="15"><path d="M52 58Q112 8 168 46M170 20v28h-28"/></g><g stroke="#ffd24a" stroke-width="8"><path d="M52 58Q112 8 168 46M170 20v28h-28"/></g></g>
${rat({ at: [112, 180], fur: '#c58f62', eyes: 'happy', left: [-58, -28], right: [58, -28], cap: '' })}${box(42, 118, '#f27ba5', -9)}${box(182, 118, '#8fb7ff', 9)}${paw(56, 150)}${paw(168, 150)}`, '#a9e0d2'],
  shortcut: ['มุดใต้ถุน', 'ตานี้จั่วจากล่างสุดแทนบนสุด',
    `<path d="M0 0h224v240H0z" fill="#c9d2f5"/><path d="M0 104h224v110H0z" fill="#5b659f"/><g ${LINE}><path d="M34 54h156v36H34z" fill="#f4dfb8"/><path d="M92 58h40v32H92z" fill="#8a4b3a"/><path d="M8 58 112 6l104 52z" fill="#e5472f"/><path d="M6 86h212v18H6z" fill="#c98a4b"/><path d="M20 104h16v108H20zM188 104h16v108h-16z" fill="#c98a4b"/></g>
<path d="M50 32 112 58l62-26" fill="none" stroke="#fffdf8" stroke-width="3" opacity=".6"/>${floor('#8fae5d')}${back(172, 194, 82)}${back(174, 184, 94)}${crawler(94, 170, '#ece3d6')}`, '#c9d2f5'],
  reverse: ['หมุนชิงช้ากลับ', 'กลับทิศ และหนูตัวถัดไปเวียนหัว ลงไพ่ไม่ได้ 1 ตา',
    `<path d="M0 0h224v240H0z" fill="#f9bfd3"/>${floor('#e24b7b')}<g stroke="${INK}" stroke-width="9" stroke-linecap="round"><path d="M112 88 40 212M112 88l72 124"/></g><g stroke="#fffdf8" stroke-width="5">${[0, 45, 90, 135].map((a) => `<path d="M36 88h152" transform="rotate(${a} 112 88)"/>`).join('')}</g><circle cx="112" cy="88" r="76" fill="none" stroke="${INK}" stroke-width="13"/><circle cx="112" cy="88" r="76" fill="none" stroke="#e5472f" stroke-width="7"/>
${[[112, 14, '#ffd24a'], [187, 88, '#5cc7b0'], [37, 88, '#8fb7ff'], [59, 35, '#fffdf8'], [165, 35, '#c6e36b']].map(([x, y, c]) => `<rect x="${x - 15}" y="${y - 10}" width="30" height="26" rx="6" fill="${c}" ${LINE}/>`).join('')}
${rat({ at: [112, 186], size: 0.95, fur: '#8d86ad', eyes: 'dizzy', mouth: 'wobble', left: [-38, 10], right: [38, 10] })}<ellipse cx="112" cy="98" rx="50" ry="12" fill="none" stroke="#fffdf8" stroke-width="3" stroke-dasharray="7 7"/><g ${LINE}>${star(64, 98, 13, '#ffd24a')}${star(112, 88, 13, '#ffd24a')}${star(160, 98, 13, '#ffd24a')}</g>`, '#f9bfd3'],
  recall: ['ชนถาดหก', 'เลือกหนู 1 ตัว สุ่มทิ้งไพ่ในมือเขา 1 ใบ',
    `<path d="M0 0h224v240H0z" fill="#ffc7a1"/><circle cx="116" cy="70" r="74" fill="#ffdcc0"/>${floor('#f0683c')}${rat({ at: [54, 182], size: 0.9, turn: 10, fur: '#d9b04f', eyes: 'happy', mouth: 'open', left: [-34, 10], right: [56, -12], cap: hat('bucket', '#5cc7b0'), tail: -1 })}${rat({ at: [168, 184], size: 0.9, turn: 9, fur: '#a9735f', eyes: 'shock', mouth: 'open', left: [-42, -58], right: [38, -62] })}
<path d="M104 118l-8-14M96 128l-16-4" stroke="#e5472f" stroke-width="6" stroke-linecap="round"/><g transform="translate(146 74) rotate(-20)"><ellipse rx="50" ry="13" fill="#c9d3da" ${LINE}/><ellipse cy="-2" rx="37" ry="7" fill="#eef3f5"/></g>${ball(100, 44)}${ball(134, 26)}${ball(172, 24)}${ball(204, 48)}${back(54, 44, -22)}`, '#ffc7a1'],
  cheese: ['ปาชีส', 'ปาชีสล่อหนู 1 ตัว มันวิ่งไปกินแล้วทำไพ่หล่นหมดมือ เหลือแค่ร่ม',
    `<path d="M0 0h224v240H0z" fill="#8fd0ea"/><circle cx="176" cy="52" r="70" fill="#b9e4f5"/>${floor('#8fae5d')}<g stroke="#fffdf8" stroke-width="6" stroke-linecap="round"><path d="M8 146h26M2 166h22M10 186h18"/></g>
${back(28, 48, -28)}${back(76, 30, 14)}${back(52, 96, 40)}${back(112, 70, -12)}
<g transform="translate(182 168)"><path d="M-36 22V-8L30-38V22z" fill="#ffd24a" ${LINE}/><path d="M-36-8 30-38 34-26-36 2z" fill="#ffe99a" ${LINE}/><g fill="#e8a92c" stroke="${INK}" stroke-width="2"><circle cx="-16" cy="12" r="6"/><circle cx="10" cy="4" r="8"/><circle cx="18" cy="-16" r="5"/></g></g>${star(204, 104, 9, '#fffdf8')}${star(160, 112, 7, '#fffdf8')}
${rat({ at: [92, 180], size: 0.94, turn: 16, fur: '#d9b04f', eyes: 'happy', mouth: 'open', left: [40, -14], right: [58, -22], tail: -1 })}`, '#8fd0ea'],
  gulp: ['หนูจั่วการ์ด', 'เลือกหนู 1 ตัว ตาหน้ามันต้องจั่ว 3 ใบรวด',
    `<path d="M0 0h224v240H0z" fill="#c6b5ee"/>${rays(112, 70, 0, 240, 14, ['#d6c9f5', '#b8a4e8'])}${floor('#7a5fc0')}
${rat({ at: [112, 188], fur: '#a9b4c2', eyes: 'shock', mouth: 'open', left: [-58, -34], right: [58, -34] })}
<g transform="translate(52 66) scale(1.35)">${back(0, 0, -20)}</g><g transform="translate(112 48) scale(1.35)">${back(0, 0, 3)}</g><g transform="translate(172 66) scale(1.35)">${back(0, 0, 21)}</g>
<g stroke="${INK}" stroke-width="5" stroke-linecap="round"><path d="M24 14v16M84 4v8M140 4v8M200 14v16"/></g>`, '#c6b5ee'],
  shield: ['ร่มกันพลุ', 'ใช้ตอนจั่วโดนพลุแตกเพื่อรอด 1 ครั้ง พลุกลับเข้ากองแล้วสับใหม่',
    `<path d="M0 0h224v240H0z" fill="#1d5a63"/><circle cx="112" cy="150" r="104" fill="#2b7a7d"/>${burst(30, 34, 24, '#ffd24a')}${burst(194, 30, 26, '#f27ba5')}${burst(112, 14, 18, '#fffdf8')}${star(16, 82, 7, '#ffd24a')}${star(208, 84, 7, '#f27ba5')}${floor('#5cc7b0')}
${umbrella(112, 114, 92)}${rat({ at: [112, 194], size: 0.86, fur: '#b8c2cf', eyes: 'happy', left: [-34, 8], right: [2, 2] })}`, '#5cc7b0'],
  boom: ['พลุแตก', 'ใช้ร่มกันพลุเพื่อรอด ถ้าไม่มีร่มจะถูกยิงขึ้นฟ้าและตกรอบ',
    `<path d="M0 0h224v240H0z" fill="#3a1030"/>${rays(112, 116, 10, 200, 16, ['#e5472f', '#f0883c'])}<g ${LINE}><polygon points="${Array.from({ length: 28 }, (_, i) => { const a = (i * Math.PI) / 14; const d = i % 2 ? 68 : 104; return `${(112 + Math.cos(a) * d).toFixed(1)},${(116 + Math.sin(a) * d).toFixed(1)}`; }).join(' ')}" fill="#ffd24a"/></g><polygon points="${Array.from({ length: 24 }, (_, i) => { const a = (i * Math.PI) / 12; const d = i % 2 ? 52 : 76; return `${(112 + Math.cos(a) * d).toFixed(1)},${(116 + Math.sin(a) * d).toFixed(1)}`; }).join(' ')}" fill="#fffdf8"/>
${burst(28, 30, 24, '#fffdf8')}${burst(198, 32, 22, '#ffd24a')}${burst(24, 206, 20, '#ffd24a')}${burst(202, 208, 22, '#fffdf8')}${rat({ at: [112, 146], turn: -12, fur: '#d9b04f', eyes: 'shock', mouth: 'open', left: [-56, -36], right: [56, -40] })}`, '#e5472f'],
};
// Cards played on another rat
export const NEEDS_TARGET = ['recall', 'cheese', 'gulp'];
export const PICTURE_BOX = '0 0 224 240';
