import { UPGRADES, SKINS, MISSIONS, ZONES, MAPS, DEFAULT_MAP } from './config.js';

const count = v => Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

function loadSave(){
  let s = {};
  try {
    // Older saves end in "|<checksum>". Strip it and read the JSON.
    const raw = localStorage.getItem('kitty-save');
    if (raw) s = JSON.parse(raw.replace(/\|[0-9a-f]+$/, '')) || {};
  } catch (e) {}
  
  const up = {};
  for (const u of UPGRADES) up[u.id] = Math.min(count(s.up && s.up[u.id]), u.cost.length);
  const skins = SKINS.map(k => k.id).filter(id => id === 'ginger' || (Array.isArray(s.skins) && s.skins.includes(id)));
  const maps = MAPS.map(m => m.id).filter(id => Array.isArray(s.maps) && s.maps.includes(id));
  return {
    wallet: count(s.wallet), up, skins, crates: count(s.crates),
    skin: skins.includes(s.skin) ? s.skin : 'ginger',
    maps, map: maps.includes(s.map) ? s.map : DEFAULT_MAP.id,
    done: count(s.done), bestZone: Math.min(count(s.bestZone), ZONES.length - 1),
    missions: (Array.isArray(s.missions) ? s.missions : []).filter(m => m && MISSIONS[m.id] && m.n > 0).slice(0, 3),
  };
}

export const save = loadSave();

export const activeMap = () => MAPS.find(m => m.id === save.map) || DEFAULT_MAP;

export function persist(){
  try { localStorage.setItem('kitty-save', JSON.stringify(save)); } catch (e) {}
}

export function loadBest(){
  try { return Number(localStorage.getItem('pip-best')) || 0; } catch (e) { return 0; }
}

export function saveBest(v){
  try { localStorage.setItem('pip-best', String(v)); } catch (e) {}
}

export function fillMissions(){
  const kept = save.missions.filter(m => !m.done);
  const just = save.missions.filter(m => m.done).map(m => m.id);
  const order = ['fish', 'score', 'spring', 'foes', 'power', 'yarn', 'cloud', 'firefly'];
  const tier = Math.floor(save.done / 3);
  for (let i = 0; kept.length < 3 && i < order.length * 2; i++) {
    const id = order[(save.done + i) % order.length], def = MISSIONS[id];
    if (kept.some(m => m.id === id) || (i < order.length && just.includes(id))) continue;
    if (def.zone && save.bestZone < def.zone) continue;
    kept.push({ id, n: def.n(tier), have: 0, reward: Math.min(15 + 5 * tier, 50), done: false });
  }
  save.missions = kept;
  persist();
}
fillMissions();

export const runtime = {
  H: 700,
  G: null,
  mode: 'menu',
  best: loadBest(),
  input: { left: false, right: false, fire: false },
};
