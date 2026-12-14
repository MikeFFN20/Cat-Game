/*
 * [AI FOOTNOTE] See AI_NOTES.md in the project root for full architecture & invariants.
 * Non-runtime documentation comment; does not affect execution.
 */
import {
  W, GRAV, JUMP, SPRING, STOMP, MAXFALL, MAXVX, ACCEL, FRICTION,
  ZONES, REWARDS, ZONE_FISH, zoneAt, MISSIONS,
  CRATE_CHANCE, CRATE_FROM, CRATE_EVERY, CRATE_LEAD, CRATE_SPREAD,
  rand, clamp, wrap, wrapDx
} from './config.js';
import { save, persist, runtime } from './state.js';
import { sfx } from './audio.js';
import { tilt } from './tilt.js';

let onGameOver = () => {};
export function setGameOverHandler(fn){ onGameOver = fn; }

export function makePlat(x, y, w, type){
  return { x, y, w, type, vx: 0, dip: 0, dipV: 0, dead: false, fall: 0, spring: false, sprung: 0, seed: Math.random() * 100 };
}

export function newGame(){
  const G = {
    p: { x: W / 2, y: -1, vx: 0, vy: -JUMP, face: 1, squash: 0, squashV: 0, fly: 0, postFlightBounce: false, shield: 0, inv: 0, hit: false, spin: 0 },
    camY: -runtime.H * 0.78, height: 0, bonus: 0, score: 0, prevScore: 0, time: 0, cool: 0, shake: 0, overDelay: 0,
    plats: [], items: [], foes: [], shots: [], parts: [], texts: [],
    pathY: 0, pathX: W / 2, prevPathSolid: true,
    lastFoe: -1500, lastPower: -600, lastRock: 0,
    zone: 0, magnet: false, bouncy: false, fish: 0, kills: 0, lives: save.up.lives, banner: null, toast: null,
    wind: { t: 4, dir: 1, force: 0 }, drop: { t: 4, warn: 0, x: 0 },
    crateAt: 0, crateWindow: CRATE_FROM, gotCrates: 0,
  };
  runtime.G = G;
  G.plats.push(makePlat(W / 2 - 60, 0, 120, 'grass'));
  generate();
}

/*
 * Every "path" step stays within a single normal jump's vertical reach (max ~169px).
 * To guarantee the player can NEVER get stuck after breaking a single-use cloud platform:
 * - A cloud never spawns immediately above another cloud (prevPathSolid ensures at least one solid
 *   platform sits within a normal jump below any cloud, so popping a cloud still leaves a solid
 *   platform below within jump reach of the next platform above).
 * - Even if a player bounces from the solid platform *below* a popped cloud up to the platform
 *   *above* that cloud, the total span across two steps with a cloud in between is capped at <= 158px
 *   (well under a single jump's ~169px apex), guaranteeing zero unwinnable gaps at any altitude.
 */
