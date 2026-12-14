/*
 * [AI FOOTNOTE] See AI_NOTES.md in the project root for full architecture & invariants.
 * Non-runtime documentation comment; does not affect execution.
 */
import { W, MAXVX, SKINS, rand, clamp, wrap } from './config.js';
import { save, runtime } from './state.js';
import { tilt } from './tilt.js';

export const cv = document.getElementById('game');
let ctx = cv.getContext('2d');

const SKIES = [
  [0,     [255,150,196],  [255,226,232]],
  [3000,  [190,140,226],  [255,196,190]],
  [7000,  [236,104,150],  [255,176,122]],
  [12000, [52,32,104],    [150,72,148]],
  [18000, [14,6,36],      [52,22,82]],
];

const SKIN_THEMES = {
  ginger:  { tint:[0,0,0],       hills:['#f7a8cb','#e77fb2','#c95c97'], accent:'#fff4f8' },
  calico:  { tint:[10,4,-8],     hills:['#f7b49e','#e68b72','#c96754'], accent:'#ffe8c8' },
  tux:     { tint:[-14,-12,10],  hills:['#d8b4dc','#b888c4','#925ea3'], accent:'#f4eeff' },
  void:    { tint:[-32,-28,16],  hills:['#b59be0','#8c6ec4','#66489e'], accent:'#e5d4ff', motes:'stars' },
  astro:   { tint:[-24,-10,24],  hills:['#a7c4f2','#799ee0','#5278bd'], accent:'#d9ecff', motes:'stars' },
  berry:   { tint:[14,-8,-4],    hills:['#ffa1be','#f2729c','#cf4a78'], accent:'#ffd6e5', motes:'petals' },
  panda:   { tint:[-8,8,-6],     hills:['#cbe6c8','#9ec79b','#72a170'], accent:'#eefbe8', motes:'leaves' },
  tiger:   { tint:[16,4,-16],    hills:['#f7ba88','#e38e54','#bf6832'], accent:'#ffe5b8' },
  bee:     { tint:[16,12,-18],   hills:['#f7d688','#e5b554','#c48f2e'], accent:'#fff4b8', motes:'pollen' },
  frog:    { tint:[-14,14,-10],  hills:['#b5e3b0','#82c27e','#589c56'], accent:'#e2ffd9', motes:'bubbles' },
  wizard:  { tint:[-18,-16,22],  hills:['#c9aef2','#9e7ce0','#7552ba'], accent:'#f3d9ff', motes:'stars' },
  pirate:  { tint:[-10,4,10],    hills:['#b8d4e8','#84aec9','#5884a3'], accent:'#e3f5ff' },
  unicorn: { tint:[6,4,14],      hills:['#efc2f7','#d494e8','#b06ac9'], accent:'#fff0ff', motes:'stars' },
  galaxy:  { tint:[-34,-26,28],  hills:['#9d98eb','#706bc9','#4b46a3'], accent:'#b8f2ff', motes:'stars' },
  king:    { tint:[16,10,-14],   hills:['#f7cf86','#e3aa4f','#bf842a'], accent:'#fff2b2', motes:'stars' },
};

function getTheme(){
  return SKIN_THEMES[save.skin] || SKIN_THEMES.ginger;
}

function tintRgb(rgb, delta){
  return rgb.map((v, i) => clamp(Math.round(v + delta[i]), 0, 255));
}

let cachedGrad = null, cachedTheme = null, cachedAlt = -1;
function getSkyGradient(h, H){
  const altRounded = Math.round(h / 50) * 50; 
  const skin = save.skin;
  if (cachedGrad && cachedAlt === altRounded && cachedTheme === skin && cachedGrad.height === H) {
    return cachedGrad.grad;
  }

  let i = 0;
  while (i < SKIES.length - 2 && h > SKIES[i + 1][0]) i++;
  const a = SKIES[i], b = SKIES[i + 1], k = clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
  const delta = getTheme().tint;
  const mix = n => {
    const base = a[n].map((v, j) => v + (b[n][j] - v) * k);
    return `rgb(${tintRgb(base, delta).join(',')})`;
  };
  
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, mix(1)); g.addColorStop(1, mix(2));
  
  cachedGrad = { grad: g, height: H };
  cachedAlt = altRounded;
  cachedTheme = skin;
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

