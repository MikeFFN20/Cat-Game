import {
  W, GRAV, JUMP, SPRING, STOMP, MAXFALL, MAXVX, ACCEL, FRICTION,
  ZONES, REWARDS, ZONE_FISH, zoneAt, MISSIONS,
  CRATE_CHANCE, CRATE_FROM, CRATE_EVERY, CRATE_LEAD, CRATE_SPREAD,
  rand, clamp, wrap, wrapDx, skinById, haptic
} from './config.js';
import { save, persist, runtime } from './state.js';
import { sfx } from './audio.js';
import { tilt } from './tilt.js';

let onGameOver = () => {};
export function setGameOverHandler(fn){ onGameOver = fn; }

export function makePlat(x, y, w, type){
  return { x, y, w, type, vx: 0, dip: 0, dipV: 0, dead: false, fall: 0, spring: false, sprung: 0, wobble: 0, seed: Math.random() * 100 };
}

export function newGame(){
  const G = {
    p: { x: W / 2, y: -1, vx: 0, vy: -JUMP, face: 1, squash: 0, squashV: 0, fly: 0, postFlightBounce: false, shield: 0, inv: 0, hit: false, spin: 0 },
    camY: -runtime.H * 0.78, height: 0, bonus: 0, score: 0, time: 0, cool: 0, shake: 0, overDelay: 0,
    plats: [], items: [], foes: [], shots: [], parts: [], texts: [],
    flyers: [], freeze: 0, flash: 0, lastMilestone: 0, lastPerfectAt: -10,
    scorePopAt: -10, fishPopAt: -10, _lastScore: 0, _lastFish: 0,
    pathY: 0, pathX: W / 2, prevPathSolid: true,
    lastFoe: -1500, lastPower: -600, lastRock: 0,
    zone: 0, magnet: false, bouncy: false, fish: 0, kills: 0, lives: save.up.lives, banner: null, toast: null,
    wind: { t: 4, dir: 1, force: 0 }, drop: { t: 4, warn: 0, x: 0 },
    crateAt: 0, crateWindow: CRATE_FROM, gotCrates: 0,
    combo: 0, comboTimer: 0,
  };
  runtime.G = G;
  G.plats.push(makePlat(W / 2 - 60, 0, 120, 'grass'));
  generate();
}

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
    if (zone >= 1 && h > 2000 && G.prevPathSolid && Math.random() < 0.04) {
      type = 'golden';
    } else if (h > 900 && r < (zone === 0 ? 0.07 : 0.1 + 0.28 * d)) {
      type = 'mover';
    } else if (zone >= 2 && G.prevPathSolid && r > (zone === 2 ? 0.78 : 0.92 - 0.12 * d)) {
      type = 'cloud';
    }

    const maxGap = (!G.prevPathSolid || type === 'cloud' || type === 'golden') ? 76 : (82 + 50 * d);
    const minGap = (!G.prevPathSolid || type === 'cloud' || type === 'golden') ? 46 : (48 + 52 * d);
    const gap = rand(minGap, Math.max(minGap + 4, maxGap));
    const y = G.pathY - gap;

    const p = makePlat(x, y, w, type);
    if (type === 'mover') p.vx = (Math.random() < .5 ? -1 : 1) * rand(45, 70 + 70 * d);
    G.plats.push(p);

    if (type === 'grass') {
      const q = Math.random(), luck = save.up.luck;
      const springRate = 0.048;
      const powerRate = 0.062 + 0.016 * luck;
      if (G.crateAt && G.score >= G.crateAt) {
        G.items.push({ x: x + w / 2, y: y - 34, type: 'crate', t: 0 });
        G.crateAt = 0;
      } else if (h > 400 && q < springRate) {
        p.spring = true;
      } else if (h > 900 && q < springRate + powerRate && h - G.lastPower > 1350 - 130 * luck) {
        G.items.push({ x: x + w / 2, y: y - 30, type: Math.random() < .42 ? 'seed' : 'bubble', t: 0 });
        G.lastPower = h;
      } else if (q > 0.82) {
        G.items.push({ x: x + w / 2, y: y - 34, type: 'star', t: rand(0, 6) });
      }
    }

    if (zone === 3 && Math.random() < 0.16) {
      G.items.push({ x: rand(20, W - 20), y: y - rand(40, 70), type: 'glow', t: rand(0, 6) });
    }

    if (zone >= 1 && gap > 68 && Math.random() < 0.3) {
      const bx = wrap(x + rand(110, W - 110));
      G.plats.push(makePlat(clamp(bx, 4, W - w - 4), prevY - gap * rand(.4, .6), w, 'plank'));
    }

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

    G.prevPathSolid = type !== 'cloud' && type !== 'golden';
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