export function generate(){
  const G = runtime.G;
  while (G.pathY > G.camY - 250) {
    const h = -G.pathY, d = clamp(h / 14000, 0, 1);
    const prevY = G.pathY, prevX = G.pathX;
    const w = 76 - 14 * d;
    const x = rand(4, W - w - 4);
    const zone = zoneAt(h);

    if (!G.crateAt && G.score >= G.crateWindow - CRATE_LEAD) {
      if (Math.random() < CRATE_CHANCE) G.crateAt = G.crateWindow - CRATE_LEAD + rand(0, CRATE_SPREAD);
      G.crateWindow += CRATE_EVERY;
    }

    let type = 'grass';
    const r = Math.random();
    if (h > 900 && r < (zone === 0 ? 0.07 : 0.1 + 0.28 * d)) {
      type = 'mover';
    } else if (zone >= 2 && G.prevPathSolid && r > (zone === 2 ? 0.78 : 0.92 - 0.12 * d)) {
      type = 'cloud';
    }

    // Keep consecutive span safe if either this step or the previous step is a one-bounce cloud
    const maxGap = (!G.prevPathSolid || type === 'cloud') ? 76 : (82 + 50 * d);
    const minGap = (!G.prevPathSolid || type === 'cloud') ? 46 : (48 + 52 * d);
    const gap = rand(minGap, Math.max(minGap + 4, maxGap));
    const y = G.pathY - gap;

    const p = makePlat(x, y, w, type);
    if (type === 'mover') p.vx = (Math.random() < .5 ? -1 : 1) * rand(45, 70 + 70 * d);
    G.plats.push(p);

    if (type === 'grass') {
      const q = Math.random(), luck = save.up.luck;
      // Slightly reduced spawn rates for yarn springs (bounce pads) and butterfly wings
      const springRate = 0.048;
      const powerRate = 0.062 + 0.016 * luck;
      if (G.crateAt && G.score >= G.crateAt) {
        G.items.push({ x: x + w / 2, y: y - 34, type: 'crate', t: 0 });
        G.crateAt = 0;
      } else if (h > 400 && q < springRate) {
        p.spring = true;
      } else if (h > 900 && q < springRate + powerRate && h - G.lastPower > 1350 - 130 * luck) {
        // 42% butterfly wings ('seed'), 58% bubble shield
        G.items.push({ x: x + w / 2, y: y - 30, type: Math.random() < .42 ? 'seed' : 'bubble', t: 0 });
        G.lastPower = h;
      } else if (q > 0.82) {
        G.items.push({ x: x + w / 2, y: y - 34, type: 'star', t: rand(0, 6) });
      }
    }

    if (zone === 3 && Math.random() < 0.16) {
      G.items.push({ x: rand(20, W - 20), y: y - rand(40, 70), type: 'glow', t: rand(0, 6) });
    }

    // Crumbly cardboard planks are extras only, never part of the main path
    if (zone >= 1 && gap > 68 && Math.random() < 0.3) {
      const bx = wrap(x + rand(110, W - 110));
      G.plats.push(makePlat(clamp(bx, 4, W - w - 4), prevY - gap * rand(.4, .6), w, 'plank'));
    }

    // Baddies go on the opposite side from the short route between the two platforms
    const away = wrap(prevX + wrapDx(x + w / 2, prevX) / 2 + W / 2);
    if (zone >= 1 && h - G.lastFoe > 750 - 300 * d && Math.random() < 0.35) {
      const ufo = zone === 4;
      G.foes.push({
        type: ufo ? 'ufo' : 'cuke', x: away, base: away, y: y - 48, t: rand(0, 6), hp: ufo ? 2 : 1,
        range: ufo ? rand(55, 90) : rand(15, 35 + 40 * d), dead: false, vy: 0
      });
      G.lastFoe = h;
    } else if (zone === 4 && h - G.lastRock > 650 && Math.random() < 0.3) {
      G.foes.push({ type: 'rock', x: away, y: y - 55, t: rand(0, 6), hp: 1, vx: (Math.random() < .5 ? -1 : 1) * rand(30, 70), dead: false, vy: 0 });
      G.lastRock = h;
    }

    G.prevPathSolid = type !== 'cloud';
    G.pathY = y;
    G.pathX = x + w / 2;
  }
}

export function burst(x, y, color, n, speed = 180){
  const G = runtime.G;
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), s = rand(speed * .3, speed);
    G.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60, life: rand(.3, .7), max: .7, color, r: rand(2, 4.5) });
  }
}

export const floatText = (x, y, str) => runtime.G.texts.push({ x, y, str, life: .9 });