function drawPlat(q){
  const G = runtime.G;
  const y = q.y - G.camY + q.dip, x = q.x, w = q.w;
  if (q.type === 'grass') {
    rr(x, y + 2, w, 15, 7, '#b8336f'); rr(x, y, w, 11, 5, '#ff5fa2');
    for (let i = 8; i < w - 4; i += 12) circle(x + i, y + 8, 4, '#ff5fa2');
    rr(x + 4, y + 1.5, w - 8, 3, 1.5, '#ffc0da');
    paw(x + w / 2, y + 9, 3, '#fff4f8');
  } else if (q.type === 'mover') {
    const d = q.vx < 0 ? -1 : 1, cx = x + w / 2;
    ctx.save(); ctx.translate(cx, y + 7); ctx.scale(d, 1);
    ctx.fillStyle = '#6a3fc4'; ctx.beginPath(); ctx.moveTo(-w / 2 + 14, 0); ctx.lineTo(-w / 2 - 2, -9); ctx.lineTo(-w / 2 - 2, 10); ctx.fill();
    rr(-w / 2 + 8, -7, w - 8, 15, 7.5, '#9a6cf0'); rr(-w / 2 + 14, -5, w - 24, 3, 1.5, '#d5c1ff');
    circle(w / 2 - 10, -1, 3.5, '#fff'); circle(w / 2 - 9, -1, 1.8, '#2a1040');
    ctx.restore();
  } else if (q.type === 'plank') {
    const parts = q.dead ? [[x - 4, -.25], [x + w / 2 + 4, .25]] : [[x, 0], [x + w / 2, 0]];
    for (const [px, a] of parts) {
      ctx.save(); ctx.translate(px + w / 4, y + 6); ctx.rotate(a);
      rr(-w / 4, -6, w / 2, 13, 2, '#c99562'); rr(-w / 4, 3, w / 2, 4, 1, '#94663c');
      ctx.restore();
    }
    if (!q.dead) {
      rr(x + w / 2 - 7, y, 14, 9, 1, '#e8c69a');
      ctx.strokeStyle = '#5c3a1e'; ctx.lineWidth = 2; ctx.beginPath();
      ctx.moveTo(x + w / 2 - 3, y); ctx.lineTo(x + w / 2 + 3, y + 5); ctx.lineTo(x + w / 2 - 2, y + 13);
      ctx.stroke();
    }
  } else if (q.type === 'golden') {
    // NEW: Golden platform visual
    rr(x, y + 2, w, 15, 7, '#b8860b'); 
    rr(x, y, w, 11, 5, '#ffd700');
    rr(x + 4, y + 1.5, w - 8, 3, 1.5, '#fff8dc');
    for (let i = 8; i < w - 4; i += 12) {
      circle(x + i, y + 8, 4, '#ffd700');
      sparkle(x + i, y + 8, 6, '#ffffff');
    }
    paw(x + w / 2, y + 9, 3, '#fff8dc');
  } else if (!q.dead) {
    rr(x - 2, y - 2, w + 4, 18, 9, '#d4588f'); rr(x, y, w, 14, 7, '#fff');
    for (let i = 14; i < w - 8; i += 16) circle(x + i, y + 7, 2.5, '#ffb3d1');
  }
  if (q.spring) {
    const ext = q.sprung > 0 ? 22 : 9, cx = x + w / 2;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx - 6, y);
    for (let i = 1; i <= 4; i++) ctx.lineTo(cx + (i % 2 ? 6 : -6), y - ext * i / 4);
    ctx.stroke();
    drawYarn(cx, y - ext - 7, 9, '#8f4be0', '#dcc2ff');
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
  } else if (it.type === 'feather') {
    // Placeholder for future feather-fall
    ctx.save(); ctx.translate(x, y + Math.sin(it.t * 4) * 3); ctx.rotate(-.5 + Math.sin(it.t * 2) * .2);
    ctx.fillStyle = '#ff8fd0'; ctx.beginPath(); ctx.ellipse(0, 0, 10, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(0, 0, 6, 1.5, 0, 0, 7); ctx.fill();
    ctx.restore();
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

function drawRock(f){
  ctx.rotate(f.t * .9);
  ctx.fillStyle = '#9a86b0'; ctx.strokeStyle = '#3d2a55'; ctx.lineWidth = 3; ctx.beginPath();
  [23, 19, 24, 17, 22, 25, 18, 21].forEach((r, i) => ctx[i ? 'lineTo' : 'moveTo'](Math.cos(i * .785) * r, Math.sin(i * .785) * r));
  ctx.closePath(); ctx.fill(); ctx.stroke();
  circle(-7, -5, 5, '#77618f'); circle(8, 7, 3.5, '#77618f'); circle(9, -9, 2.5, '#77618f');
}

function drawFoe(f){
  const x = f.x, y = f.y - runtime.G.camY;
  for (const ox of [-W, 0, W]) {
    if (x + ox < -30 || x + ox > W + 30) continue;
    ctx.save(); ctx.translate(x + ox, y); if (f.dead) ctx.scale(1, -1);
    if (f.type === 'rock') { drawRock(f); ctx.restore(); continue; }
    ctx.rotate(f.type === 'drop' ? Math.PI / 2 * (f.dead ? 1 : 0) + Math.sin(f.t * 14) * .12 : Math.sin(f.t * 3) * .16);
    rr(-27, -17, 54, 34, 17, '#1f5c2c'); rr(-24, -14, 48, 28, 14, '#4fae45');
    rr(-16, -11, 30, 4, 2, '#a6e07c');
    for (const [dx, dy] of [[-17, 6], [-8, 10], [15, 7], [19, -4], [-20, -3]]) circle(dx, dy, 1.6, '#1f5c2c');
    circle(-7, -1, 5, '#fff'); circle(7, -1, 5, '#fff'); circle(-6, 0, 2.4, '#14240f'); circle(6, 0, 2.4, '#14240f');
    ctx.strokeStyle = '#14240f'; ctx.lineWidth = 2.5; ctx.beginPath();
    ctx.moveTo(-13, -9); ctx.lineTo(-3, -5); ctx.moveTo(13, -9); ctx.lineTo(3, -5); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 11, 4, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    if (f.type === 'ufo') {
      ctx.fillStyle = '#c9d6ff'; ctx.strokeStyle = '#3d2a6b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 16, 36, 10, 0, 0, 7); ctx.fill(); ctx.stroke();
      for (let i = -2; i <= 2; i++) circle(i * 13, 17, 2.6, (Math.floor(f.t * 6) + i) % 2 ? '#ffd35c' : '#ff4f9a');
      if (f.hp > 1) { ctx.strokeStyle = 'rgba(190,240,255,.8)'; ctx.beginPath(); ctx.arc(0, 2, 34, Math.PI, Math.PI * 2); ctx.stroke(); }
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

export function drawPip(x, y){
  const G = runtime.G, p = G.p;
  const stretch = clamp(Math.abs(p.vy) / 4200, 0, .16);
  const sx = clamp(1 + p.squash - stretch * .6, .7, 1.4), sy = clamp(1 - p.squash + stretch, .65, 1.35);
  const skin = SKINS.find(k => k.id === (p.skin || save.skin));
  const { line, fur, patch: ginger, eye } = skin;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(p.hit ? p.spin : p.vx / MAXVX * .14);
  ctx.scale(sx, sy);
  if (p.fly > 0) for (const k of [-1, 1]) drawButterfly(k * 25, -28, G.time * 22, 1.25);
  if (skin.extra === 'bee') for (const k of [-1, 1]) {
    ctx.fillStyle = 'rgba(220,245,255,.85)'; ctx.strokeStyle = line; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.ellipse(k * 27, -26 + Math.sin(G.time * 30) * 2, 13, 9, k * -.5, 0, 7); ctx.fill(); ctx.stroke();
  }

  const side = -p.face, wag = Math.sin(G.time * 7) * 4;
  ctx.lineCap = 'round';
  for (const [c, lw] of [[line, 10], [skin.extra === 'unicorn' ? '#ff8fd0' : ginger, 6]]) {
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

  const look = p.face * 2.5, ly = clamp(p.vy / 400, -1.5, 1.5);
  const blink = G.time % 3.4 > 3.28;
  for (const k of [-1, 1]) {
    const ex = k * 9 + look;
    if (skin.extra === 'panda') { ctx.fillStyle = ginger; ctx.beginPath(); ctx.ellipse(ex + k, -23, 8.5, 10, k * -.5, 0, 7); ctx.fill(); circle(ex, -24 + ly, 6.2, '#fff'); }
    ctx.strokeStyle = skin.extra === 'panda' && (p.hit || blink || p.fly > 0) ? '#fff' : line; ctx.lineWidth = 2;
    if (p.hit) { ctx.beginPath(); ctx.moveTo(ex - 3, -27); ctx.lineTo(ex + 3, -21); ctx.moveTo(ex + 3, -27); ctx.lineTo(ex - 3, -21); ctx.stroke(); }
    else if (blink || p.fly > 0) { ctx.beginPath(); ctx.arc(ex, -22, 4, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    else { ctx.fillStyle = eye; ctx.beginPath(); ctx.ellipse(ex, -24 + ly, 4.6, 6, 0, 0, 7); ctx.fill(); circle(ex + 1.6, -26.5 + ly, 1.9, '#fff'); circle(ex - 1.6, -21.5 + ly, .9, '#fff'); }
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

function outlined(str, x, y, size, align = 'left'){
  ctx.font = `700 ${size}px Fredoka, "Trebuchet MS", sans-serif`;
  ctx.textAlign = align; ctx.lineJoin = 'round';
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(90,31,76,.8)'; ctx.strokeText(str, x, y);
  ctx.fillStyle = '#fff4f8'; ctx.fillText(str, x, y);
}

function drawWeather(){
  const G = runtime.G, H = runtime.H, w = G.wind;
  if (G.zone !== 2 || w.t > 1) return;
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.globalAlpha = w.t > 0 ? .3 : .6;
  for (let i = 0; i < 12; i++) {
    const x = wrap(i * 137 + w.dir * G.time * (w.t > 0 ? 90 : 420)), y = 90 + (i * 89) % (H - 160);
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - w.dir * 34, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  if (w.t > 0) outlined(w.dir > 0 ? 'Wind  →' : '←  Wind', W / 2, 108, 20, 'center');
}

function drawHud(){
  const G = runtime.G, H = runtime.H;
  outlined(String(G.score), 16, 40, 32);
  outlined('Best ' + Math.max(runtime.best, G.score), 16, 62, 15);
  drawFish(28, 80, 0);
  outlined(String(G.fish), 48, 86, 17);

  // NEW: Draw combo text
  if (G.combo > 1) {
    const alpha = clamp(G.comboTimer / 2.5, 0, 1);
    const scale = 1 + (1 - alpha) * 0.5;
    ctx.save();
    ctx.translate(60, 86);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    outlined('×' + G.combo, 0, 0, 18, 'left');
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  let hudY = 108;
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
    circle(wx, 34, 15, '#ff3d8b');
    outlined('!', wx, 41, 20, 'center');
  }

  if (G.banner) {
    ctx.globalAlpha = clamp(G.banner.t, 0, 1);
    outlined(G.banner.name, W / 2, H * .24, 36, 'center');
    outlined(G.banner.line, W / 2, H * .24 + 28, 16, 'center');
    outlined(G.banner.reward, W / 2, H * .24 + 98, 26, 'center');
    ctx.globalAlpha = 1;
  }
  if (G.toast) outlined(G.toast.str, W / 2, H * .24 + 64, 18, 'center');
  if (tilt.on && runtime.mode === 'play') {
    rr(W / 2 - 60, H - 22, 120, 8, 4, 'rgba(90,31,76,.45)');
    circle(W / 2 + tilt.value * 54, H - 18, 7, '#fff4f8');
    if (G.time < 3) outlined('Tilt to steer, tap for yarn', W / 2, H - 40, 18, 'center');
  }
}

export function render(){
  const G = runtime.G, H = runtime.H;
  ctx.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0);
  drawBackground();
  ctx.save();
  if (G.shake > 0) ctx.translate(rand(-6, 6) * G.shake * 3, rand(-6, 6) * G.shake * 3);
  for (const q of G.plats) drawPlat(q);
  for (const it of G.items) drawItem(it);
  for (const f of G.foes) drawFoe(f);
  const yarnBase = save.skin === 'wizard' ? '#7b4be0' : save.skin === 'galaxy' || save.skin === 'astro' ? '#4a8cff' : save.skin === 'king' ? '#e5a217' : save.skin === 'frog' ? '#4fae45' : '#ff3d8b';
  const yarnThread = save.skin === 'wizard' ? '#f3d9ff' : save.skin === 'galaxy' || save.skin === 'astro' ? '#c7e8ff' : save.skin === 'king' ? '#fff4b8' : save.skin === 'frog' ? '#d9ffbf' : '#ffd0e4';
  for (const s of G.shots) drawYarn(s.x, s.y - G.camY, s.r, yarnBase, yarnThread);
  const p = G.p, py = p.y - G.camY;
  if (!(p.inv > 0 && p.fly <= 0 && Math.floor(G.time * 14) % 2)) {
    drawPip(p.x, py);
    if (p.x < 40) drawPip(p.x + W, py);
    if (p.x > W - 40) drawPip(p.x - W, py);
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
  drawWeather();
  if (runtime.mode !== 'menu' && runtime.mode !== 'shop' && runtime.mode !== 'crate') drawHud();
}
