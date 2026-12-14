import { W, MAXVX, rand, clamp, wrap, wrapDx, skinById } from './config.js';
import { save, runtime, activeMap } from './state.js';
import { tilt } from './tilt.js';

export const cv = document.getElementById('game');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let ctx = cv.getContext('2d');

const SKIES = [
  [0,     [255,150,196],  [255,226,232]],
  [3000,  [190,140,226],  [255,196,190]],
  [7000,  [236,104,150],  [255,176,122]],
  [12000, [52,32,104],    [150,72,148]],
  [18000, [14,6,36],      [52,22,82]],
];

/* A map's theme wins; the classic map falls back to the cat's own (both in config.js). */
const getTheme = (map = activeMap()) => map.theme || skinById(save.skin).theme;

function tintRgb(rgb, delta){
  return rgb.map((v, i) => clamp(Math.round(v + delta[i]), 0, 255));
}

let cachedGrad = null, cachedTheme = null, cachedAlt = -1;
function getSkyGradient(h, H){
  const altRounded = Math.round(h / 50) * 50;
  const theme = getTheme();
  if (cachedGrad && cachedAlt === altRounded && cachedTheme === theme && cachedGrad.height === H) {
    return cachedGrad.grad;
  }

  let i = 0;
  while (i < SKIES.length - 2 && h > SKIES[i + 1][0]) i++;
  const a = SKIES[i], b = SKIES[i + 1], k = clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
  const delta = theme.tint;
  const mix = n => {
    const base = a[n].map((v, j) => v + (b[n][j] - v) * k);
    return `rgb(${tintRgb(base, delta).join(',')})`;
  };

  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, mix(1)); g.addColorStop(1, mix(2));

  cachedGrad = { grad: g, height: H };
  cachedAlt = altRounded;
  cachedTheme = theme;
  return g;
}

let seedR = 7;
const srand = () => (seedR = (seedR * 16807) % 2147483647) / 2147483647;
const STARS = Array.from({ length: 90 }, () => ({ x: srand() * W, y: srand() * 1000, r: srand() * 1.4 + .5, f: srand() * 6 }));
const CLOUDS = Array.from({ length: 9 }, (_, i) => ({ x: srand() * W, y: i * 130 + srand() * 60, s: .5 + srand() * .8, v: 4 + srand() * 10 }));

function puffShape(x, y, s){
  ctx.beginPath();
  ctx.ellipse(x, y, 46 * s, 17 * s, 0, 0, 7);
  ctx.ellipse(x - 17 * s, y - 10 * s, 21 * s, 18 * s, 0, 0, 7);
  ctx.ellipse(x + 13 * s, y - 15 * s, 26 * s, 23 * s, 0, 0, 7);
  ctx.fill();
}

function hills(baseY, amp, color, freq, phase){
  const H = runtime.H;
  if (baseY - amp * 2 > H) return;
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.moveTo(0, H + 400);
  for (let x = 0; x <= W + 10; x += 10)
    ctx.lineTo(x, baseY - amp * (Math.sin(x * freq + phase) + .5 * Math.sin(x * freq * 2.3 + phase * 2)));
  ctx.lineTo(W + 10, H + 400); ctx.fill();
}

function rooftops(alt){
  const H = runtime.H;
  const a = clamp((alt - 2200) / 900, 0, 1) * clamp((7600 - alt) / 900, 0, 1);
  if (!a) return;
  ctx.globalAlpha = a;
  const base = H - 170 + (alt - 3000) * .03;
  for (let i = 0; i < 8; i++) {
    const x = i * 58 - 10, top = base + (i * 47 % 90);
    ctx.fillStyle = i % 2 ? '#8b4f8f' : '#733d7d';
    ctx.fillRect(x, top, 56, H - top + 10);
    ctx.beginPath(); ctx.moveTo(x - 3, top); ctx.lineTo(x + 28, top - 22); ctx.lineTo(x + 59, top); ctx.fill();
    ctx.fillRect(x + 38, top - 28, 8, 22);
    ctx.fillStyle = '#ffd98a';
    for (let k = 0; k < 4; k++) if ((i + k) % 3) ctx.fillRect(x + 11 + (k % 2) * 22, top + 14 + Math.floor(k / 2) * 26, 10, 12);
  }
  ctx.globalAlpha = 1;
}

function fireflies(alt){
  const G = runtime.G, H = runtime.H;
  const a = clamp((alt - 11400) / 800, 0, 1) * clamp((18600 - alt) / 800, 0, 1);
  if (!a) return;
  for (let i = 0; i < 16; i++) {
    const s = STARS[i], x = s.x + Math.sin(G.time * .7 + s.f) * 26, y = (s.y * 1.7 % H) + Math.cos(G.time + s.f * 2) * 18;
    ctx.globalAlpha = a * (.35 + .35 * Math.sin(G.time * 3 + s.f));
    circle(x, y, 5, 'rgba(232,255,138,.35)'); circle(x, y, 1.8, '#f4ffb8');
  }
  ctx.globalAlpha = 1;
}