function spawnSkinEffect(x, y, mode = 'jump'){
  const G = runtime.G, id = save.skin;
  const n = mode === 'spring' ? 8 : 4;
  if (id === 'wizard' || id === 'unicorn' || id === 'galaxy') {
    const cols = id === 'unicorn' ? ['#ff8fd0', '#ffd35c', '#8fb8ff', '#7fe0c0']
               : id === 'galaxy'  ? ['#8fe8ff', '#fff6b0', '#b894ff']
               : ['#ffd35c', '#b77bff', '#ffffff'];
    for (let i = 0; i < n; i++) {
      G.parts.push({
        x: x + rand(-14, 14), y: y + rand(-6, 4),
        vx: rand(-55, 55), vy: rand(-70, 20),
        life: rand(.35, .6), max: .6, color: cols[i % cols.length], r: rand(2.2, 3.8), shape: 'star'
      });
    }
  } else if (id === 'berry') {
    for (let i = 0; i < n; i++) {
      G.parts.push({
        x: x + rand(-12, 12), y: y,
        vx: rand(-50, 50), vy: rand(-40, 30),
        life: rand(.3, .55), max: .55, color: i % 2 ? '#ff6b93' : '#7ccf5a', r: rand(2.2, 3.4), shape: 'petal'
      });
    }
  } else if (id === 'bee') {
    for (let i = 0; i < n; i++) {
      G.parts.push({
        x: x + rand(-12, 12), y: y,
        vx: rand(-45, 45), vy: rand(-35, 35),
        life: rand(.28, .5), max: .5, color: i % 2 ? '#ffe14d' : '#fff7b8', r: rand(2, 3.2)
      });
    }
  } else if (id === 'frog') {
    for (let i = 0; i < n; i++) {
      G.parts.push({
        x: x + rand(-12, 12), y: y,
        vx: rand(-55, 55), vy: rand(-50, 25),
        life: rand(.3, .55), max: .55, color: i % 2 ? '#9be870' : '#a8ecff', r: rand(2.2, 3.6)
      });
    }
  } else if (id === 'astro') {
    for (let i = 0; i < n; i++) {
      G.parts.push({
        x: x + rand(-10, 10), y: y + 2,
        vx: rand(-35, 35), vy: rand(20, 95),
        life: rand(.28, .5), max: .5, color: i % 2 ? '#9fc4ff' : '#ffffff', r: rand(2.4, 4)
      });
    }
  } else if (id === 'void') {
    for (let i = 0; i < n; i++) {
      G.parts.push({
        x: x + rand(-14, 14), y: y,
        vx: rand(-45, 45), vy: rand(-40, 20),
        life: rand(.35, .6), max: .6, color: i % 2 ? '#c7b2ee' : '#ffd35c', r: rand(2, 3.4), shape: 'star'
      });
    }
  } else if (id === 'king') {
    for (let i = 0; i < n; i++) {
      G.parts.push({
        x: x + rand(-14, 14), y: y,
        vx: rand(-50, 50), vy: rand(-55, 20),
        life: rand(.32, .58), max: .58, color: '#ffd35c', r: rand(2.2, 3.6), shape: 'star'
      });
    }
  } else if (id === 'pirate') {
    for (let i = 0; i < n; i++) {
      G.parts.push({
        x: x + rand(-12, 12), y: y,
        vx: rand(-55, 55), vy: rand(-45, 25),
        life: rand(.28, .5), max: .5, color: i % 2 ? '#ffd35c' : '#e8c69a', r: rand(2, 3.2)
      });
    }
  } else if (id === 'tiger') {
    for (let i = 0; i < n; i++) {
      G.parts.push({
        x: x + rand(-12, 12), y: y,
        vx: rand(-60, 60), vy: rand(-45, 20),
        life: rand(.25, .45), max: .45, color: i % 2 ? '#ffad42' : '#ffe09e', r: rand(2, 3.2)
      });
    }
  } else if (id === 'panda') {
    for (let i = 0; i < n; i++) {
      G.parts.push({
        x: x + rand(-12, 12), y: y,
        vx: rand(-45, 45), vy: rand(-40, 25),
        life: rand(.3, .55), max: .55, color: i % 2 ? '#98db7c' : '#ffffff', r: rand(2.2, 3.4), shape: 'petal'
      });
    }
  }
}

export function bounce(v){
  const p = runtime.G.p;
  p.vy = -v;
  p.squash = 0.34; p.squashV = 0;
  spawnSkinEffect(p.x, p.y, v > JUMP + 100 ? 'spring' : 'jump');
}

export function killFoe(f, pts){
  const G = runtime.G;
  f.dead = true; f.vy = -200;
  G.bonus += pts;
  if (pts) floatText(f.x, f.y - 20, '+' + pts);
  burst(f.x, f.y, f.type === 'rock' ? '#c9b6d6' : '#8fdc6a', 14, 220);
  if (f.type !== 'rock') {
    G.kills++; progress('foes', G.kills);
  }
}

export function earn(n){
  const G = runtime.G;
  G.fish += n; save.wallet += n;
  progress('fish', G.fish);
  persist();
}

export function progress(id, value = 1){
  const G = runtime.G;
  for (const m of save.missions) {
    if (m.id !== id || m.done) continue;
    m.have = Math.min(m.n, MISSIONS[id].run ? Math.max(m.have, value) : m.have + value);
    if (m.have >= m.n) {
      m.done = true; save.done++;
      save.wallet += m.reward;
      G.toast = { str: 'Mission done! +' + m.reward + ' fish', t: 2.4 };
      sfx.power(); persist();
    }
  }
}

