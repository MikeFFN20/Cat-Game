import { W, STEP, clamp } from './config.js';
import { runtime, saveBest } from './state.js';
import { initAudio, muted, setMuted } from './audio.js';
import { tilt, withTilt, setTiltSensitivity } from './tilt.js';
import { newGame, update, setGameOverHandler } from './sim.js';
import { cv, render } from './render.js';
import {
  $, touchDevice, keys, pointers, releaseAll,
  refreshMoney, refreshCrates, renderShop, setShopTab, openShop, closeShop,
  renderCosmetics, setCosTab, openCosmetics, closeCosmetics,
  openCrates, closeCrates, spin, wear, getWon, clearWon,
  setMode, startGame, endGame, togglePause, goHome
} from './ui.js';

const stage = document.getElementById('stage');
setGameOverHandler(endGame);

/* ---------- input ---------- */
const KEYMAP = { ArrowLeft:'left', KeyA:'left', ArrowRight:'right', KeyD:'right', Space:'fire', ArrowUp:'fire', KeyW:'fire' };
function syncInput(){
  const active = new Set([...[...keys].map(k => KEYMAP[k]), ...pointers.values()]);
  if (active.has('fire') && !runtime.input.fire && runtime.G) runtime.G.queued = true;
  runtime.input.left = active.has('left');
  runtime.input.right = active.has('right');
  runtime.input.fire = active.has('fire');
}

addEventListener('keydown', e => {
  if (runtime.mode === 'shop') { if (e.code === 'Escape' && !e.repeat) closeShop(); return; }
  if (runtime.mode === 'cosmetics') { if (e.code === 'Escape' && !e.repeat) closeCosmetics(); return; }
  if (runtime.mode === 'crate') { if (e.code === 'Escape' && !e.repeat) closeCrates(); return; }
  if (e.code === 'KeyP' || e.code === 'Escape') { if (!e.repeat) togglePause(); return; }
  if (runtime.mode === 'menu' || runtime.mode === 'over') {
    if (e.target.tagName === 'BUTTON') return;
    if ((e.code === 'Enter' || e.code === 'Space') && !e.repeat) {
      e.preventDefault();
      if (runtime.mode === 'menu' || performance.now() > runtime.G.overDelay) startGame();
    }
    return;
  }
  if (KEYMAP[e.code]) {
    e.preventDefault();
    if (runtime.mode === 'play') { keys.add(e.code); syncInput(); }
  }
});

addEventListener('keyup', e => { if (keys.delete(e.code)) syncInput(); });

function pointerDir(e){
  const r = cv.getBoundingClientRect();
  return e.clientX < r.left + r.width / 2 ? 'left' : 'right';
}

cv.addEventListener('pointerdown', e => {
  if (runtime.mode !== 'play') return;
  e.preventDefault();
  try { cv.setPointerCapture(e.pointerId); } catch (err) {}
  pointers.set(e.pointerId, tilt.on && e.pointerType === 'touch' ? 'fire' : pointerDir(e));
  syncInput();
});

cv.addEventListener('pointermove', e => {
  if (pointers.has(e.pointerId) && pointers.get(e.pointerId) !== 'fire') {
    pointers.set(e.pointerId, pointerDir(e));
    syncInput();
  }
});

for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  cv.addEventListener(type, e => { if (pointers.delete(e.pointerId)) syncInput(); });
}

const fireBtn = $('fire');
fireBtn.addEventListener('pointerdown', e => {
  e.preventDefault();
  try { fireBtn.setPointerCapture(e.pointerId); } catch (err) {}
  pointers.set(e.pointerId, 'fire');
  syncInput();
});
for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  fireBtn.addEventListener(type, e => { if (pointers.delete(e.pointerId)) syncInput(); });
}

addEventListener('pagehide', () => {
  if (runtime.mode === 'play' || runtime.mode === 'paused') saveBest(Math.max(runtime.best, runtime.G.score));
});
stage.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { if (runtime.mode === 'play') togglePause(); else releaseAll(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && runtime.mode === 'play') togglePause(); });

/* ---------- button bindings ---------- */
$('start').onclick = startGame;
if (touchDevice) {
  document.querySelectorAll('.phone').forEach(el => el.hidden = false);
  document.querySelectorAll('.desk').forEach(el => el.hidden = true);
}

const tiltButtons = ['startTilt', 'startTouch', 'swap', 'resume'].map($);
$('startTilt').onclick = () => withTilt($('tiltNote'), tiltButtons, ok => { if (ok) startGame(); });
$('startTouch').onclick = () => { tilt.on = false; $('tiltNote').hidden = true; startGame(); };
$('swap').onclick = e => {
  e.currentTarget.blur();
  if (tilt.on) { tilt.on = false; setMode('paused'); }
  else withTilt($('pauseNote'), tiltButtons, () => setMode('paused'));
};
$('invert').onclick = e => {
  e.currentTarget.blur();
  tilt.invert = !tilt.invert; tilt.value = -tilt.value;
  try { localStorage.setItem('kitty-invert', tilt.invert ? '1' : '0'); } catch (err) {}
  $('pauseNote').textContent = 'Tilt direction flipped.'; $('pauseNote').hidden = false;
};