function drawBackground(){
  const G = runtime.G, H = runtime.H;
  const alt = Math.max(0, -(G.camY + H * 0.78));

  ctx.fillStyle = getSkyGradient(alt, H);
  ctx.fillRect(0, 0, W, H);

  const night = clamp((alt - 8500) / 3500, 0, 1);
  if (night > 0) {
    ctx.fillStyle = '#fff';
    for (const s of STARS) {
      ctx.globalAlpha = night * (.55 + .45 * Math.sin(G.time * 2 + s.f));
      ctx.beginPath(); ctx.arc(s.x, ((s.y + alt * .05) % 1000) * H / 1000, s.r, 0, 7); ctx.fill();
    }
    const py = -90 + (alt - 16500) * .045;
    if (py > -90 && py < H + 90) {
      ctx.globalAlpha = night;
      circle(95, py, 40, '#ff77b0');
      ctx.strokeStyle = '#ffc4dc'; ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(95 + i * 9, py - 34, 48, Math.PI * .28, Math.PI * .72); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(125, py + 26); ctx.bezierCurveTo(165, py + 60, 120, py + 70, 170, py + 88); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const sy = 110 + Math.min(alt * .012, 90);
  ctx.fillStyle = night > .5 ? 'rgba(235,240,255,.14)' : 'rgba(255,240,180,.28)';
  ctx.beginPath(); ctx.arc(332, sy, 52, 0, 7); ctx.fill();
  ctx.fillStyle = night > .5 ? '#ffeaf4' : '#fff3c4';
  ctx.beginPath(); ctx.arc(332, sy, 32, 0, 7); ctx.fill();
  for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(332 + k * 30, sy - 10); ctx.lineTo(332 + k * 29, sy - 43); ctx.lineTo(332 + k * 8, sy - 30); ctx.fill(); }
  ctx.strokeStyle = 'rgba(160,70,120,.65)'; ctx.lineWidth = 2.5;
  for (const k of [-1, 1]) { ctx.beginPath(); ctx.arc(332 + k * 12, sy - 4, 5, .2, Math.PI - .2); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(329, sy + 9, 3, 0, Math.PI); ctx.arc(335, sy + 9, 3, 0, Math.PI); ctx.stroke();

  ctx.fillStyle = '#fff';
  const span = 9 * 130;
  for (const c of CLOUDS) {
    const x = ((c.x + G.time * c.v) % (W + 140)) - 70;
    const y = ((c.y + alt * .18 * c.s) % span) - 100;
    ctx.globalAlpha = (.14 + .18 * c.s) * (1 - night * .8);
    puffShape(x, y, c.s);
  }
  ctx.globalAlpha = 1;
  const theme = getTheme();
  if (theme.motes) {
    for (let i = 0; i < 14; i++) {
      const s = STARS[i + 20];
      const mx = wrap(s.x + Math.sin(G.time * .6 + s.f) * 22);
      const my = ((s.y * 1.3 + alt * .12 + G.time * (theme.motes === 'bubbles' ? -18 : 10)) % H + H) % H;
      ctx.globalAlpha = 0.22 + 0.14 * Math.sin(G.time * 2.5 + s.f);
      if (theme.motes === 'stars') {
        sparkle(mx, my, 4.5, theme.accent);
      } else if (theme.motes === 'bubbles') {
        ctx.strokeStyle = theme.accent; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(mx, my, 4.5, 0, 7); ctx.stroke();
      } else if (theme.motes === 'petals' || theme.motes === 'leaves') {
        ctx.save(); ctx.translate(mx, my); ctx.rotate(G.time + s.f);
        ctx.fillStyle = theme.accent; ctx.beginPath(); ctx.ellipse(0, 0, 4.5, 2.2, 0, 0, 7); ctx.fill();
        ctx.restore();
      } else {
        circle(mx, my, 2.4, theme.accent);
      }
    }
    ctx.globalAlpha = 1;
  }
  rooftops(alt);
  fireflies(alt);
  hills(H - 150 + alt * .22, 45, theme.hills[0], .012, 1);
  hills(H - 90 + alt * .35, 32, theme.hills[1], .017, 4);
  hills(H - 30 + alt * .55, 24, theme.hills[2], .023, 2);
}

function rr(x, y, w, h, r, fill){
  ctx.fillStyle = fill; ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.fill();
}

function circle(x, y, r, fill){ ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }

function paw(x, y, r, fill){
  circle(x, y + r * .5, r, fill);
  for (const [dx, dy] of [[-1.1, -.55], [-.4, -1.15], [.4, -1.15], [1.1, -.55]]) circle(x + dx * r, y + dy * r + r * .5, r * .42, fill);
}

function drawPlat(q, map){
  const G = runtime.G;
  const y = q.y - G.camY + q.dip, x = q.x, w = q.w;
  if (q.type === 'grass') {
    const c = map.plat.grass;
    rr(x, y + 2, w, 15, 7, c.base); rr(x, y, w, 11, 5, c.top);
    for (let i = 8; i < w - 4; i += 12) circle(x + i, y + 8, 4, c.top);
    rr(x + 4, y + 1.5, w - 8, 3, 1.5, c.trim);
    paw(x + w / 2, y + 9, 3, c.paw);
  } else if (q.type === 'mover') {
    const c = map.plat.mover;
    const d = q.vx < 0 ? -1 : 1, cx = x + w / 2;
    ctx.save(); ctx.translate(cx, y + 7); ctx.scale(d, 1);
    ctx.fillStyle = c.base; ctx.beginPath(); ctx.moveTo(-w / 2 + 14, 0); ctx.lineTo(-w / 2 - 2, -9); ctx.lineTo(-w / 2 - 2, 10); ctx.fill();
    rr(-w / 2 + 8, -7, w - 8, 15, 7.5, c.top); rr(-w / 2 + 14, -5, w - 24, 3, 1.5, c.trim);
    circle(w / 2 - 10, -1, 3.5, c.eye); circle(w / 2 - 9, -1, 1.8, c.pupil);
    ctx.restore();
  } else if (q.type === 'plank') {
    const c = map.plat.plank;
    // Wobble while waiting to break — the "anticipation" the player sees.
    const wobble = q.wobble > 0 ? Math.sin(q.wobble * 90) * 0.14 : 0;
    const parts = q.dead ? [[x - 4, -.25], [x + w / 2 + 4, .25]] : [[x, 0], [x + w / 2, 0]];
    for (const [px, a] of parts) {
      ctx.save(); ctx.translate(px + w / 4, y + 6); ctx.rotate(a + wobble);
      rr(-w / 4, -6, w / 2, 13, 2, c.top); rr(-w / 4, 3, w / 2, 4, 1, c.base);
      ctx.restore();
    }
    if (!q.dead) {
      rr(x + w / 2 - 7, y, 14, 9, 1, c.trim);
      ctx.strokeStyle = c.crack; ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(x + w / 2 - 3, y); ctx.lineTo(x + w / 2 + 3, y + 5); ctx.lineTo(x + w / 2 - 2, y + 13);
      ctx.stroke();
    }
  } else if (q.type === 'golden') {
    const c = map.plat.golden;
    rr(x, y + 2, w, 15, 7, c.base);
    rr(x, y, w, 11, 5, c.top);
    rr(x + 4, y + 1.5, w - 8, 3, 1.5, c.trim);
    for (let i = 8; i < w - 4; i += 12) {
      circle(x + i, y + 8, 4, c.top);
      sparkle(x + i, y + 8, 6, c.glint);
    }
    paw(x + w / 2, y + 9, 3, c.paw);
  } else if (!q.dead) {
    const c = map.plat.cloud;
    rr(x - 2, y - 2, w + 4, 18, 9, c.base); rr(x, y, w, 14, 7, c.top);
    for (let i = 14; i < w - 8; i += 16) circle(x + i, y + 7, 2.5, c.trim);
  }
  if (q.spring) {
    const c = map.plat.spring;
    const ext = q.sprung > 0 ? 22 : 9, cx = x + w / 2;
    ctx.strokeStyle = c.trim; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 6, y);
    for (let i = 1; i <= 4; i++) ctx.lineTo(cx + (i % 2 ? 6 : -6), y - ext * i / 4);
    ctx.stroke();
    drawYarn(cx, y - ext - 7, 9, c.base, c.top);
  }
}

function drawYarn(x, y, r, base = '#ff3d8b', thread = '#ffd0e4'){
  circle(x, y, r, base);
  ctx.strokeStyle = thread; ctx.lineWidth = 1.5;
  for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(x + i * r * .5, y - r * .9, r * 1.2, Math.PI * .3, Math.PI * .7); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(x + r * .6, y + r * .7); ctx.quadraticCurveTo(x + r * 1.6, y + r, x + r * 1.4, y + r * 1.7); ctx.stroke();
}

function drawFish(x, y, rot){
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.fillStyle = '#ffd35c'; ctx.strokeStyle = '#b86a12'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(-6, 0); ctx.lineTo(-15, -8); ctx.lineTo(-15, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(2, 0, 11, 7.5, 0, 0, 7); ctx.fill(); ctx.stroke();
  circle(7, -2, 1.8, '#5a1f4c');
  ctx.restore();
}

function drawButterfly(x, y, t, size = 1){
  const flap = .35 + .65 * Math.abs(Math.cos(t));
  ctx.save(); ctx.translate(x, y); ctx.scale(size, size);
  ctx.strokeStyle = '#5a1f4c'; ctx.lineWidth = 2;
  for (const k of [-1, 1]) {
    ctx.fillStyle = '#b77bff'; ctx.beginPath(); ctx.ellipse(k * 10 * flap, -5, 11 * flap, 9, k * .5, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd35c'; ctx.beginPath(); ctx.ellipse(k * 7 * flap, 7, 7 * flap, 6, -k * .4, 0, 7); ctx.fill(); ctx.stroke();
  }
  rr(-2.5, -9, 5, 20, 2.5, '#5a1f4c');
  ctx.restore();
}

function drawCrate(x, y, s){
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  rr(-17, -15, 34, 30, 5, '#7a4a20'); rr(-14, -12, 28, 24, 3, '#d99a4e');
  rr(-17, -5, 34, 5, 1, '#ffd35c'); rr(-4, -15, 8, 30, 1, '#ffd35c');
  paw(0, -4, 3, '#7a4a20');
  ctx.restore();
}

function drawItemAt(it, x, y){
  if (it.type === 'crate') {
    circle(x, y, 26 + Math.sin(it.t * 5) * 3, 'rgba(255,230,120,.4)');
    drawCrate(x, y, 1);
    for (let i = 0; i < 3; i++) { const a = it.t * 2 + i * 2.1; circle(x + Math.cos(a) * 27, y + Math.sin(a) * 22, 2.2, '#fff'); }
  } else if (it.type === 'glow') {
    const gx = x + Math.sin(it.t * 2) * 4;
    circle(gx, y, 12 + Math.sin(it.t * 6) * 2, 'rgba(232,255,138,.3)'); circle(gx, y, 4.5, '#f4ffb8');
  } else if (it.type === 'star') {
    drawFish(x, y, Math.sin(it.t * 2) * .25);
  } else if (it.type === 'seed') {
    drawButterfly(x, y, it.t * 7);
  } else {
    drawBubble(x, y, 15);
  }
}

function drawItem(it){
  const y = it.y - runtime.G.camY + Math.sin(it.t * 4) * 3;
  drawItemAt(it, it.x, y);
  if (it.x < 32) drawItemAt(it, it.x + W, y);
  if (it.x > W - 32) drawItemAt(it, it.x - W, y);
}

function drawBubble(x, y, r){
  circle(x, y, r, 'rgba(255,210,238,.3)');
  ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke();
  circle(x - r * .38, y - r * .42, r * .16, '#fff');
}

function drawRock(f, c){
  ctx.rotate(f.t * .9);
  ctx.fillStyle = c.body; ctx.strokeStyle = c.dark; ctx.lineWidth = 3; ctx.beginPath();
  [23, 19, 24, 17, 22, 25, 18, 21].forEach((r, i) => ctx[i ? 'lineTo' : 'moveTo'](Math.cos(i * .785) * r, Math.sin(i * .785) * r));
  ctx.closePath(); ctx.fill(); ctx.stroke();
  circle(-7, -5, 5, c.accent); circle(8, 7, 3.5, c.accent); circle(9, -9, 2.5, c.accent);
}

function drawFoe(f, map){
  const x = f.x, y = f.y - runtime.G.camY;
  for (const ox of [-W, 0, W]) {
    if (x + ox < -30 || x + ox > W + 30) continue;
    ctx.save(); ctx.translate(x + ox, y); if (f.dead) ctx.scale(1, -1);
    if (f.type === 'rock') { drawRock(f, map.foe.rock); ctx.restore(); continue; }
    const c = f.type === 'drop' ? map.foe.drop : map.foe.cuke;
    ctx.rotate(f.type === 'drop' ? Math.PI / 2 * (f.dead ? 1 : 0) + Math.sin(f.t * 14) * .12 : Math.sin(f.t * 3) * .16);
    rr(-27, -17, 54, 34, 17, c.dark); rr(-24, -14, 48, 28, 14, c.body);
    rr(-16, -11, 30, 4, 2, c.accent);
    for (const [dx, dy] of [[-17, 6], [-8, 10], [15, 7], [19, -4], [-20, -3]]) circle(dx, dy, 1.6, c.dark);
    circle(-7, -1, 5, c.eye); circle(7, -1, 5, c.eye); circle(-6, 0, 2.4, c.pupil); circle(6, 0, 2.4, c.pupil);
    ctx.strokeStyle = c.pupil; ctx.lineWidth = 2.5; ctx.beginPath();
    ctx.moveTo(-13, -9); ctx.lineTo(-3, -5); ctx.moveTo(13, -9); ctx.lineTo(3, -5); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 11, 4, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    if (f.type === 'ufo') {
      const u = map.foe.ufo;
      ctx.fillStyle = u.body; ctx.strokeStyle = u.dark; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 16, 36, 10, 0, 0, 7); ctx.fill(); ctx.stroke();
      for (let i = -2; i <= 2; i++) circle(i * 13, 17, 2.6, (Math.floor(f.t * 6) + i) % 2 ? u.eye : u.accent);
      if (f.hp > 1) { ctx.strokeStyle = u.shield; ctx.beginPath(); ctx.arc(0, 2, 34, Math.PI, Math.PI * 2); ctx.stroke(); }
    }
    ctx.restore();
  }
}

function shape(points, fill, stroke, lw = 2){
  ctx.beginPath();
  points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x, y));
  ctx.closePath();
  ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}