function blast(x, y){
  const G = runtime.G;
  const radius = save.up.bubble >= 2 ? 210 : 120;
  burst(x, y, '#ffffff', 26, radius * 2.4);
  for (const f of G.foes) if (!f.dead && Math.hypot(wrapDx(f.x, x), f.y - y) < radius) killFoe(f, 25);
}

const bubbleHits = () => save.up.bubble >= 3 ? 2 : 1;

export function fly(seconds){
  const p = runtime.G.p;
  p.fly = Math.max(p.fly, seconds);
  p.postFlightBounce = true; // Grants one safe bounce off a cardboard plank after butterfly wing flight
  p.squash = .2;
}

function throwYarn(){
  const G = runtime.G, p = G.p, lv = save.up.yarn;
  const make = (dx, vx) => G.shots.push({ x: wrap(p.x + dx), y: p.y - 34, vx, life: .8, r: lv >= 2 ? 9 : 6, pierce: lv >= 3, hit: new Set() });
  make(0, 0);
  if (lv >= 4) { make(0, -190); make(0, 190); }
  G.cool = lv >= 1 ? .15 : .22;
  sfx.shoot();
}

function arrive(zone){
  const G = runtime.G;
  G.zone = zone;
  const z = ZONES[zone];
  save.bestZone = Math.max(save.bestZone, zone);
  persist();
  if (z.reward === 'magnet') G.magnet = true;
  if (z.reward === 'bouncy') G.bouncy = true;
  if (z.reward === 'flight') fly(2.4 + .5 * save.up.wings);
  if (z.reward === 'fish') earn(ZONE_FISH);
  G.banner = { name: z.name, line: z.line, reward: REWARDS[z.reward], t: 3 };
  sfx.power();
}

function rescue(){
  const G = runtime.G, p = G.p;
  G.lives--;
  Object.assign(p, { y: G.camY + runtime.H * .7, vx: 0, vy: -760, hit: false, spin: 0, inv: 2.8 });
  fly(1.8);
  G.foes = G.foes.filter(f => f.y < G.camY - 100);
  G.toast = { str: 'Nine Lives! Back you go', t: 2.2 };
  sfx.power(); sfx.meow();
}

