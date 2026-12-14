/*
 * [AI FOOTNOTE] See AI_NOTES.md in the project root for full architecture & invariants.
 * Non-runtime documentation comment; does not affect execution.
 */
import { UPGRADES, SKINS, MISSIONS, ZONES } from './config.js';

const count = v => Number.isFinite(v) && v > 0 ? Math.floor(v) : 0;

// Simple string hashing function for tamper detection
function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16);
}

const SECRET = 'kitty_secret_salt_2024'; // Change this to your own random string

function loadSave(){
  let s = {};
  try { 
    const raw = localStorage.getItem('kitty-save');
    if (raw) {
      const parts = raw.split('|');
      if (parts.length === 2) {
        // 1. Check if it's the new secure format
        if (hash(parts[0] + SECRET) === parts[1]) {
          s = JSON.parse(parts[0]) || {};
        }
      } else {
        // 2. It's the old un-hashed format. Migrate it!
        try {
          s = JSON.parse(raw) || {};
          // We don't persist here; the game will automatically persist the new format
          // the moment the player earns a fish, buys an upgrade, etc.
        } catch(e) {}
      }
    }
  } catch (e) {}
  
  const up = {};
  for (const u of UPGRADES) up[u.id] = Math.min(count(s.up && s.up[u.id]), u.cost.length);
  const skins = SKINS.map(k => k.id).filter(id => id === 'ginger' || (Array.isArray(s.skins) && s.skins.includes(id)));
  return {
    wallet: count(s.wallet), up, skins, crates: count(s.crates),
    skin: skins.includes(s.skin) ? s.skin : 'ginger',
    done: count(s.done), bestZone: Math.min(count(s.bestZone), ZONES.length - 1),
    missions: (Array.isArray(s.missions) ? s.missions : []).filter(m => m && MISSIONS[m.id] && m.n > 0).slice(0, 3),
  };
}

export const save = loadSave();

export function persist(){
  try { 
    const data = JSON.stringify(save);
    const signed = data + '|' + hash(data + SECRET);
    localStorage.setItem('kitty-save', signed); 
  } catch (e) {}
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