// Tilt sensitivity slider — lives on the main menu, touch devices only.
const tiltSens = $('tiltSens');
if (tiltSens) {
  const valEl = $('tiltSensVal');
  tiltSens.value = String(tilt.sensitivity);
  if (valEl) valEl.textContent = tilt.sensitivity.toFixed(1);
  tiltSens.addEventListener('input', () => {
    const v = parseFloat(tiltSens.value);
    if (!Number.isFinite(v)) return;
    setTiltSensitivity(v);
    if (valEl) valEl.textContent = v.toFixed(1);
  });
}

$('again').onclick = startGame;
$('home').onclick = goHome;
$('back').onclick = closeShop;
$('cosmeticsButton').onclick = e => { e.currentTarget.blur(); openCosmetics(); };
$('cosBack').onclick = closeCosmetics;
$('crateButton').onclick = e => { e.currentTarget.blur(); openCrates(); };
$('spin').onclick = spin;
$('crateBack').onclick = closeCrates;
$('wear').onclick = () => {
  const id = getWon();
  if (id) { wear(id); clearWon(); $('wear').hidden = true; }
};
$('quit').onclick = () => { if (runtime.mode === 'paused') endGame(true); };
document.querySelectorAll('[data-shop]').forEach(b => b.onclick = () => { b.blur(); openShop(b.dataset.shop); });
document.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => {
  setShopTab(b.dataset.tab);
  renderShop();
});
document.querySelectorAll('[data-cos]').forEach(b => b.onclick = () => {
  setCosTab(b.dataset.cos);
  renderCosmetics();
});

refreshMoney();
refreshCrates();

$('resume').onclick = togglePause;
$('pause').onclick = e => { e.currentTarget.blur(); togglePause(); };
const showMute = () => { $('mute').textContent = muted ? '✕' : '♪'; };
showMute();
$('mute').onclick = e => {
  setMuted(!muted); initAudio(); showMute();
  e.currentTarget.blur();
};

/* ---------- sizing and loop ---------- */
function getSafeInsets(){
  const probe = document.createElement('div');
  probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);';
  document.body.appendChild(probe);
  const cs = getComputedStyle(probe);
  const insets = {
    top: parseFloat(cs.paddingTop) || 0,
    right: parseFloat(cs.paddingRight) || 0,
    bottom: parseFloat(cs.paddingBottom) || 0,
    left: parseFloat(cs.paddingLeft) || 0,
  };
  probe.remove();
  return insets;
}

function resize(){
  // Remove the old safe-area padding on html so the canvas can fill the screen.
  document.documentElement.style.padding = '0';
  const insets = getSafeInsets();
  const vw = innerWidth;
  const vh = innerHeight;
  if (vw <= 0 || vh <= 0) return;

  // No upper cap: tall phones get a taller world at the same scale (no stretching).
  // Keep the 640 floor so desktop/landscape stays centered as before.
  runtime.H = Math.max(640, W * vh / vw);
  const scale = Math.min(vw / W, vh / runtime.H);

  runtime.safeTop = insets.top / scale;
  runtime.safeBottom = insets.bottom / scale;
  runtime.safeLeft = insets.left / scale;
  runtime.safeRight = insets.right / scale;

  // Keep HTML overlays clear of notch / home indicator without editing style.css.
  const tools = document.querySelector('.tools');
  if (tools) tools.style.top = (10 + insets.top) + 'px';
  if (fireBtn) fireBtn.style.bottom = (18 + insets.bottom) + 'px';
  document.querySelectorAll('.panel').forEach(p => {
    p.style.paddingTop = (14 + insets.top) + 'px';
    p.style.paddingBottom = (14 + insets.bottom) + 'px';
  });

  stage.style.width = Math.floor(W * scale) + 'px';
  stage.style.height = Math.floor(runtime.H * scale) + 'px';
  const dpr = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(W * scale * dpr);
  cv.height = Math.round(runtime.H * scale * dpr);
  if (runtime.G) {
    if (runtime.mode === 'menu') runtime.G.camY = -runtime.H * 0.78;
    else runtime.G.camY = Math.min(runtime.G.camY, runtime.G.p.y - runtime.H * 0.25);
  }
}

function checkRotate(){
  const sideways = touchDevice && innerWidth > innerHeight && innerHeight < 520;
  $('rotate').hidden = !sideways;
  if (sideways && runtime.mode === 'play') togglePause();
}

addEventListener('resize', () => { resize(); checkRotate(); });
resize();
newGame();
setMode('menu');
checkRotate();

let last = performance.now(), acc = 0;
function frame(now){
  const dt = clamp((now - last) / 1000, 0, .1);
  acc += dt;
  last = now;
  while (acc >= STEP) { update(STEP); acc -= STEP; }
  if (runtime.mode === 'menu') {
    runtime.G.time += dt;
    // Menu cat: stays at the same screen position above the bottom safe area.
    runtime.G.p.x = 45;
    runtime.G.p.y = runtime.G.camY + runtime.H - (runtime.safeBottom || 0) - 45 + Math.sin(runtime.G.time * 2) * 5;
    runtime.G.p.face = 1;
    runtime.G.p.vx = 0;
    runtime.G.p.vy = 0;
  }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
