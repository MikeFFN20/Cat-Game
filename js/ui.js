import { UPGRADES, SKINS, MISSIONS, ZONES, FISH_PRIZES, CAT_CHANCE } from './config.js';
import { save, persist, runtime, fillMissions, saveBest } from './state.js';
import { initAudio, sfx, tone } from './audio.js';
import { tilt } from './tilt.js';
import { newGame, fly, earn } from './sim.js';
import { preview } from './render.js';

export const $ = id => document.getElementById(id);

export const touchDevice = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

let shopTab = 'up', shopFrom = 'menu';
export function setShopTab(tab){ shopTab = tab; }

export function refreshMoney(){
  document.querySelectorAll('[data-wallet]').forEach(el => el.textContent = save.wallet + ' fish');
}

function buildMissionItem(m){
  const li = document.createElement('li');
  if (m.done) li.className = 'done';
  const info = document.createElement('div');
  info.textContent = MISSIONS[m.id].text(m.n);
  const sub = document.createElement('small');
  sub.textContent = m.done ? 'Done! New mission next run' : `${m.have} of ${m.n}`;
  info.appendChild(sub);
  const reward = document.createElement('b');
  reward.textContent = `+${m.reward} fish`;
  li.append(info, reward);
  return li;
}

export function refreshMissions(){
  document.querySelectorAll('[data-missions]').forEach(el => {
    el.textContent = '';
    el.append(...save.missions.map(buildMissionItem));
  });
}

function buyButton(label, enabled, onclick){
  const b = document.createElement('button');
  b.className = 'buy'; b.textContent = label; b.disabled = !enabled; b.onclick = onclick;
  return b;
}

export function renderShop(){
  refreshMoney();
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === shopTab)));
  const list = $('shopList');
  list.textContent = '';
  list.classList.toggle('grid', shopTab === 'skins');
  $('shopTitle').textContent = shopTab === 'skins' ? 'Your Cats' : 'Kitty Shop';
  if (shopTab === 'missions') {
    list.append(...save.missions.map(buildMissionItem));
    return;
  }

  if (shopTab === 'up') {
    for (const u of UPGRADES) {
      const lv = save.up[u.id], max = lv >= u.cost.length, cost = u.cost[lv];
      const li = document.createElement('li');
      const d = document.createElement('div');
      d.append(document.createTextNode(u.name + ' '));
      const pips = document.createElement('span');
      pips.className = 'pips';
      pips.textContent = '●'.repeat(lv) + '○'.repeat(u.cost.length - lv);
      const sub = document.createElement('small');
      sub.textContent = max ? 'Fully upgraded' : u.text[lv];
      d.append(pips, sub);

      li.append(d, buyButton(max ? 'Max' : cost + ' fish', !max && save.wallet >= cost, () => {
        if (save.wallet < cost || save.up[u.id] !== lv) return;
        save.wallet -= cost; save.up[u.id]++; persist(); initAudio(); sfx.power(); renderShop();
      }));
      list.appendChild(li);
    }
  } else {
    for (const k of SKINS) {
      const owned = save.skins.includes(k.id), on = save.skin === k.id;
      const label = on ? 'Wearing' : owned ? 'Wear' : k.crate ? 'In crates' : k.cost + ' fish';
      const li = document.createElement('li');
      const d = document.createElement('div');
      d.textContent = k.name;
      li.append(preview(k.id), d, buyButton(label, !on && (owned || (!k.crate && save.wallet >= k.cost)), () => {
        if (!owned) { if (k.crate || save.wallet < k.cost) return; save.wallet -= k.cost; save.skins.push(k.id); }
        wear(k.id); renderShop();
      }));
      li.className = (on ? 'on' : !owned && k.crate ? 'locked' : '') + (k.ultraRare ? ' ultra' : '');
      list.appendChild(li);
    }
  }
}

export function wear(id){
  save.skin = id; persist(); initAudio(); sfx.meow();
}

let spinning = false, won = null, spinRun = 0;
const lockedCats = () => SKINS.filter(k => k.crate && !save.skins.includes(k.id));

function rollFish(){
  let r = Math.random() * 100;
  for (const [n, pct] of FISH_PRIZES) if ((r -= pct) < 0) return n;
  return 5;
}