function sparkle(x, y, r, fill){
  shape([[x, y - r], [x + r * .3, y - r * .3], [x + r, y], [x + r * .3, y + r * .3], [x, y + r], [x - r * .3, y + r * .3], [x - r, y], [x - r * .3, y - r * .3]], fill);
}

function drawCoat(skin){
  const G = runtime.G, e = skin.extra;
  if (e === 'berry') for (const [x, y] of [[-15, -29], [15, -29], [-6, -35], [6, -35], [-17, -10], [17, -10], [0, -30]]) circle(x, y, 1.4, '#ffe680');
  if (e === 'tiger') {
    for (const k of [-1, 1]) {
      shape([[k * 22, -26], [k * 12, -23], [k * 22, -21]], '#4a2210');
      shape([[k * 21, -12], [k * 13, -10], [k * 18, -7]], '#4a2210');
      shape([[k * 9, -38], [k * 5, -31], [k * 4, -39]], '#4a2210');
    }
    shape([[-3, -40], [0, -30], [3, -40]], '#4a2210');
  }
  if (e === 'bee') for (const y of [-38, -31]) rr(-13, y, 26, 4, 2, '#3a2a20');
  if (e === 'galaxy') {
    for (const [x, y, r] of [[-14, -31, 4], [12, -34, 3], [3, -30, 2.5], [-18, -13, 2.5], [17, -9, 3.5], [0, -6, 2]])
      sparkle(x, y, r * (.75 + .25 * Math.sin(G.time * 4 + x)), '#fff6b0');
  }
  if (e === 'frog') { ctx.fillStyle = '#7ccf5a'; ctx.beginPath(); ctx.ellipse(0, -22, 22, 18, 0, Math.PI, Math.PI * 2); ctx.fill(); }
}

