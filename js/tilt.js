import { initAudio } from './audio.js';

const TILT_DEAD = 1.5, TILT_FULL = 18;
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const tilt = { on:false, listening:false, deg:0, value:0, invert:false, sensitivity:1.0, lastMotion:-1e9, samples:0 };
try {
  tilt.invert = localStorage.getItem('kitty-invert') === '1';
  const s = parseFloat(localStorage.getItem('kitty-tilt-sens'));
  if (Number.isFinite(s) && s > 0) tilt.sensitivity = s;
} catch (e) {}

/* Persist the tilt sensitivity slider (0.5–2.0). Higher = more responsive. */
export function setTiltSensitivity(v){
  tilt.sensitivity = v;
  try { localStorage.setItem('kitty-tilt-sens', String(v)); } catch (e) {}
}

function feedTilt(deg){
  tilt.samples++;
  // Apply sensitivity to the incoming angle before smoothing, so the dead zone
  // shrinks proportionally at higher settings (what players expect).
  const adj = deg * tilt.sensitivity;
  tilt.deg += (adj - tilt.deg) * .35;
  const m = Math.abs(tilt.deg) - TILT_DEAD;
  const v = m <= 0 ? 0 : Math.sign(tilt.deg) * Math.min(1, m / (TILT_FULL - TILT_DEAD));
  tilt.value = tilt.invert ? -v : v;
}

function onMotion(e){
  const a = e.accelerationIncludingGravity;
  if (!a || a.x == null || a.y == null || a.z == null) return;
  const g = Math.hypot(a.x, a.y, a.z);
  if (g < 3) return;
  tilt.lastMotion = performance.now();
  const roll = Math.asin(Math.max(-1, Math.min(1, a.x / g))) * 180 / Math.PI;
  feedTilt(IOS ? roll : -roll);
}

function onOrient(e){
  if (e.gamma == null || performance.now() - tilt.lastMotion < 500) return;
  feedTilt(e.gamma);
}

/* Must be called directly from a tap: iOS only shows its permission prompt then. */
export function enableTilt(){
  const M = window.DeviceMotionEvent, O = window.DeviceOrientationEvent;
  const framed = window.top !== window;
  if (!window.isSecureContext) return Promise.resolve('Tilt needs the game to be opened from an https:// address.');
  if (!M && !O) return Promise.resolve('This browser has no motion sensor support.');
  const asks = [];
  for (const E of [M, O]) if (E && typeof E.requestPermission === 'function') {
    try { asks.push(E.requestPermission().catch(() => 'denied')); } catch (err) { asks.push(Promise.resolve('denied')); }
  }
  return Promise.all(asks).then(answers => {
    const blocked = framed ? 'Tilt is blocked inside this preview. Open the game from its own https:// address.' : null;
    if (answers.length && !answers.includes('granted'))
      return blocked || 'Motion access was not allowed. Close this tab, open the game again and tap Allow.';
    if (!tilt.listening) {
      addEventListener('devicemotion', onMotion);
      addEventListener('deviceorientation', onOrient);
      tilt.listening = true;
    }
    const before = tilt.samples, t0 = performance.now();
    return new Promise(done => (function check(){
      if (tilt.samples > before) done('');
      else if (performance.now() - t0 > 1500) done(blocked || 'No sensor readings arrived. Try reloading the page in Safari.');
      else setTimeout(check, 50);
    })());
  });
}

let asking = false;
export function withTilt(noteEl, buttons, then){
  if (asking) return;
  asking = true; initAudio();
  buttons.forEach(b => b.disabled = true);
  enableTilt().then(problem => {
    asking = false; buttons.forEach(b => b.disabled = false);
    noteEl.textContent = problem; noteEl.hidden = !problem;
    tilt.on = !problem;
    then(!problem);
  });
}