function rollPrize(){
  const cats = lockedCats();
  if (cats.length && Math.random() < CAT_CHANCE) {
    const cat = cats[Math.floor(Math.random() * cats.length)];
    return { cat, ultraRare: !!cat.ultraRare };
  }
  return { fish: rollFish() };
}

function slot(prize){
  const d = document.createElement('div');
  d.className = 'slot' + (prize.cat || prize.fish >= 50 ? ' rare' : '') + (prize.cat?.ultraRare || prize.ultraRare ? ' ultra' : '');
  if (prize.cat) {
    const name = document.createElement('small');
    name.textContent = prize.cat.name;
    d.append(preview(prize.cat.id), name);
  } else {
    d.textContent = String(prize.fish);
    const sub = document.createElement('small');
    sub.textContent = 'fish';
    d.appendChild(sub);
  }
  return d;
}

function crateText(){ return save.crates === 1 ? 'You have 1 crate.' : `You have ${save.crates || 'no'} crates.`; }

export function refreshCrates(){
  $('crateButton').textContent = save.crates ? `Crates (${save.crates})` : 'Crates';
  $('spin').disabled = spinning || !save.crates;
}

export function openCrates(){
  spinning = false; won = null; spinRun++;
  $('wear').hidden = true;
  $('crate').classList.remove('unicorn-win');
  $('crateInfo').textContent = crateText() + (save.crates ? '' : ' Look for them from 800 points up.');
  const strip = $('strip');
  strip.style.transition = 'none'; strip.style.transform = 'none'; strip.textContent = '';
  const cats = lockedCats();
  const midSlot = cats.length
    ? (() => { const c = cats[Math.floor(Math.random() * cats.length)]; return { cat: c, ultraRare: !!c.ultraRare }; })()
    : { fish: 25 };
  strip.append(slot({ fish: 10 }), slot(midSlot), slot({ fish: 50 }));
  setMode('crate'); refreshCrates();
}