function drawOutfit(skin){
  const G = runtime.G, e = skin.extra, line = skin.line;
  if (e === 'berry') {
    for (const k of [-1, 0, 1]) shape([[k * 3, -38], [k * 16, -43 - (k ? 0 : 8)], [k * 7 + (k ? 0 : 6), -36]], '#4fae45', '#1f5c2c', 1.5);
    rr(-1.5, -52, 3, 10, 1.5, '#1f5c2c');
  }
  if (e === 'bee') for (const k of [-1, 1]) {
    ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(k * 6, -39); ctx.quadraticCurveTo(k * 6, -54, k * 13, -56 + Math.sin(G.time * 6) * 2); ctx.stroke();
    circle(k * 13, -56 + Math.sin(G.time * 6) * 2, 4, line);
  }
  if (e === 'frog') for (const k of [-1, 1]) {
    circle(k * 10, -42, 9, line); circle(k * 10, -42, 7.5, '#7ccf5a'); circle(k * 10, -43, 5, '#fff'); circle(k * 10, -43, 2.4, '#14240f');
  }
  if (e === 'wizard') {
    shape([[-19, -36], [3, -72], [13, -60], [8, -62], [19, -36]], '#5b3fc0', line);
    rr(-25, -39, 50, 8, 4, '#3f2a94'); rr(-17, -41, 34, 4, 2, '#ffd35c');
    sparkle(-5, -47, 5, '#ffd35c'); sparkle(6, -55, 3.5, '#fff'); sparkle(13, -60, 5, '#ffd35c');
  }
  if (e === 'pirate') {
    ctx.strokeStyle = '#1b1320'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-21, -31); ctx.lineTo(20, -17); ctx.stroke();
    circle(G.p.face * 2.5 + 9, -23.5, 6.5, '#1b1320');
    shape([[-28, -36], [-16, -52], [0, -46], [16, -52], [28, -36]], '#2b2233', '#1b1320');
    rr(-22, -40, 44, 4, 2, '#ffd35c'); circle(0, -45, 3.5, '#fff'); rr(-4, -42, 8, 2, 1, '#fff');
  }
  if (e === 'unicorn') {
    ['#ff6fae', '#ffd35c', '#7fe0c0', '#8fb8ff'].forEach((c, i) => circle(-12 - i * 4, -38 + i * 7, 6.5, c));
    shape([[-6, -38], [3, -64], [8, -38]], '#ffd35c', '#b86a12', 1.5);
    ctx.strokeStyle = '#b86a12'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (const y of [-44, -50, -56]) { ctx.moveTo(-3, y); ctx.lineTo(6, y - 3); }
    ctx.stroke();
  }
  if (e === 'galaxy') for (let i = 0; i < 3; i++) {
    const a = G.time * 2 + i * 2.1;
    sparkle(Math.cos(a) * 33, -24 + Math.sin(a) * 25, 4, i === 1 ? '#ff9ed8' : '#fff6b0');
  }
  if (e === 'king') {
    shape([[-17, -37], [-19, -56], [-9, -47], [0, -61], [9, -47], [19, -56], [17, -37]], '#ffd02e', '#8a5200');
    circle(0, -44, 3.5, '#ff3d6e'); circle(-10, -43, 2.3, '#4fc3ff'); circle(10, -43, 2.3, '#4fc3ff');
    for (const [x, y] of [[-19, -57], [0, -62], [19, -57]]) circle(x, y, 2.6, '#fff3b0');
  }
}

