/*
 * [AI FOOTNOTE] See AI_NOTES.md in the project root for full architecture & invariants.
 * Non-runtime documentation comment; does not affect execution.
 */
/* ---------- tuning (world units = CSS px at 420 wide, seconds) ---------- */
export const W = 420;
export const GRAV = 1800, JUMP = 780, SPRING = 1250, STOMP = 850, MAXFALL = 1000;
export const MAXVX = 340, ACCEL = 2600, FRICTION = 1900;
export const STEP = 1 / 120;

export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const wrap = x => ((x % W) + W) % W;
export const wrapDx = (a, b) => { let d = wrap(a - b); return d > W / 2 ? d - W : d; };

/* ---------- zones ---------- */
export const ZONES = [
  { at:0,     name:'The Garden',    line:'' },
  { at:3000,  name:'Rooftops',      line:'Cardboard and cucumbers ahead', reward:'magnet' },
  { at:7000,  name:'Sunset Clouds', line:'Poppy clouds and gusts of wind', reward:'bouncy' },
  { at:12000, name:'Night Sky',     line:'Fireflies, and look out above!', reward:'flight' },
  { at:18000, name:'Space',         line:'Asteroids and UFO cucumbers',    reward:'fish' },
];
export const REWARDS = { magnet:'Fish Magnet!', bouncy:'Bouncy Springs!', flight:'Butterfly Flight!', fish:'+30 fish!' };
export const ZONE_FISH = 30;
export const zoneAt = h => { let i = 0; while (i < ZONES.length - 1 && h >= ZONES[i + 1].at) i++; return i; };

/* ---------- permanent progress ---------- */
export const UPGRADES = [
  { id:'wings',  name:'Butterfly Wings', cost:[25,60,120,220,350], text:['Longer flights','Longer flights','Longer flights','Longer flights','Longest flights'] },
  { id:'bubble', name:'Bubble',          cost:[40,120,300],        text:['Popping it blasts nearby baddies','A much bigger blast','Takes two hits'] },
  { id:'yarn',   name:'Yarn',            cost:[25,60,140,260],     text:['Faster throws','Bigger yarn balls','Yarn goes through baddies','Throws three at once'] },
  { id:'magnet', name:'Fish Magnet',     cost:[30,70,150,280],     text:['Pulls in nearby fish','Wider pull','Wider pull','Widest pull'] },
  { id:'luck',   name:'Lucky Paws',      cost:[35,75,140,240,380], text:['More power-ups','More power-ups','More power-ups','More power-ups','Most power-ups'] },
  { id:'head',   name:'Head Start',      cost:[80,200,400],        text:['Begin each run with a short flight','A longer opening flight','Fly straight to the higher rooftops'] },
  { id:'lives',  name:'Nine Lives',      cost:[500],               text:['One rescue per run'] },
];

export const SKINS = [
  { id:'ginger',  name:'Ginger',      cost:0,   fur:'#fffaf6', patch:'#ffb56b', line:'#5a1f4c', eye:'#3a1233' },
  { id:'calico',  name:'Calico',      cost:60,  fur:'#fffaf6', patch:'#e8823c', line:'#5a1f4c', eye:'#3a1233', patch2:'#4a3540' },
  { id:'tux',     name:'Tuxedo',      cost:90,  fur:'#fffaf6', patch:'#3b3150', line:'#2a1838', eye:'#2a1838', cap:true },
  { id:'void',    name:'Void Cat',    cost:150, fur:'#33264a', patch:'#4a3a68', line:'#c7b2ee', eye:'#ffd35c' },
  { id:'astro',   name:'Astronaut',   cost:300, fur:'#fffaf6', patch:'#9fc4ff', line:'#3d2a6b', eye:'#241545', helmet:true },
  { id:'berry',   name:'Strawberry',  crate:true, fur:'#ff8fa8', patch:'#f4567a', line:'#7a1c3c', eye:'#3a1233', extra:'berry' },
  { id:'panda',   name:'Panda',       crate:true, fur:'#ffffff', patch:'#2f2a3a', line:'#2f2a3a', eye:'#1c1826', cap:false, ears:'#2f2a3a', extra:'panda' },
  { id:'tiger',   name:'Tiger',       crate:true, fur:'#ffad42', patch:'#e07b1f', line:'#4a2210', eye:'#3a1a08', ears:'#ffad42', extra:'tiger' },
  { id:'bee',     name:'Bumblebee',   crate:true, fur:'#ffe14d', patch:'#3a2a20', line:'#3a2a20', eye:'#241812', ears:'#3a2a20', extra:'bee' },
  { id:'frog',    name:'Froggy Hood', crate:true, fur:'#fffaf6', patch:'#7ccf5a', line:'#2e5c24', eye:'#22401a', ears:'#7ccf5a', extra:'frog' },
  { id:'wizard',  name:'Wizard',      crate:true, fur:'#e9e4f5', patch:'#8c7bc4', line:'#3b2a6e', eye:'#4a2fb0', extra:'wizard' },
  { id:'pirate',  name:'Pirate',      crate:true, fur:'#d9b48a', patch:'#a9764a', line:'#47281a', eye:'#24140c', extra:'pirate' },
  { id:'unicorn', name:'Unicorn',     crate:true, fur:'#ffffff', patch:'#d9a8ff', line:'#7b4aa8', eye:'#5b2f8c', extra:'unicorn' },
  { id:'galaxy',  name:'Galaxy',      crate:true, fur:'#2b2466', patch:'#6a4fd0', line:'#8fe8ff', eye:'#8fe8ff', extra:'galaxy' },
  { id:'king',    name:'Golden King', crate:true, fur:'#ffe9a8', patch:'#f2b732', line:'#8a5200', eye:'#5a3200', extra:'king' },
];

/* ---------- crates ---------- */
export const CRATE_CHANCE = 0.4, CRATE_FROM = 800, CRATE_EVERY = 200;
export const CRATE_LEAD = 50, CRATE_SPREAD = 115;
export const FISH_PRIZES = [[5, 50], [10, 25], [25, 15], [50, 7], [100, 2], [200, 1]];
export const CAT_CHANCE = 0.2;

export const MISSIONS = {
  foes:    { run:true,  n:t => Math.min(2 + t, 12),           text:n => `Beat ${n} cucumbers in one run` },
  fish:    { run:true,  n:t => Math.min(8 + 4 * t, 48),       text:n => `Earn ${n} fish in one run` },
  score:   { run:true,  n:t => Math.min(500 + 350 * t, 5000), text:n => `Score ${n} in one run` },
  spring:  { run:false, n:t => Math.min(3 + 2 * t, 20),       text:n => `Bounce on ${n} yarn springs` },
  power:   { run:false, n:t => Math.min(2 + t, 10),           text:n => `Grab ${n} butterflies or bubbles` },
  yarn:    { run:false, n:t => Math.min(3 + 2 * t, 20),       text:n => `Yarn ${n} cucumbers` },
  cloud:   { run:false, n:t => Math.min(5 + 3 * t, 30),       text:n => `Pop ${n} clouds`,       zone:2 },
  firefly: { run:false, n:t => Math.min(5 + 2 * t, 25),       text:n => `Catch ${n} fireflies`,  zone:3 },
};