export function spin(){
  if (spinning || save.crates < 1 || runtime.mode !== 'crate') return;
  spinning = true; initAudio();
  const run = ++spinRun;
  const prize = rollPrize();
  save.crates--;
  if (prize.cat) save.skins.push(prize.cat.id); else save.wallet += prize.fish;
  persist();

  const filler = () => {
    const cats = lockedCats();
    if (cats.length && Math.random() < CAT_CHANCE) {
      const c = cats[Math.floor(Math.random() * cats.length)];
      return { cat: c, ultraRare: !!c.ultraRare };
    }
    return { fish: rollFish() };
  };
  const STOP = 34, items = Array.from({ length: STOP + 2 }, (_, i) => i === STOP ? prize : filler());
  const strip = $('strip');
  strip.textContent = ''; strip.append(...items.map(slot));
  strip.style.transition = 'none'; strip.style.transform = 'translateY(0)';
  $('wear').hidden = true; $('crateInfo').textContent = 'Spinning...';
  refreshCrates();

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const seconds = still ? 0 : 4.2;
  strip.getBoundingClientRect();
  strip.style.transition = `transform ${seconds}s cubic-bezier(.12,.68,.16,1)`;
  strip.style.transform = `translateY(${-(STOP - 1) * 92}px)`;

  let lastSlot = 0;
  const tick = () => {
    if (run !== spinRun || !spinning) return;
    const y = new DOMMatrixReadOnly(getComputedStyle(strip).transform).m42, n = Math.round(-y / 92);
    if (n !== lastSlot) { lastSlot = n; tone(700, 500, .04, 'square', .03); }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  setTimeout(() => {
    if (run !== spinRun) return;
    spinning = false;
    if (prize.cat) {
      won = prize.cat.id; $('wear').hidden = false;
      $('crateInfo').textContent = `New cat: ${prize.cat.name}!`;
      if (prize.cat.winFx === 'unicorn') {
        $('crate').classList.add('unicorn-win');
        if (sfx.unicornWin) sfx.unicornWin();
      }
      sfx.spring(); sfx.meow();
    }
    else { $('crateInfo').textContent = `You got ${prize.fish} fish!`; sfx.star(); if (prize.fish >= 50) sfx.power(); }
    $('crateInfo').textContent += ' ' + crateText();
    refreshCrates(); refreshMoney();
  }, seconds * 1000 + 100);
}

export function getWon(){ return won; }
export function clearWon(){ won = null; }

export function openShop(tab){ shopFrom = runtime.mode; shopTab = tab; setMode('shop'); renderShop(); }
export function closeShop(){ setMode(shopFrom); refreshMoney(); refreshMissions(); }
export function closeCrates(){ spinning = false; spinRun++; $('crate').classList.remove('unicorn-win'); setMode('menu'); refreshMoney(); refreshCrates(); }
export function goHome(){ fillMissions(); newGame(); setMode('menu'); refreshMoney(); refreshCrates(); }

export function setMode(m){
  runtime.mode = m;
  $('menu').hidden = m !== 'menu';
  $('paused').hidden = m !== 'paused';
  $('over').hidden = m !== 'over';
  $('shop').hidden = m !== 'shop';
  $('crate').hidden = m !== 'crate';
  $('pause').hidden = m !== 'play' && m !== 'paused';
  $('fire').hidden = !(m === 'play' && touchDevice && !tilt.on);
  if (m === 'paused') {
    $('swap').textContent = tilt.on ? 'Switch to touch' : 'Switch to tilt';
    $('invert').hidden = !tilt.on;
  }
}

export const keys = new Set(), pointers = new Map();
export function releaseAll(){
  runtime.input.left = runtime.input.right = runtime.input.fire = false;
  keys.clear();
  pointers.clear();
}

export function keepAwake(){
  if (touchDevice && navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {});
}

export function startGame(){
  initAudio(); keepAwake(); releaseAll(); fillMissions();
  for (const m of save.missions) if (MISSIONS[m.id].run) m.have = 0;
  newGame();
  if (save.up.head) { fly([0, 2, 3.8, 6][save.up.head]); runtime.G.p.vy = -760; }
  setMode('play');
  if (document.activeElement) document.activeElement.blur();
}

export function endGame(quit = false){
  const G = runtime.G;
  const record = G.score > runtime.best;
  const distance = Math.floor(G.score / 100);
  if (distance) earn(distance);
  if (record) { runtime.best = G.score; saveBest(runtime.best); }
  $('overTitle').textContent = quit ? 'Run ended' : G.p.hit ? 'Cucumber!' : 'Mrrow, you fell';
  $('finalScore').textContent = G.score;
  $('bestLine').textContent = record ? 'New best!' : 'Best: ' + runtime.best;
  $('runLine').textContent = 'Reached ' + ZONES[G.zone].name + '. Earned ' + G.fish + ' fish' + (distance ? ', ' + distance + ' of them for your score.' : '.') + (G.gotCrates ? (G.gotCrates > 1 ? ' Your ' + G.gotCrates + ' crates are' : ' Your crate is') + ' waiting in the main menu.' : '');
  refreshMoney(); refreshMissions();
  G.overDelay = performance.now() + 500;
  releaseAll(); setMode('over');
}

export function togglePause(){
  if (runtime.mode === 'play') {
    saveBest(Math.max(runtime.best, runtime.G.score));
    releaseAll(); refreshMissions(); setMode('paused');
  }
  else if (runtime.mode === 'paused' && $('rotate').hidden) { releaseAll(); keepAwake(); setMode('play'); }
}

/* ---------- Main Menu Clean Icons + 2x2 layout ---------- */
function injectMenuStyles(){
  if ($('menuCleanStyle')) return;
  const st = document.createElement('style');
  st.id = 'menuCleanStyle';
  st.textContent = `
    .menu-actions {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-top: 12px;
    }
    .menu-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 4px;
      min-height: 62px;
      padding: 8px 10px;
      border-radius: 18px;
      border: 2px solid #ff8fc7;
      background: #fff4f8;
      color: #5a1f4c;
      font-weight: 700;
      font-size: 14px;
      cursor: pointer;
      box-shadow: 0 3px 0 #e87fb5;
    }
    .menu-btn:active { transform: translateY(1px); }
    .menu-btn .menu-ico {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      line-height: 0;
    }
    .menu-btn .menu-ico canvas,
    .menu-btn .menu-ico img {
      width: 28px;
      height: 28px;
      border-radius: 50%;
    }
    .menu-btn svg { width: 26px; height: 26px; display: block; }
    .menu-btn.ultra {
      border-color: #ff5fd0;
      box-shadow: 0 0 10px #ff5fd0aa, 0 3px 0 #e87fb5;
    }
  `;
  document.head.appendChild(st);
}

function drawCrateIcon(){
  const c = document.createElement('canvas');
  c.width = c.height = 56;
  const x = c.getContext('2d');
  x.scale(1.4, 1.4);
  const rr = (rx, ry, rw, rh, r, fill) => {
    x.fillStyle = fill; x.beginPath();
    x.moveTo(rx + r, ry);
    x.arcTo(rx + rw, ry, rx + rw, ry + rh, r);
    x.arcTo(rx + rw, ry + rh, rx, ry + rh, r);
    x.arcTo(rx, ry + rh, rx, ry, r);
    x.arcTo(rx, ry, rx + rw, ry, r);
    x.fill();
  };
  rr(2, 4, 36, 32, 5, '#7a4a20');
  rr(5, 7, 30, 26, 3, '#d99a4e');
  rr(2, 15, 36, 6, 1, '#ffd35c');
  rr(16, 4, 8, 32, 1, '#ffd35c');
  return c;
}

function makeCatMenuIcon(){
  const c = preview(save.skin);
  c.className = 'menu-cat-canvas';
  return c;
}

function svgShop(){
  return `<svg viewBox="0 0 24 24" fill="none" stroke="#5a1f4c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M3 9l1.5-4h15L21 9"/>
    <path d="M4 9v10h16V9"/>
    <path d="M9 19v-6h6v6"/>
  </svg>`;
}

function svgMission(){
  return `<svg viewBox="0 0 24 24" fill="none" stroke="#5a1f4c" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M6 3h9l4 4v14H6z"/>
    <path d="M15 3v4h4"/>
    <path d="M9 12h7M9 16h5"/>
  </svg>`;
}

function makeMenuBtn(el, label, iconNode){
  if (!el) return null;
  el.classList.add('menu-btn');
  el.textContent = '';
  const ico = document.createElement('span');
  ico.className = 'menu-ico';
  if (iconNode) ico.appendChild(iconNode);
  const txt = document.createElement('span');
  txt.textContent = label;
  el.append(ico, txt);
  return el;
}

function wireMenuIcons(){
  injectMenuStyles();
  const card = document.querySelector('#menu .card');
  if (!card) return;

  const cratesBtn = $('crateButton');
  const catsBtn = document.querySelector('[data-shop="skins"]');
  const shopBtn = document.querySelector('[data-shop="up"]');
  const missionsBtn = document.querySelector('[data-shop="missions"]');

  card.querySelectorAll('.row').forEach(r => {
    if (r.contains(cratesBtn) || r.contains(catsBtn) || r.contains(shopBtn) || r.contains(missionsBtn)) r.remove();
  });

  makeMenuBtn(cratesBtn, 'Crates', drawCrateIcon());
  makeMenuBtn(catsBtn, 'Cats', makeCatMenuIcon());
  makeMenuBtn(shopBtn, 'Shop', (() => { const s = document.createElement('span'); s.innerHTML = svgShop(); return s.firstElementChild; })());
  makeMenuBtn(missionsBtn, 'Missions', (() => { const s = document.createElement('span'); s.innerHTML = svgMission(); return s.firstElementChild; })());

  const grid = document.createElement('div');
  grid.className = 'menu-actions';
  if (catsBtn) grid.appendChild(catsBtn);
  if (shopBtn) grid.appendChild(shopBtn);
  if (cratesBtn) grid.appendChild(cratesBtn);
  if (missionsBtn) grid.appendChild(missionsBtn);

  const playBtn = !$('start').hidden ? $('start') : (!$('startTilt').hidden ? $('startTilt') : $('startTouch'));
  (playBtn || $('start')).insertAdjacentElement('afterend', grid);
}

wireMenuIcons();
refreshMoney();
refreshCrates();
