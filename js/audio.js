/*
 * [AI FOOTNOTE] See AI_NOTES.md in the project root for full architecture & invariants.
 * Non-runtime documentation comment; does not affect execution.
 */
import { save } from './state.js';

let audio = null;
export let muted = false;

export function setMuted(v){
  muted = v;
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

/* Skin-specific audio accents layered gently onto jumps and special moves */
function skinJumpAccent(){
  const id = save.skin;
  if (id === 'astro' || id === 'galaxy') {
    delayedTone(0.02, 740, 1320, 0.14, 'sine', 0.045);
  } else if (id === 'wizard' || id === 'unicorn') {
    delayedTone(0.015, 880, 1480, 0.13, 'triangle', 0.045);
    delayedTone(0.055, 1175, 1760, 0.12, 'sine', 0.035);
  } else if (id === 'bee') {
    tone(190, 250, 0.09, 'sawtooth', 0.032);
  } else if (id === 'frog') {
    tone(165, 310, 0.11, 'triangle', 0.07);
  } else if (id === 'pirate') {
    delayedTone(0.02, 330, 220, 0.08, 'triangle', 0.045);
  } else if (id === 'king') {
    delayedTone(0.02, 1046, 1568, 0.14, 'triangle', 0.045);
  } else if (id === 'void') {
    delayedTone(0.01, 210, 140, 0.16, 'sine', 0.055);
  } else if (id === 'berry') {
    delayedTone(0.02, 660, 990, 0.09, 'sine', 0.04);
  } else if (id === 'tiger') {
    tone(150, 115, 0.11, 'sawtooth', 0.035);
  } else if (id === 'panda') {
    delayedTone(0.02, 520, 660, 0.09, 'triangle', 0.04);
  } else if (id === 'tux') {
    delayedTone(0.02, 587, 880, 0.1, 'sine', 0.038);
  }
}

export function skinSpecialSfx(){
  const id = save.skin;
  if (id === 'wizard' || id === 'unicorn' || id === 'galaxy') {
    delayedTone(0.0, 660, 1320, 0.18, 'sine', 0.05);
    delayedTone(0.06, 990, 1760, 0.22, 'triangle', 0.045);
  } else if (id === 'astro') {
    delayedTone(0.0, 520, 1040, 0.2, 'sine', 0.05);
  } else if (id === 'king') {
    delayedTone(0.0, 784, 1175, 0.14, 'triangle', 0.055);
    delayedTone(0.07, 1175, 1568, 0.2, 'triangle', 0.05);
  } else if (id === 'bee') {
    tone(220, 340, 0.18, 'sawtooth', 0.04);
  } else if (id === 'frog') {
    tone(180, 420, 0.16, 'triangle', 0.075);
  }
}

/* A synthesised meow: pitch rises then falls through a sweeping filter */
export function meow(dur, pitch){
  playWhenReady(() => {
    const id = save.skin;
    const pMod = id === 'tiger' ? 0.78 : id === 'void' ? 0.88 : id === 'berry' || id === 'unicorn' ? 1.12 : 1;
    const finalPitch = pitch * pMod;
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
  star:   () => { tone(880, 1320, .09, 'square', .05); tone(1320, 1760, .16, 'square', .04); },
  power:  () => { tone(330, 990, .4, 'square', .07); skinSpecialSfx(); },
  shoot:  () => {
    const id = save.skin;
    if (id === 'wizard' || id === 'unicorn') tone(1150, 480, .11, 'sine', .06);
    else if (id === 'astro' || id === 'galaxy') tone(1280, 360, .1, 'triangle', .06);
    else tone(900, 300, .09, 'square', .05);
  },
  stomp:  () => tone(600, 120, .18, 'triangle', .18),
  hurt:   () => meow(.6, .8),
  meow:   () => meow(.3, 1),
};
