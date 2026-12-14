import { save } from './state.js';
import { skinById } from './config.js';

let audio = null;
export let muted = false;
try { muted = localStorage.getItem('kitty-muted') === '1'; } catch (e) {}

export function setMuted(v){
  muted = v;
  try { localStorage.setItem('kitty-muted', v ? '1' : '0'); } catch (e) {}
}

export function initAudio(){
  try {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
  } catch (e) { audio = null; }
}

function playWhenReady(fn){
  if (!audio || muted) return;
  if (audio.state === 'suspended') {
    audio.resume().then(() => { if (audio && !muted) fn(); }).catch(() => {});
  } else {
    fn();
  }
}

export function tone(from, to, dur, type = 'sine', vol = 0.12){
  playWhenReady(() => {
    const t = audio.currentTime, o = audio.createOscillator(), g = audio.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(t + dur);
  });
}

function delayedTone(delay, from, to, dur, type = 'sine', vol = 0.06){
  playWhenReady(() => {
    const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();
    o.type = type;
    o.frequency.setValueAtTime(from, t);
    o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(audio.destination);
    o.start(t); o.stop(t + dur);
  });
}

/* Per-cat sounds are defined in config.js */
const play = ([from, to, dur, type, vol, delay]) =>
  delay === undefined ? tone(from, to, dur, type, vol) : delayedTone(delay, from, to, dur, type, vol);

const skinJumpAccent = () => skinById(save.skin).jumpSound.forEach(play);
export const skinSpecialSfx = () => skinById(save.skin).specialSound.forEach(play);

/* A synthesised meow: pitch rises then falls through a sweeping filter */
export function meow(dur, pitch){
  playWhenReady(() => {
    const finalPitch = pitch * skinById(save.skin).meowPitch;
    const t = audio.currentTime, o = audio.createOscillator(), f = audio.createBiquadFilter(), g = audio.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(520 * finalPitch, t);
    o.frequency.linearRampToValueAtTime(820 * finalPitch, t + dur * .35);
    o.frequency.linearRampToValueAtTime(430 * finalPitch, t + dur);
    f.type = 'bandpass'; f.Q.value = 3;
    f.frequency.setValueAtTime(900, t);
    f.frequency.linearRampToValueAtTime(2000, t + dur * .4);
    f.frequency.linearRampToValueAtTime(800, t + dur);
    g.gain.setValueAtTime(.001, t);
    g.gain.linearRampToValueAtTime(.25, t + .05);
    g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(f).connect(g).connect(audio.destination);
    o.start(t); o.stop(t + dur);
  });
}

export const sfx = {
  jump:   () => { tone(260, 520, .12); skinJumpAccent(); },
  spring: () => { tone(200, 1100, .35, 'triangle', .18); skinSpecialSfx(); },
  crack:  () => tone(180, 60, .18, 'sawtooth', .08),
  puff:   () => tone(500, 200, .15, 'sine', .08),
  // Pitch scales with combo so each chained fish climbs a note.
  star:   (pitch = 1) => { tone(880 * pitch, 1320 * pitch, .09, 'square', .05); tone(1320 * pitch, 1760 * pitch, .16, 'square', .04); },
  power:  () => { tone(330, 990, .4, 'square', .07); skinSpecialSfx(); },
  shoot:  () => play(skinById(save.skin).shootSound),
  stomp:  () => tone(600, 120, .18, 'triangle', .18),
  hurt:   () => meow(.6, .8),
  meow:   () => meow(.3, 1),
  newBest: () => { tone(523, 1047, .18, 'triangle', .07); tone(659, 1319, .18, 'sine', .05); },
  unicornWin: () => [523, 659, 784, 1047].forEach((f, i) => delayedTone(i * .12, f, f, i < 3 ? .16 : .45, 'triangle', .09)),
};