/* Per-cat particles are defined in config.js */
function spawnSkinEffect(x, y, mode = 'jump'){
  const G = runtime.G, fx = skinById(save.skin).particles;
  if (!fx) return;
  const n = mode === 'spring' ? 8 : 4;
  const [top, bottom] = fx.dy || [0, 0];
  for (let i = 0; i < n; i++) {
    G.parts.push({
      x: x + rand(-fx.dx, fx.dx), y: y + rand(top, bottom),
      vx: rand(-fx.vx, fx.vx), vy: rand(...fx.vy),
      life: rand(...fx.life), max: fx.life[1],
      color: fx.colors[i % fx.colors.length], r: rand(...fx.r), shape: fx.shape,
    });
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

/* earn() now optionally spawns a "flyer" particle that arcs to the HUD fish counter. */
export function earn(n, from){
  const G = runtime.G;
  G.fish += n; save.wallet += n;
  if (from && runtime.mode === 'play') G.flyers.push({ x: from.x, y: from.y, t: 0, n });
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
      sfx.power(); haptic(25); persist();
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
  p.postFlightBounce = true;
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
  G.flash = 0.4;
  sfx.power(); haptic(40);
}

function rescue(){
  const G = runtime.G, p = G.p;
  G.lives--;
  Object.assign(p, { y: G.camY + runtime.H * .7, vx: 0, vy: -760, hit: false, spin: 0, inv: 2.8, postFlightBounce: false });
  fly(1.8);
  p.postFlightBounce = false;
  G.foes = G.foes.filter(f => f.y < G.camY - 100);
  G.toast = { str: 'Nine Lives! Back you go', t: 2.2 };
  sfx.power(); sfx.meow();
}

export function update(dt){
  if (runtime.mode !== 'play') return;
  const G = runtime.G, p = G.p, H = runtime.H, input = runtime.input;
  G.time += dt;

  if (G.comboTimer > 0) {
    G.comboTimer -= dt;
    if (G.comboTimer <= 0) G.combo = 0;
  }

  if (G.flash > 0) G.flash = Math.max(0, G.flash - dt);

  /* Hitstop: pause gameplay for a beat on big impacts, but keep particles,
     texts, banner/toast, camera shake, and flyers alive so the moment reads. */
  if (G.freeze > 0) {
    G.freeze -= dt;
    for (const q of G.parts) { q.vy += 600 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
    G.parts = G.parts.filter(q => q.life > 0);
    for (const t of G.texts) { t.y -= 45 * dt; t.life -= dt; }
    G.texts = G.texts.filter(t => t.life > 0);
    for (const f of G.flyers) f.t += dt;
    G.flyers = G.flyers.filter(f => f.t < 0.45);
    G.shake = Math.max(0, G.shake - dt);
    if (G.banner && (G.banner.t -= dt) <= 0) G.banner = null;
    if (G.toast && (G.toast.t -= dt) <= 0) G.toast = null;
    return;
  }

  const w = G.wind;
  w.t -= dt;
  if (w.t < -2.2) { w.t = rand(4, 7); w.dir = Math.random() < .5 ? -1 : 1; }
  w.force = G.zone === 2 && w.t < 0 ? w.dir * 120 * Math.sin(Math.PI * clamp(-w.t / 2.2, 0, 1)) : 0;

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
      const { trail } = skinById(save.skin);
      G.parts.push({ x: p.x + rand(-10, 10), y: p.y, vx: rand(-30, 30), vy: rand(80, 200), life: .42, max: .42, color: trail.color, r: 3.2, shape: trail.shape });
    }
    if (p.fly <= 0) p.inv = Math.max(p.inv, .8);
  } else p.vy = Math.min(p.vy + GRAV * dt, MAXFALL);
  p.y += p.vy * dt;

  const windPush = p.hit ? 0 : w.force;
  const totalVx = clamp(p.vx + windPush, -MAXVX, MAXVX);
  p.x = wrap(p.x + totalVx * dt);

  p.inv = Math.max(0, p.inv - dt);
  if (p.hit) p.spin += 9 * dt;

  p.squashV += (-420 * p.squash - 16 * p.squashV) * dt;
  p.squash += p.squashV * dt;

  const skin = skinById(save.skin);
  if (skin.ambient && Math.random() < skin.ambient.rate) {
    const trail = !!skin.ambient.colors, colors = skin.ambient.colors || skin.particles.colors;
    G.parts.push({ x: p.x + (trail ? rand(-8, 8) : rand(-22, 22)), y: p.y - (trail ? 0 : rand(0, 48)),
      vx: trail ? rand(-20, 20) : rand(-18, 18), vy: trail ? rand(20, 60) : rand(-30, 20),
      life: trail ? rand(.3, .5) : rand(.25, .45), max: trail ? .5 : .45,
      color: colors[Math.floor(Math.random() * colors.length)], r: trail ? rand(1.5, 2.5) : rand(1.6, 2.6), shape: 'star' });
  }

  for (const q of G.plats) {
    if (q.type === 'mover') {
      q.x += q.vx * dt;
      if (q.x < 4) { q.x = 4; q.vx = Math.abs(q.vx); }
      if (q.x > W - q.w - 4) { q.x = W - q.w - 4; q.vx = -Math.abs(q.vx); }
    }
    q.dipV += (-300 * q.dip - 13 * q.dipV) * dt;
    q.dip += q.dipV * dt;
    q.sprung = Math.max(0, q.sprung - dt);
    if (q.wobble > 0) {
      q.wobble -= dt;
      if (q.wobble <= 0 && !q.dead) {
        q.dead = true;
        burst(q.x + q.w / 2, q.y + 6, '#c99562', 12, 150);
      }
    }
    if (q.dead) { q.fall += 900 * dt; q.y += q.fall * dt; }
  }

  if (p.vy > 0 && !p.hit && p.fly <= 0) {
    let land = null;
    for (const q of G.plats) {
      if (q.dead || q.wobble > 0 || prevY > q.y || p.y < q.y) continue;
      if (Math.abs(wrapDx(p.x, q.x + q.w / 2)) > q.w / 2 + 12) continue;
      if (!land || q.y < land.y) land = q;
    }
    if (land) {
      if (land.type === 'plank') {
        if (p.postFlightBounce) {
          land.dead = true;
          p.postFlightBounce = false;
          p.y = land.y;
          bounce(JUMP);
          sfx.jump();
          sfx.crack();
          burst(land.x + land.w / 2, land.y + 6, '#c99562', 12, 150);
        } else {
          // Anticipation: wobble for a beat before it gives way.
          if (!land.wobble && !land.dead) {
            land.wobble = 0.12;
            sfx.crack();
          }
        }
      } else {
        p.postFlightBounce = false;
        p.y = land.y;
        land.dipV = 150;

        // Perfect landing — dead-centre hit on a solid platform (tight window).
        const centerOff = Math.abs(wrapDx(p.x, land.x + land.w / 2));
        if (centerOff < land.w * 0.12 && (land.type === 'grass' || land.type === 'mover') && G.time - G.lastPerfectAt > 0.5) {
          G.lastPerfectAt = G.time;
          G.bonus += 25;
          floatText(p.x, p.y - 40, 'PERFECT!');
          burst(p.x, p.y, '#ffd35c', 12, 220);
          sfx.star(1.4);
          haptic(15);
        }

        if (land.spring) {
          land.sprung = .4; progress('spring');
          bounce(G.bouncy ? SPRING * 1.22 : SPRING);
          sfx.spring(); sfx.meow();
          burst(p.x, p.y, '#dcc2ff', 10);
          haptic(15);
        } else {
          bounce(JUMP);
          sfx.jump();
          burst(p.x, p.y, land.type === 'cloud' ? '#ffffff' : '#ffc0da', 5, 90);
        }
        if (land.type === 'cloud') {
          land.dead = true; progress('cloud'); sfx.puff();
          burst(land.x + land.w / 2, land.y + 5, '#ffffff', 14, 130);
        } else if (land.type === 'golden') {
          land.dead = true;
          earn(3, { x: land.x + land.w / 2, y: land.y });
          burst(land.x + land.w / 2, land.y, '#ffd35c', 20, 260);
          floatText(land.x + land.w / 2, land.y - 30, '+3 fish');
          sfx.star();
        }
      }
    }
  }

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
        G.combo = Math.min(G.combo + 1, 5);
        G.comboTimer = 2.5;
        const gain = G.combo;
        earn(gain, { x: it.x, y: it.y });
        G.bonus += 25 * gain;
        floatText(it.x, it.y, `+${gain} fish`);
        burst(it.x, it.y, '#ffd35c', 9);
        sfx.star(1 + (G.combo - 1) * 0.15);
        haptic(10);
      }
      if (it.type === 'crate') {
        save.crates++; persist(); G.gotCrates++;
        G.toast = { str: 'You found a crate!', t: 2.6 };
        burst(it.x, it.y, '#ffd35c', 22, 260); sfx.power(); sfx.meow(); haptic(40);
      }
      if (it.type === 'glow') { G.bonus += 15; floatText(it.x, it.y, '+15'); burst(it.x, it.y, '#e8ff8a', 10); progress('firefly'); sfx.star(); }
      if (it.type === 'seed') { fly(2.4 + .5 * save.up.wings); progress('power'); sfx.power(); haptic(20); }
      if (it.type === 'bubble') { p.shield = bubbleHits(); progress('power'); sfx.power(); haptic(20); }
    }
  }

  G.cool -= dt;
  if ((input.fire || G.queued) && G.cool <= 0 && !p.hit) { G.queued = false; throwYarn(); }
  for (const s of G.shots) {
    s.y -= 900 * dt; s.x = wrap(s.x + s.vx * dt); s.life -= dt;
    // Yarn trail — leaves a fading thread in the cat's yarn colours.
    if (Math.random() < 0.5) {
      const [yb] = skinById(save.skin).yarn;
      G.parts.push({ x: s.x + rand(-3, 3), y: s.y + rand(-3, 3), vx: rand(-20, 20), vy: rand(-30, 30), life: .25, max: .25, color: yb, r: 2.5 });
    }
  }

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
      killFoe(f, 50); sfx.stomp(); haptic(15); break;
    }
    if (f.dead || p.hit) continue;
    if (Math.abs(wrapDx(p.x, f.x)) < 30 && Math.abs((p.y - 18) - f.y) < 32) {
      if (p.fly > 0 || p.vy < -900) { killFoe(f, 50); sfx.stomp(); haptic(15); }
      else if (f.type !== 'rock' && p.vy > 0 && prevY <= f.y + (f.type === 'drop' ? 8 : 0)) {
        killFoe(f, 100); bounce(STOMP); sfx.stomp();
        G.freeze = 0.08; haptic(30);
      }
      else if (p.inv > 0) continue;
      else if (p.shield) {
        p.shield--; p.inv = 1.2; killFoe(f, 0); sfx.puff();
        G.freeze = 0.08; haptic(20);
        if (save.up.bubble >= 1) blast(p.x, p.y - 18);
      }
      else {
        p.hit = true; p.vy = Math.max(p.vy, 0); G.shake = .35;
        G.combo = 0; G.comboTimer = 0; // getting hit breaks the streak
        sfx.hurt(); haptic(60);
        burst(p.x, p.y - 18, '#ff4f9a', 16, 240);
      }
    }
  }

  for (const q of G.parts) { q.vy += 600 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; }
  for (const t of G.texts) { t.y -= 45 * dt; t.life -= dt; }
  for (const f of G.flyers) f.t += dt;
  G.flyers = G.flyers.filter(f => f.t < 0.45);
  G.shake = Math.max(0, G.shake - dt);

  const target = p.y - H * 0.45;
  if (target < G.camY) G.camY += (target - G.camY) * Math.min(1, 14 * dt);
  G.camY = Math.min(G.camY, p.y - H * 0.25);

  if (!p.hit) G.height = Math.max(G.height, -p.y);

  const newScore = Math.floor(G.height / 10) + G.bonus;
  if (newScore !== G.score) {
    G.score = newScore;
    progress('score', G.score);

    // Milestone celebration every 1,000 points.
    const milestone = Math.floor(newScore / 1000);
    if (milestone > G.lastMilestone) {
      G.lastMilestone = milestone;
      for (let i = 0; i < 40; i++) {
        G.parts.push({
          x: rand(0, W), y: p.y + rand(-20, 100),
          vx: rand(-150, 150), vy: rand(-400, -200),
          life: rand(.7, 1.2), max: 1.2,
          color: ['#ff4f9a', '#ffd35c', '#7fe0c0', '#8fb8ff'][i % 4],
          r: rand(3, 5),
        });
      }
      sfx.power(); haptic(30);
    }
  }

  // Track HUD pops (see drawHud in render.js).
  if (G.fish !== G._lastFish) { G._lastFish = G.fish; G.fishPopAt = G.time; }
  if (newScore !== G._lastScore) { G._lastScore = newScore; G.scorePopAt = G.time; }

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
