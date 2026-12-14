import { UPGRADES, SKINS, MISSIONS, ZONES, FISH_PRIZES, CAT_CHANCE, MAPS, DEFAULT_MAP, haptic } from './config.js';
import { save, persist, runtime, fillMissions, saveBest } from './state.js';
import { initAudio, sfx, tone, startAmbient, stopAmbient } from './audio.js';
import { tilt } from './tilt.js';
import { newGame, fly, earn } from './sim.js';
import { preview, previewMap } from './render.js';

export const $ = id => document.getElementById(id);

export const touchDevice = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;

let shopTab = 'up', shopFrom = 'menu';
export function setShopTab(tab){ shopTab = tab; }

let cosTab = 'cats';
export function setCosTab(tab){ cosTab = tab; }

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

// Track the row that was just purchased so the list can flash it.
let justBoughtId = null, justBoughtAt = 0;
const isFresh = id => id === justBoughtId && performance.now() - justBoughtAt < 450;
function markBought(id){ justBoughtId = id; justBoughtAt = performance.now(); }

export function renderShop(){
  refreshMoney();
  document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === shopTab)));
  const list = $('shopList');
  list.textContent = '';
  if (shopTab === 'missions') {
    list.append(...save.missions.map(buildMissionItem));
    return;
  }

  for (const u of UPGRADES) {
    const lv = save.up[u.id], max = lv >= u.cost.length, cost = u.cost[lv];
    const li = document.createElement('li');
    if (isFresh(u.id)) li.classList.add('pop');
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
      save.wallet -= cost; save.up[u.id]++; persist();
      markBought(u.id);
      initAudio(); sfx.power(); haptic(20);
      renderShop();
    }));
    list.appendChild(li);
  }
}

function cosCard(id, picture, name, button, classes){
  const li = document.createElement('li');
  li.className = [...classes, isFresh(id) && 'pop'].filter(Boolean).join(' ');
  const d = document.createElement('div');
  d.textContent = name;
  li.append(picture, d, button);
  return li;
}

function catCard(k){
  const owned = save.skins.includes(k.id), on = save.skin === k.id;
  const label = on ? 'Wearing' : owned ? 'Wear' : k.crate ? 'In crates' : k.cost + ' fish';
  const button = buyButton(label, !on && (owned || (!k.crate && save.wallet >= k.cost)), () => {
    if (!owned) { if (k.crate || save.wallet < k.cost) return; save.wallet -= k.cost; save.skins.push(k.id); }
    markBought(k.id);
    wear(k.id); renderCosmetics();
  });
  return cosCard(k.id, preview(k.id), k.name, button, [on ? 'on' : !owned && k.crate && 'locked', k.ultraRare && 'ultra']);
}

function mapCard(m){
  const owned = m.id === DEFAULT_MAP.id || save.maps.includes(m.id), on = save.map === m.id;
  const label = on ? 'Equipped' : owned ? 'Equip' : m.cost + ' fish';
  const button = buyButton(label, !on && (owned || save.wallet >= m.cost), () => {
    if (!owned) { if (save.wallet < m.cost) return; save.wallet -= m.cost; save.maps.push(m.id); }
    markBought(m.id);
    equipMap(m.id); renderCosmetics();
  });
  return cosCard(m.id, previewMap(m), m.name, button, [on && 'on']);
}

export function renderCosmetics(){
  refreshMoney();
  document.querySelectorAll('[data-cos]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cos === cosTab)));
  const list = $('cosList');
  list.textContent = '';
  list.hidden = cosTab === 'trails';
  list.classList.toggle('maps', cosTab === 'maps');
  $('trailsNote').hidden = cosTab !== 'trails';
  if (cosTab === 'cats') list.append(...SKINS.map(catCard));
  else if (cosTab === 'maps') list.append(...[DEFAULT_MAP, ...MAPS].map(mapCard));
}

export function wear(id){
  save.skin = id; persist(); initAudio(); sfx.meow();
}

export function equipMap(id){
  save.map = id; persist(); initAudio(); sfx.jump();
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
  if (cats.length && Math.random() < CAT_CHANCE) return { cat: cats[Math.floor(Math.random() * cats.length)] };
  return { fish: rollFish() };
}

function slot(prize){
  const d = document.createElement('div');
  d.className = 'slot' + (prize.cat || prize.fish >= 50 ? ' rare' : '') + (prize.cat?.ultraRare ? ' ultra' : '');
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
    ? { cat: cats[Math.floor(Math.random() * cats.length)] }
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
    return cats.length && Math.random() < CAT_CHANCE
      ? { cat: cats[Math.floor(Math.random() * cats.length)] }
      : { fish: rollFish() };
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
      sfx.spring(); sfx.meow(); haptic(50);
      // Reveal flash on the reel (rarity color via CSS)
      const reel = document.querySelector('.reel');
      if (reel) { reel.classList.add('reveal'); setTimeout(() => reel.classList.remove('reveal'), 600); }
      if (prize.cat.winFx === 'unicorn') { $('crate').classList.add('unicorn-win'); sfx.unicornWin?.(); }
    } else {
      $('crateInfo').textContent = `You got ${prize.fish} fish!`;
      sfx.star(); haptic(20);
      if (prize.fish >= 50) sfx.power();
    }
    $('crateInfo').textContent += ' ' + crateText();
    refreshCrates(); refreshMoney();
  }, seconds * 1000 + 100);
}

export function getWon(){ return won; }
export function clearWon(){ won = null; }

export function openShop(tab){ shopFrom = runtime.mode; shopTab = tab; setMode('shop'); renderShop(); }
export function closeShop(){ setMode(shopFrom); refreshMoney(); refreshMissions(); }
export function openCosmetics(){ cosTab = 'cats'; setMode('cosmetics'); renderCosmetics(); }
export function closeCosmetics(){ setMode('menu'); refreshMoney(); }
export function closeCrates(){ spinning = false; spinRun++; setMode('menu'); refreshMoney(); refreshCrates(); }
export function goHome(){ fillMissions(); newGame(); setMode('menu'); refreshMoney(); refreshCrates(); }

export function setMode(m){
  runtime.mode = m;
  $('menu').hidden = m !== 'menu';
  $('paused').hidden = m !== 'paused';
  $('over').hidden = m !== 'over';
  $('shop').hidden = m !== 'shop';
  $('cosmetics').hidden = m !== 'cosmetics';
  $('crate').hidden = m !== 'crate';
  $('pause').hidden = m !== 'play' && m !== 'paused';
  $('fire').hidden = !(m === 'play' && touchDevice && !tilt.on);
  if (m === 'play') startAmbient(); else stopAmbient();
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

  // Animated score count-up
  const target = G.score;
  const el = $('finalScore');
  el.textContent = '0';
  const duration = 700, start = performance.now();
  let lastVal = -1;
  const tick = now => {
    const k = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - k, 3);
    const val = Math.round(target * eased);
    if (val !== lastVal) { el.textContent = val; lastVal = val; }
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  if (record) {
    $('bestLine').textContent = 'New best!';
    $('bestLine').classList.add('shimmer');
    setTimeout(() => { sfx.newBest(); haptic(40); }, duration + 120);
  } else {
    $('bestLine').textContent = 'Best: ' + runtime.best;
    $('bestLine').classList.remove('shimmer');
  }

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