export function update(dt){
  if (runtime.mode !== 'play') return;
  const G = runtime.G, p = G.p, H = runtime.H, input = runtime.input;
  G.time += dt;

  // Gusts in Sunset Clouds: a warning, then a push
  const w = G.wind;
  w.t -= dt;
  if (w.t < -2.2) { w.t = rand(4, 7); w.dir = Math.random() < .5 ? -1 : 1; }
  w.force = G.zone === 2 && w.t < 0 ? w.dir * 120 * Math.sin(Math.PI * clamp(-w.t / 2.2, 0, 1)) : 0;

  // From Night Sky up, cucumbers drop in from above
  const dr = G.drop;
  if (G.zone >= 3 && !p.hit) {
    dr.t -= dt;
    if (dr.t <= 0 && !dr.warn && p.fly <= 0) { dr.warn = 1.1; dr.x = wrap(p.x + rand(-90, 90)); }
    if (dr.warn) {
      dr.warn -= dt;
      if (dr.warn <= 0) {
        dr.warn = 0; dr.t = G.zone === 3 ? rand(4.5, 7) : rand(6, 9);
        G.foes.push({ type: 'drop', x: dr.x, y: G.camY - 30, t: 0, hp: 1, dead: false, vy: 230 });
      }
    }
  }

  let steer = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  if (!steer && tilt.on) steer = tilt.value;
  if (p.hit) steer = 0;
  if (steer) {
    p.vx += clamp(steer * MAXVX - p.vx, -ACCEL * dt, ACCEL * dt);
    if (Math.abs(steer) > .15) p.face = Math.sign(steer);
  } else p.vx -= Math.sign(p.vx) * Math.min(Math.abs(p.vx), FRICTION * dt);

  const prevY = p.y;
  if (p.fly > 0) {
    p.fly -= dt;
    p.vy += (-760 - p.vy) * Math.min(1, 6 * dt);
    if (Math.random() < .55) {
      const trailCol = save.skin === 'galaxy' ? '#8fe8ff' : save.skin === 'unicorn' ? '#ffd35c' : save.skin === 'void' ? '#c7b2ee' : save.skin === 'bee' ? '#ffe14d' : save.skin === 'frog' ? '#9be870' : '#ffd0f0';
      const trailShape = (save.skin === 'wizard' || save.skin === 'unicorn' || save.skin === 'galaxy' || save.skin === 'king') ? 'star' : undefined;
      G.parts.push({ x: p.x + rand(-10, 10), y: p.y, vx: rand(-30, 30), vy: rand(80, 200), life: .42, max: .42, color: trailCol, r: 3.2, shape: trailShape });
    }
    if (p.fly <= 0) p.inv = Math.max(p.inv, .8);
  } else p.vy = Math.min(p.vy + GRAV * dt, MAXFALL);
  p.y += p.vy * dt;
  p.x = wrap(p.x + (p.vx + (p.hit ? 0 : w.force)) * dt);
  p.inv = Math.max(0, p.inv - dt);
  if (p.hit) p.spin += 9 * dt;

  // Damped spring drives squash and stretch
  p.squashV += (-420 * p.squash - 16 * p.squashV) * dt;
  p.squash += p.squashV * dt;

  for (const q of G.plats) {
    if (q.type === 'mover') {
      q.x += q.vx * dt;
      if (q.x < 4) { q.x = 4; q.vx = Math.abs(q.vx); }
      if (q.x > W - q.w - 4) { q.x = W - q.w - 4; q.vx = -Math.abs(q.vx); }
    }
    q.dipV += (-300 * q.dip - 13 * q.dipV) * dt;
    q.dip += q.dipV * dt;
    q.sprung = Math.max(0, q.sprung - dt);
    if (q.dead) { q.fall += 900 * dt; q.y += q.fall * dt; }
  }

  // Swept landing test
  if (p.vy > 0 && !p.hit && p.fly <= 0) {
    let land = null;
    for (const q of G.plats) {
      if (q.dead || prevY > q.y || p.y < q.y) continue;
      if (Math.abs(wrapDx(p.x, q.x + q.w / 2)) > q.w / 2 + 12) continue;
      if (!land || q.y < land.y) land = q;
    }
    if (land) {
      if (land.type === 'plank') {
        land.dead = true;
        if (p.postFlightBounce) {
          // One safe bounce off a cardboard plank after butterfly wing flight, breaking the plank behind you
          p.postFlightBounce = false;
          p.y = land.y;
          bounce(JUMP);
          sfx.jump();
          sfx.crack();
          burst(land.x + land.w / 2, land.y + 6, '#c99562', 12, 150);
        } else {
          sfx.crack();
          burst(land.x + land.w / 2, land.y + 6, '#c99562', 12, 150);
        }
      } else {
        p.postFlightBounce = false;
        p.y = land.y;
        land.dipV = 150;
        if (land.spring) {
          land.sprung = .4; progress('spring');
          bounce(G.bouncy ? SPRING * 1.22 : SPRING);
          sfx.spring(); sfx.meow();
          burst(p.x, p.y, '#dcc2ff', 10);
        } else {
          bounce(JUMP);
          sfx.jump();
          burst(p.x, p.y, land.type === 'cloud' ? '#ffffff' : '#ffc0da', 5, 90);
        }
        if (land.type === 'cloud') {
          land.dead = true; progress('cloud'); sfx.puff();
          burst(land.x + land.w / 2, land.y + 5, '#ffffff', 14, 130);
        }
      }
    }
  }

  // Pickups
  const pull = [0, 60, 90, 120, 155][save.up.magnet] + (G.magnet ? 110 : 0);
  for (const it of G.items) {
    it.t += dt;
    if (p.hit || it.got) continue;
    const small = it.type === 'star' || it.type === 'glow';
    if (small && pull) {
      const dx = wrapDx(p.x, it.x), dy = p.y - 18 - it.y, dist = Math.hypot(dx, dy);
      if (dist < pull && dist > 1) it.pulled = true;
      if (it.pulled && dist > 1) {
        const step = Math.min(dist, 900 * dt);
        it.x = wrap(it.x + dx / dist * step);
        it.y += dy / dist * step;
      }
    }
    if (Math.abs(wrapDx(p.x, it.x)) < 28 && Math.abs(p.y - 18 - it.y) < 34) {
      it.got = true;
      if (it.type === 'star') {
        earn(1); G.bonus += 25; floatText(it.x, it.y, '+1 fish'); burst(it.x, it.y, '#ffd35c', 9); sfx.star();
      }
      if (it.type === 'crate') {
        save.crates++; persist(); G.gotCrates++;
        G.toast = { str: 'You found a crate!', t: 2.6 };
        burst(it.x, it.y, '#ffd35c', 22, 260); sfx.power(); sfx.meow();
      }
      if (it.type === 'glow') { G.bonus += 15; floatText(it.x, it.y, '+15'); burst(it.x, it.y, '#e8ff8a', 10); progress('firefly'); sfx.star(); }
      if (it.type === 'seed') { fly(2.4 + .5 * save.up.wings); progress('power'); sfx.power(); }
      if (it.type === 'bubble') { p.shield = bubbleHits(); progress('power'); sfx.power(); }
    }
  }

  // Shooting
  G.cool -= dt;
  if ((input.fire || G.queued) && G.cool <= 0 && !p.hit) { G.queued = false; throwYarn(); }
  for (const s of G.shots) { s.y -= 900 * dt; s.x = wrap(s.x + s.vx * dt); s.life -= dt; }

  // Foes
  for (const f of G.foes) {
    f.t += dt;
    if (f.dead) { f.vy += GRAV * dt; f.y += f.vy * dt; continue; }
    if (f.type === 'rock') f.x = wrap(f.x + f.vx * dt);
    else if (f.type === 'drop') f.y += f.vy * dt;
    else f.x = wrap(f.base + Math.sin(f.t * 1.6) * f.range);

    for (const s of G.shots) {
      if (s.life <= 0 || s.hit.has(f) || Math.abs(wrapDx(s.x, f.x)) > 18 + s.r || Math.abs(s.y - f.y) > 18 + s.r) continue;
      s.hit.add(f);
      if (!s.pierce) s.life = 0;
      if (--f.hp > 0) { burst(f.x, f.y, '#ffffff', 8, 140); sfx.puff(); continue; }
      if (f.type !== 'rock') progress('yarn');
      killFoe(f, 50); sfx.stomp(); break;
    }
    if (f.dead || p.hit) continue;
    if (Math.abs(wrapDx(p.x, f.x)) < 30 && Math.abs((p.y - 18) - f.y) < 32) {
      if (p.fly > 0 || p.vy < -900) { killFoe(f, 50); sfx.stomp(); }
      else if (f.type !== 'rock' && p.vy > 0 && prevY <= f.y + (f.type === 'drop' ? 8 : 0)) { killFoe(f, 100); bounce(STOMP); sfx.stomp(); }
      else if (p.inv > 0) continue;
      else if (p.shield) { p.shield--; p.inv = 1.2; killFoe(f, 0); sfx.puff(); if (save.up.bubble >= 1) blast(p.x, p.y - 18); }
      else { p.hit = true; p.vy = Math.max(p.vy, 0); G.shake = .35; sfx.hurt(); burst(p.x, p.y - 18, '#ff4f9a', 16, 240); }
    }
  }

  for (const q of G.parts) { q.vy += 600 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
  for (const t of G.texts) { t.y -= 45 * dt; t.life -= dt; }
  G.shake = Math.max(0, G.shake - dt);

  // Camera only climbs
  const target = p.y - H * 0.45;
  if (target < G.camY) G.camY += (target - G.camY) * Math.min(1, 14 * dt);
  G.camY = Math.min(G.camY, p.y - H * 0.25);

  if (!p.hit) G.height = Math.max(G.height, -p.y);
  G.score = Math.floor(G.height / 10) + G.bonus;
  if (G.score !== G.prevScore) {
    G.prevScore = G.score;
    progress('score', G.score);
  }
  if (G.banner && (G.banner.t -= dt) <= 0) G.banner = null;
  if (G.toast && (G.toast.t -= dt) <= 0) G.toast = null;

  generate();
  const floor = G.camY + H + 80;
  G.plats = G.plats.filter(q => q.y < floor);
  G.items = G.items.filter(i => !i.got && i.y < floor);
  G.foes  = G.foes.filter(f => f.y < floor);
  G.shots = G.shots.filter(s => s.life > 0);
  G.parts = G.parts.filter(q => q.life > 0);
  G.texts = G.texts.filter(t => t.life > 0);

  if (p.y - 40 > G.camY + H) {
    if (G.lives > 0) rescue();
    else onGameOver();
  } else if (zoneAt(G.height) > G.zone) {
    arrive(G.zone + 1);
  }
}