/* Look at the nearest fish or foe — cheap, makes the cat feel alive. */
function eyeTarget(G, p){
  if (p.x == null || p.y == null) return { lx: 0, ly: 0 };
  let bx = 0, by = 0, best = 200;
  for (const it of G.items) {
    if (it.got) continue;
    const dx = wrapDx(it.x, p.x), dy = it.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < best) { best = d; bx = dx; by = dy; }
  }
  for (const f of G.foes) {
    if (f.dead) continue;
    const dx = wrapDx(f.x, p.x), dy = f.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d < best) { best = d; bx = dx; by = dy; }
  }
  return { lx: clamp(bx / 20, -2, 2), ly: clamp(by / 20, -2, 2) };
}

export function drawPip(x, y){
  const G = runtime.G, p = G.p;
  const stretch = clamp(Math.abs(p.vy) / 4200, 0, .16);
  const sx = clamp(1 + p.squash - stretch * .6, .7, 1.4), sy = clamp(1 - p.squash + stretch, .65, 1.35);
  const skin = skinById(p.skin || save.skin);
  const { line, fur, patch: ginger, eye } = skin;
  const { lx, ly } = eyeTarget(G, p);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(p.hit ? p.spin : p.vx / MAXVX * .14);
  ctx.scale(sx, sy);
  if (skin.ultraRare) {
    ctx.fillStyle = 'rgba(255,95,208,.28)';
    for (const r of [34, 29]) { ctx.beginPath(); ctx.ellipse(0, -24, r, r, 0, 0, 7); ctx.fill(); }
  }
  if (p.fly > 0) for (const k of [-1, 1]) drawButterfly(k * 25, -28, G.time * 22, 1.25);
  if (skin.extra === 'bee') for (const k of [-1, 1]) {
    ctx.fillStyle = 'rgba(220,245,255,.85)'; ctx.strokeStyle = line; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(k * 27, -26 + Math.sin(G.time * 30) * 2, 13, 9, k * -.5, 0, 7); ctx.fill(); ctx.stroke();
  }

  // Tail wag speed scales with horizontal speed — alive when moving, lazy when idle.
  const wagSpeed = 5 + Math.abs(p.vx) / 60;
  const side = -p.face, wag = Math.sin(G.time * wagSpeed) * 4;
  ctx.lineCap = 'round';
  for (const [c, lw] of [[line, 10], [skin.tail || ginger, 6]]) {
    ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(side * 12, -8);
    ctx.quadraticCurveTo(side * 31, -5, side * 27 + wag, -24 - clamp(p.vy / 100, -6, 6)); ctx.stroke();
  }

  ctx.lineJoin = 'round';
  for (const k of [-1, 1]) {
    ctx.fillStyle = skin.ears || (skin.cap || k < 0 ? ginger : skin.patch2 || fur); ctx.strokeStyle = line; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(k * 21, -27); ctx.lineTo(k * 18, -49); ctx.lineTo(k * 4, -38); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ff8fbb'; ctx.beginPath(); ctx.moveTo(k * 17, -32); ctx.lineTo(k * 16, -43); ctx.lineTo(k * 9, -37); ctx.closePath(); ctx.fill();
  }

  ctx.fillStyle = fur; ctx.strokeStyle = line; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, -21, 23, 19, 0, 0, 7); ctx.fill(); ctx.stroke();
  if (!skin.extra) { ctx.fillStyle = ginger; ctx.beginPath(); ctx.ellipse(-10, -34, 10, 4.5, -.4, 0, 7); ctx.fill(); }
  drawCoat(skin);
  if (skin.patch2) { ctx.fillStyle = skin.patch2; ctx.beginPath(); ctx.ellipse(12, -31, 8, 5, .5, 0, 7); ctx.fill(); }
  if (skin.cap) {
    ctx.beginPath(); ctx.ellipse(0, -21, 22, 18, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fur; ctx.beginPath(); ctx.moveTo(-8, -20); ctx.lineTo(0, -38); ctx.lineTo(8, -20); ctx.fill();
  }

  // Eyes track the nearest fish/foe, plus a little forward bias in the facing direction.
  const look = p.face * 1.5 + lx, ly2 = ly;
  const blink = G.time % 3.4 > 3.28;
  for (const k of [-1, 1]) {
    const ex = k * 9 + look;
    if (skin.extra === 'panda') { ctx.fillStyle = ginger; ctx.beginPath(); ctx.ellipse(ex + k, -23, 8.5, 10, k * -.5, 0, 7); ctx.fill(); circle(ex, -24 + ly2, 6.2, '#fff'); }
    ctx.strokeStyle = skin.extra === 'panda' && (p.hit || blink || p.fly > 0) ? '#fff' : line; ctx.lineWidth = 2;
    if (p.hit) { ctx.beginPath(); ctx.moveTo(ex - 3, -27); ctx.lineTo(ex + 3, -21); ctx.moveTo(ex + 3, -27); ctx.lineTo(ex - 3, -21); ctx.stroke(); }
    else if (blink || p.fly > 0) { ctx.beginPath(); ctx.arc(ex, -22, 4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    else { ctx.fillStyle = eye; ctx.beginPath(); ctx.ellipse(ex, -24 + ly2, 4.6, 6, 0, 0, 7); ctx.fill(); circle(ex + 1.6 + lx * .3, -26.5 + ly2, 1.9, '#fff'); circle(ex - 1.6 + lx * .3, -21.5 + ly2, .9, '#fff'); }
    circle(k * 15 + look, -15, 3.8, 'rgba(255,95,160,.55)');
    ctx.strokeStyle = line; ctx.lineWidth = 1.3; ctx.beginPath();
    ctx.moveTo(k * 17 + look, -18); ctx.lineTo(k * 32, -21); ctx.moveTo(k * 17 + look, -14); ctx.lineTo(k * 31, -12); ctx.stroke();
  }

  ctx.fillStyle = '#ff5f9e'; ctx.beginPath(); ctx.moveTo(look - 3, -18); ctx.lineTo(look + 3, -18); ctx.lineTo(look, -14.5); ctx.fill();
  ctx.strokeStyle = line; ctx.lineWidth = 1.6; ctx.beginPath();
  if (p.hit) ctx.arc(look, -10, 2.8, 0, 7);
  else { ctx.arc(look - 3, -14, 3, 0, Math.PI * .9); ctx.moveTo(look + 5.85, -13.1); ctx.arc(look + 3, -14, 3, Math.PI * .1, Math.PI); }
  ctx.stroke();

  const tuck = p.vy < 0 ? -2 : 2;
  for (const k of [-1, 1]) { ctx.fillStyle = fur; ctx.strokeStyle = line; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(k * 10, -3 + tuck, 7, 5, 0, 0, 7); ctx.fill(); ctx.stroke(); }
  drawOutfit(skin);
  if (skin.helmet) {
    circle(0, -25, 33, 'rgba(200,230,255,.2)');
    ctx.strokeStyle = '#e8f2ff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -25, 33, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -25, 27, Math.PI * 1.15, Math.PI * 1.4); ctx.stroke();
  }
  ctx.restore();
  if (p.shield) drawBubble(x, y - 24, 36);
  if (p.shield > 1) drawBubble(x, y - 24, 42);
}

export function preview(id){
  const G = runtime.G;
  const c = document.createElement('canvas');
  c.width = c.height = 192;
  const main = ctx, state = G.p;
  ctx = c.getContext('2d');
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  G.p = { vy: 0, vx: 0, squash: 0, face: 1, fly: 0, shield: 0, hit: false, spin: 0, skin: id };
  const t = G.time; G.time = 1;
  drawPip(48, 83);
  ctx = main; G.p = state; G.time = t;
  return c;
}

/* A little postcard of a map: its sky, hills, one platform and one foe. */
export function previewMap(map){
  const G = runtime.G;
  const c = document.createElement('canvas');
  c.width = c.height = 192;
  const main = ctx, camY = G.camY;
  ctx = c.getContext('2d');
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  G.camY = 0;

  const theme = getTheme(map);
  const g = ctx.createLinearGradient(0, 0, 0, 96);
  g.addColorStop(0, `rgb(${tintRgb(SKIES[0][1], theme.tint).join(',')})`);
  g.addColorStop(1, `rgb(${tintRgb(SKIES[0][2], theme.tint).join(',')})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, 96, 96);
  hills(58, 9, theme.hills[0], .07, 1);
  hills(72, 7, theme.hills[1], .09, 4);
  hills(86, 5, theme.hills[2], .11, 2);
  drawFoe({ type: 'cuke', x: 58, y: 34, t: 0, hp: 1, dead: false }, map);
  drawPlat({ type: 'grass', x: 10, y: 70, w: 76, dip: 0, spring: false }, map);

  ctx = main; G.camY = camY;
  return c;
}

function outlined(str, x, y, size, align = 'left'){
  ctx.font = `700 ${size}px Fredoka, "Trebuchet MS", sans-serif`;
  ctx.textAlign = align; ctx.lineJoin = 'round';
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(90,31,76,.8)'; ctx.strokeText(str, x, y);
  ctx.fillStyle = '#fff4f8'; ctx.fillText(str, x, y);
}

function outlinedGrad(str, x, y, size, fill, align = 'left'){
  ctx.font = `700 ${size}px Fredoka, "Trebuchet MS", sans-serif`;
  ctx.textAlign = align; ctx.lineJoin = 'round';
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(90,31,76,.8)'; ctx.strokeText(str, x, y);
  ctx.fillStyle = fill; ctx.fillText(str, x, y);
}

function drawWeather(){
  const G = runtime.G, H = runtime.H, w = G.wind;
  const top = runtime.safeTop || 0;
  if (G.zone !== 2 || w.t > 1) return;
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.globalAlpha = w.t > 0 ? .3 : .6;
  for (let i = 0; i < 12; i++) {
    const x = wrap(i * 137 + w.dir * G.time * (w.t > 0 ? 90 : 420)), y = top + 90 + (i * 89) % (H - 160);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - w.dir * 34, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (w.t > 0) outlined(w.dir > 0 ? 'Wind  →' : '←  Wind', W / 2, top + 108, 20, 'center');
}

function drawToast(G, H){
  if (!G.toast) return;
  const top = runtime.safeTop || 0;
  // Toasts can start at different timer lengths (2.2 / 2.4 / 2.6), so derive
  // the entrance from "how long is left" rather than assuming a 2.4 start.
  const t = G.toast.t;
  const age = Math.max(0, 2.4 - t);
  const fade = clamp(t < 0.3 ? t / 0.3 : age / 0.2, 0, 1);
  const slide = age < 0.2 ? -22 * (1 - age / 0.2) : 0;
  ctx.globalAlpha = fade;
  const y = H * .24 + 64 + top + slide;
  ctx.font = '700 16px Fredoka, "Trebuchet MS", sans-serif';
  const tw = ctx.measureText(G.toast.str).width;
  const pillW = tw + 52;
  const pillX = W / 2 - pillW / 2;
  rr(pillX, y - 20, pillW, 30, 15, 'rgba(255,211,92,.96)');
  sparkle(pillX + 17, y - 5, 7, '#ff4f9a');
  outlined(G.toast.str, pillX + 34, y, 16, 'left');
  ctx.globalAlpha = 1;
}

function drawHud(){
  const G = runtime.G, H = runtime.H;
  const top = runtime.safeTop || 0;
  const bottom = runtime.safeBottom || 0;

  const scorePop = clamp(1 - (G.time - G.scorePopAt) / 0.2, 0, 1);
  const fishPop  = clamp(1 - (G.time - G.fishPopAt)  / 0.2, 0, 1);

  // Score with pop — shifted below the phone notification / status bar.
  ctx.save();
  ctx.translate(16, 40 + top);
  ctx.scale(1 + scorePop * 0.3, 1 + scorePop * 0.3);
  outlined(String(G.score), 0, 0, 32);
  ctx.restore();

  // Best line — shimmer when you're currently beating it
  if (G.score > runtime.best) {
    const pulse = 0.65 + 0.35 * Math.sin(G.time * 6);
    outlinedGrad('Best ' + G.score, 16, 62 + top, 15, `rgba(255, 211, 92, ${pulse})`);
  } else {
    outlined('Best ' + Math.max(runtime.best, G.score), 16, 62 + top, 15);
  }

  drawFish(28, 80 + top, 0);

  // Fish count with pop
  ctx.save();
  ctx.translate(48, 86 + top);
  ctx.scale(1 + fishPop * 0.3, 1 + fishPop * 0.3);
  outlined(String(G.fish), 0, 0, 17);
  ctx.restore();

  if (G.combo > 1) {
    ctx.font = '700 17px Fredoka, "Trebuchet MS", sans-serif';
    const x = 48 + ctx.measureText(String(G.fish)).width + 10;
    const age = 2.5 - G.comboTimer;
    ctx.save();
    ctx.translate(x, 86 + top);
    const pop = 1 + Math.max(0, .2 - age) * 2;
    ctx.scale(pop, pop);
    ctx.globalAlpha = clamp(G.comboTimer / .6, 0, 1);
    outlined('×' + G.combo, 0, 0, 18, 'left');
    ctx.restore();

    // Depleting combo timer bar
    const barW = 40, k = clamp(G.comboTimer / 2.5, 0, 1);
    ctx.fillStyle = 'rgba(90,31,76,.5)';
    ctx.fillRect(x, 94 + top, barW, 4);
    ctx.fillStyle = '#ffd35c';
    ctx.fillRect(x, 94 + top, barW * k, 4);
  }

  let hudY = 108 + top;
  if (G.lives > 0) {
    paw(24, hudY - 4, 5, '#fff4f8');
    outlined('×' + G.lives, 40, hudY + 4, 14);
    hudY += 26;
  }
  if (G.gotCrates) {
    drawCrate(24, hudY, .7);
    if (G.gotCrates > 1) outlined('×' + G.gotCrates, 40, hudY + 6, 14);
    hudY += 26;
  }
  if (G.magnet) {
    outlined('Magnet', 16, hudY + 4, 13);
    hudY += 20;
  }
  if (G.bouncy) {
    outlined('Super Springs', 16, hudY + 4, 13);
    hudY += 20;
  }
  if (G.p.postFlightBounce) {
    outlined('Box Bounce Ready', 16, hudY + 4, 13);
  }

  if (G.drop.warn > 0 && Math.floor(G.drop.warn * 10) % 2 === 0) {
    const wx = clamp(G.drop.x, 22, W - 22);
    circle(wx, 34 + top, 15, '#ff3d8b');
    outlined('!', wx, 41 + top, 20, 'center');
  }

  if (G.banner) {
    ctx.globalAlpha = clamp(G.banner.t, 0, 1);
    outlined(G.banner.name, W / 2, H * .24 + top, 36, 'center');
    outlined(G.banner.line, W / 2, H * .24 + 28 + top, 16, 'center');
    outlined(G.banner.reward, W / 2, H * .24 + 98 + top, 26, 'center');
    ctx.globalAlpha = 1;
  }
  drawToast(G, H);

  if (tilt.on && runtime.mode === 'play') {
    rr(W / 2 - 60, H - bottom - 22, 120, 8, 4, 'rgba(90,31,76,.45)');
    circle(W / 2 + tilt.value * 54, H - bottom - 18, 7, '#fff4f8');
    if (G.time < 3) outlined('Tilt to steer, tap for yarn', W / 2, H - bottom - 40, 18, 'center');
  }
}

export function render(){
  const G = runtime.G, H = runtime.H;
  const map = activeMap();
  const top = runtime.safeTop || 0;
  ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  drawBackground();
  ctx.save();
  if (G.shake > 0 && !reducedMotion.matches) ctx.translate(rand(-6, 6) * G.shake * 3, rand(-6, 6) * G.shake * 3);
  for (const q of G.plats) drawPlat(q, map);
  for (const it of G.items) drawItem(it);
  for (const f of G.foes) drawFoe(f, map);
  const [yarnBase, yarnThread] = skinById(save.skin).yarn;
  for (const s of G.shots) drawYarn(s.x, s.y - G.camY, s.r, yarnBase, yarnThread);
  const p = G.p, py = p.y - G.camY;
  if (!(p.inv > 0 && p.fly <= 0 && Math.floor(G.time * 14) % 2)) {
    drawPip(p.x, py);
    if (p.x < 40) drawPip(p.x + W, py);
    if (p.x > W - 40) drawPip(p.x - W, py);
    // Fast-fall speed lines
    if (p.vy > 700 && !p.hit) {
      const alpha = clamp((p.vy - 700) / 400, 0, 1);
      ctx.strokeStyle = `rgba(255,255,255,${0.35 * alpha})`;
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const sx = p.x + (i - 2) * 14;
        const phase = (G.time * 8 + i * 0.7) % 1;
        const sy = py - 30 - phase * 40;
        const len = 15 + phase * 10;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - len); ctx.stroke();
      }
    }
  }
  for (const q of G.parts) {
    ctx.globalAlpha = clamp(q.life / q.max, 0, 1);
    const pyPart = q.y - G.camY;
    if (q.shape === 'star') sparkle(q.x, pyPart, q.r * 1.45, q.color);
    else if (q.shape === 'petal') {
      ctx.save(); ctx.translate(q.x, pyPart); ctx.rotate(q.life * 8);
      ctx.fillStyle = q.color; ctx.beginPath(); ctx.ellipse(0, 0, q.r * 1.3, q.r * .7, 0, 0, 7); ctx.fill();
      ctx.restore();
    } else circle(q.x, pyPart, q.r, q.color);
  }
  ctx.globalAlpha = 1;
  for (const t of G.texts) outlined(t.str, t.x, t.y - G.camY, 18, 'center');
  ctx.restore();

  // Combo edge glow at combo 3+ — warm halo around the screen.
  if (G.combo >= 3 && runtime.mode === 'play') {
    const intensity = clamp((G.combo - 2) / 3, 0, 1);
    const pulse = 0.5 + 0.5 * Math.sin(G.time * 6);
    const grad = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
    grad.addColorStop(0, 'rgba(255,211,92,0)');
    grad.addColorStop(1, `rgba(255,211,92,${0.3 * intensity * pulse})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
  }

  drawWeather();

  // Fish flyers — arc from pickup to the HUD counter
  for (const f of G.flyers) {
    const k = clamp(f.t / 0.45, 0, 1);
    const ease = 1 - Math.pow(1 - k, 3);
    const startX = f.x, startY = f.y - G.camY;
    const endX = 28, endY = 80 + top;
    const fx = startX + (endX - startX) * ease;
    const fy = startY + (endY - startY) * ease - Math.sin(k * Math.PI) * 50;
    const scale = 1 - k * 0.4;
    ctx.save();
    ctx.translate(fx, fy);
    ctx.scale(scale, scale);
    drawFish(0, 0, Math.sin(k * Math.PI * 2) * 0.4);
    ctx.restore();
  }

  // Zone-arrival flash
  if (G.flash > 0) {
    ctx.fillStyle = `rgba(255,255,255,${clamp(G.flash / 0.4, 0, 1) * 0.55})`;
    ctx.fillRect(0, 0, W, H);
  }

  if (!['menu', 'shop', 'cosmetics', 'crate'].includes(runtime.mode)) drawHud();
}
