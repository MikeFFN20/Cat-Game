/* ---------- tuning (world units = CSS px at 420 wide, seconds) ---------- */
export const W = 420;
export const GRAV = 1800, JUMP = 780, SPRING = 1250, STOMP = 850, MAXFALL = 1000;
export const MAXVX = 340, ACCEL = 2600, FRICTION = 1900;
export const STEP = 1 / 120;

export const rand = (a, b) => a + Math.random() * (b - a);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const wrap = x => ((x % W) + W) % W;
export const wrapDx = (a, b) => { let d = wrap(a - b); return d > W / 2 ? d - W : d; };

/* Tiny haptic feedback helper — silently no-ops where unsupported (iOS Safari). */
export const haptic = ms => { if (navigator.vibrate) try { navigator.vibrate(ms); } catch (e) {} };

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

/* ---------- cats ----------
   Everything about a cat's colors, particles and sounds lives in its entry.
   Anything left out falls back to SKIN_DEFAULTS.
   A sound note is [from Hz, to Hz, seconds, wave, volume, delay]; leave delay out for a hard start. */
export const SKIN_DEFAULTS = {
  yarn:['#ff3d8b','#ffd0e4'], trail:{ color:'#ffd0f0' }, meowPitch:1,
  shootSound:[900,300,.09,'square',.05], jumpSound:[], specialSound:[],
};

export const SKINS = [
  { id:'ginger',  name:'Ginger',      cost:0,   fur:'#fffaf6', patch:'#ffb56b', line:'#5a1f4c', eye:'#3a1233',
    theme:{ tint:[0,0,0], hills:['#f7a8cb','#e77fb2','#c95c97'], accent:'#fff4f8' } },
  { id:'calico',  name:'Calico',      cost:60,  fur:'#fffaf6', patch:'#e8823c', line:'#5a1f4c', eye:'#3a1233', patch2:'#4a3540',
    theme:{ tint:[10,4,-8], hills:['#f7b49e','#e68b72','#c96754'], accent:'#ffe8c8' } },
  { id:'tux',     name:'Tuxedo',      cost:90,  fur:'#fffaf6', patch:'#3b3150', line:'#2a1838', eye:'#2a1838', cap:true,
    theme:{ tint:[-14,-12,10], hills:['#d8b4dc','#b888c4','#925ea3'], accent:'#f4eeff' },
    jumpSound:[[587,880,.1,'sine',.038,.02]] },
  { id:'void',    name:'Void Cat',    cost:150, fur:'#33264a', patch:'#4a3a68', line:'#c7b2ee', eye:'#ffd35c', ambient:{ rate:0.15 },
    theme:{ tint:[-32,-28,16], hills:['#b59be0','#8c6ec4','#66489e'], accent:'#e5d4ff', motes:'stars' },
    trail:{ color:'#c7b2ee' }, meowPitch:.88,
    particles:{ colors:['#ffd35c','#c7b2ee'], shape:'star', dx:14, vx:45, vy:[-40,20], life:[.35,.6], r:[2,3.4] },
    jumpSound:[[210,140,.16,'sine',.055,.01]] },
  { id:'astro',   name:'Astronaut',   cost:300, fur:'#fffaf6', patch:'#9fc4ff', line:'#3d2a6b', eye:'#241545', helmet:true,
    theme:{ tint:[-24,-10,24], hills:['#a7c4f2','#799ee0','#5278bd'], accent:'#d9ecff', motes:'stars' },
    yarn:['#4a8cff','#c7e8ff'],
    particles:{ colors:['#ffffff','#9fc4ff'], dx:10, dy:[2,2], vx:35, vy:[20,95], life:[.28,.5], r:[2.4,4] },
    jumpSound:[[740,1320,.14,'sine',.045,.02]],
    specialSound:[[520,1040,.2,'sine',.05,0]],
    shootSound:[1280,360,.1,'triangle',.06] },
  { id:'berry',   name:'Strawberry',  crate:true, fur:'#ff8fa8', patch:'#f4567a', line:'#7a1c3c', eye:'#3a1233', extra:'berry',
    theme:{ tint:[14,-8,-4], hills:['#ffa1be','#f2729c','#cf4a78'], accent:'#ffd6e5', motes:'petals' },
    meowPitch:1.12,
    particles:{ colors:['#7ccf5a','#ff6b93'], shape:'petal', dx:12, vx:50, vy:[-40,30], life:[.3,.55], r:[2.2,3.4] },
    jumpSound:[[660,990,.09,'sine',.04,.02]] },
  { id:'panda',   name:'Panda',       crate:true, fur:'#ffffff', patch:'#2f2a3a', line:'#2f2a3a', eye:'#1c1826', cap:false, ears:'#2f2a3a', extra:'panda',
    theme:{ tint:[-8,8,-6], hills:['#cbe6c8','#9ec79b','#72a170'], accent:'#eefbe8', motes:'leaves' },
    particles:{ colors:['#ffffff','#98db7c'], shape:'petal', dx:12, vx:45, vy:[-40,25], life:[.3,.55], r:[2.2,3.4] },
    jumpSound:[[520,660,.09,'triangle',.04,.02]] },
  { id:'tiger',   name:'Tiger',       crate:true, fur:'#ffad42', patch:'#e07b1f', line:'#4a2210', eye:'#3a1a08', ears:'#ffad42', extra:'tiger',
    theme:{ tint:[16,4,-16], hills:['#f7ba88','#e38e54','#bf6832'], accent:'#ffe5b8' },
    meowPitch:.78,
    particles:{ colors:['#ffe09e','#ffad42'], dx:12, vx:60, vy:[-45,20], life:[.25,.45], r:[2,3.2] },
    jumpSound:[[150,115,.11,'sawtooth',.035]] },
  { id:'bee',     name:'Bumblebee',   crate:true, fur:'#ffe14d', patch:'#3a2a20', line:'#3a2a20', eye:'#241812', ears:'#3a2a20', extra:'bee',
    theme:{ tint:[16,12,-18], hills:['#f7d688','#e5b554','#c48f2e'], accent:'#fff4b8', motes:'pollen' },
    trail:{ color:'#ffe14d' },
    particles:{ colors:['#fff7b8','#ffe14d'], dx:12, vx:45, vy:[-35,35], life:[.28,.5], r:[2,3.2] },
    jumpSound:[[190,250,.09,'sawtooth',.032]],
    specialSound:[[220,340,.18,'sawtooth',.04]] },
  { id:'frog',    name:'Froggy Hood', crate:true, fur:'#fffaf6', patch:'#7ccf5a', line:'#2e5c24', eye:'#22401a', ears:'#7ccf5a', extra:'frog',
    theme:{ tint:[-14,14,-10], hills:['#b5e3b0','#82c27e','#589c56'], accent:'#e2ffd9', motes:'bubbles' },
    yarn:['#4fae45','#d9ffbf'], trail:{ color:'#9be870' },
    particles:{ colors:['#a8ecff','#9be870'], dx:12, vx:55, vy:[-50,25], life:[.3,.55], r:[2.2,3.6] },
    jumpSound:[[165,310,.11,'triangle',.07]],
    specialSound:[[180,420,.16,'triangle',.075]] },
  { id:'wizard',  name:'Wizard',      crate:true, fur:'#e9e4f5', patch:'#8c7bc4', line:'#3b2a6e', eye:'#4a2fb0', extra:'wizard', ambient:{ rate:0.15 },
    theme:{ tint:[-18,-16,22], hills:['#c9aef2','#9e7ce0','#7552ba'], accent:'#f3d9ff', motes:'stars' },
    yarn:['#7b4be0','#f3d9ff'], trail:{ color:'#ffd0f0', shape:'star' },
    particles:{ colors:['#ffd35c','#b77bff','#ffffff'], shape:'star', dx:14, dy:[-6,4], vx:55, vy:[-70,20], life:[.35,.6], r:[2.2,3.8] },
    jumpSound:[[880,1480,.13,'triangle',.045,.015],[1175,1760,.12,'sine',.035,.055]],
    specialSound:[[660,1320,.18,'sine',.05,0],[990,1760,.22,'triangle',.045,.06]],
    shootSound:[1150,480,.11,'sine',.06] },
  { id:'pirate',  name:'Pirate',      crate:true, fur:'#d9b48a', patch:'#a9764a', line:'#47281a', eye:'#24140c', extra:'pirate',
    theme:{ tint:[-10,4,10], hills:['#b8d4e8','#84aec9','#5884a3'], accent:'#e3f5ff' },
    particles:{ colors:['#e8c69a','#ffd35c'], dx:12, vx:55, vy:[-45,25], life:[.28,.5], r:[2,3.2] },
    jumpSound:[[330,220,.08,'triangle',.045,.02]] },
  { id:'unicorn', name:'Unicorn',     crate:true, fur:'#ffffff', patch:'#d9a8ff', line:'#7b4aa8', eye:'#5b2f8c', extra:'unicorn', ultraRare:true, winFx:'unicorn', ambient:{ rate:0.12, colors:['#ffd35c','#ff8fd0','#ffffff'] },
    theme:{ tint:[6,4,14], hills:['#efc2f7','#d494e8','#b06ac9'], accent:'#fff0ff', motes:'stars' },
    tail:'#ff8fd0', trail:{ color:'#ffd35c', shape:'star' }, meowPitch:1.12,
    particles:{ colors:['#ff8fd0','#ffd35c','#8fb8ff','#7fe0c0'], shape:'star', dx:14, dy:[-6,4], vx:55, vy:[-70,20], life:[.35,.6], r:[2.2,3.8] },
    jumpSound:[[880,1480,.13,'triangle',.045,.015],[1175,1760,.12,'sine',.035,.055]],
    specialSound:[[660,1320,.18,'sine',.05,0],[990,1760,.22,'triangle',.045,.06]],
    shootSound:[1150,480,.11,'sine',.06] },
  { id:'galaxy',  name:'Galaxy',      crate:true, fur:'#2b2466', patch:'#6a4fd0', line:'#8fe8ff', eye:'#8fe8ff', extra:'galaxy', ambient:{ rate:0.15 },
    theme:{ tint:[-34,-26,28], hills:['#9d98eb','#706bc9','#4b46a3'], accent:'#b8f2ff', motes:'stars' },
    yarn:['#4a8cff','#c7e8ff'], trail:{ color:'#8fe8ff', shape:'star' },
    particles:{ colors:['#8fe8ff','#fff6b0','#b894ff'], shape:'star', dx:14, dy:[-6,4], vx:55, vy:[-70,20], life:[.35,.6], r:[2.2,3.8] },
    jumpSound:[[740,1320,.14,'sine',.045,.02]],
    specialSound:[[660,1320,.18,'sine',.05,0],[990,1760,.22,'triangle',.045,.06]],
    shootSound:[1280,360,.1,'triangle',.06] },
  { id:'king',    name:'Golden King', crate:true, fur:'#ffe9a8', patch:'#f2b732', line:'#8a5200', eye:'#5a3200', extra:'king',
    theme:{ tint:[16,10,-14], hills:['#f7cf86','#e3aa4f','#bf842a'], accent:'#fff2b2', motes:'stars' },
    yarn:['#e5a217','#fff4b8'], trail:{ color:'#ffd0f0', shape:'star' },
    particles:{ colors:['#ffd35c'], shape:'star', dx:14, vx:50, vy:[-55,20], life:[.32,.58], r:[2.2,3.6] },
    jumpSound:[[1046,1568,.14,'triangle',.045,.02]],
    specialSound:[[784,1175,.14,'triangle',.055,0],[1175,1568,.2,'triangle',.05,.07]] },
];

const LOOKS = new Map(SKINS.map(k => [k.id, { ...SKIN_DEFAULTS, ...k }]));
export const skinById = id => LOOKS.get(id) || LOOKS.get('ginger');

/* ---------- maps ----------
   A map is a world: sky/hills theme, platform and foe colors, and audio. Cosmetic only.
   theme null = use the worn cat's own theme (the classic look).
   ambient notes are semitones above root (null = rest), one every `step` seconds.
   sfx entries replace the base sound of that sfx key: [from Hz, to Hz, seconds, wave, volume, delay]. */
const CUKE = { body:'#4fae45', dark:'#1f5c2c', eye:'#fff', pupil:'#14240f', accent:'#a6e07c' };

export const DEFAULT_MAP = {
  id:'default', name:'Classic', cost:0, theme:null,
  plat:{
    grass: { base:'#b8336f', top:'#ff5fa2', trim:'#ffc0da', paw:'#fff4f8' },
    mover: { base:'#6a3fc4', top:'#9a6cf0', trim:'#d5c1ff', eye:'#fff', pupil:'#2a1040' },
    plank: { base:'#94663c', top:'#c99562', trim:'#e8c69a', crack:'#5c3a1e' },
    cloud: { base:'#d4588f', top:'#fff', trim:'#ffb3d1' },
    golden:{ base:'#b8860b', top:'#ffd700', trim:'#fff8dc', paw:'#fff8dc', glint:'#ffffff' },
    spring:{ base:'#8f4be0', top:'#dcc2ff', trim:'#fff' },
  },
  foe:{
    cuke: CUKE,
    rock: { body:'#9a86b0', dark:'#3d2a55', accent:'#77618f' },
    // eye and accent are the saucer's two blinking lights
    ufo:  { body:'#c9d6ff', dark:'#3d2a6b', eye:'#ffd35c', accent:'#ff4f9a', shield:'rgba(190,240,255,.8)' },
    drop: CUKE,
  },
  audio:{},
};

export const MAPS = [
  { id:'reef', name:'Coral Reef', cost:1000,
    theme:{ tint:[-140,25,20], hills:['#62c4c4','#3a98aa','#236c8c'], accent:'#e0fcff', motes:'bubbles' },
    plat:{
      grass: { base:'#b8473f', top:'#ff7a68', trim:'#ffc2b0', paw:'#fff1e8' },
      mover: { base:'#d9691c', top:'#ff9d3d', trim:'#ffe0ad', eye:'#fff', pupil:'#2a1a08' },
      plank: { base:'#5d5146', top:'#8d7b66', trim:'#c4b292', crack:'#332a20' },
      cloud: { base:'#4fa9c4', top:'#e6fdff', trim:'#a5e6f2' },
      golden:{ base:'#a87c12', top:'#f7c928', trim:'#fff5cc', paw:'#fff5cc', glint:'#ffffff' },
      spring:{ base:'#e0488a', top:'#ffc4de', trim:'#e6fdff' },
    },
    foe:{
      cuke: { body:'#a8558f', dark:'#4f1d48', eye:'#fff', pupil:'#24091f', accent:'#e59ac9' },
      rock: { body:'#5f8a88', dark:'#1c3d42', accent:'#426866' },
      ufo:  { body:'#ffd35c', dark:'#7a4a10', eye:'#8ff0ff', accent:'#ff6f59', shield:'rgba(200,255,250,.85)' },
      drop: { body:'#7b4fb0', dark:'#2f1a55', eye:'#fff', pupil:'#140a28', accent:'#bd9ae6' },
    },
    audio:{
      ambient:{ root:196, notes:[0,4,7,11,14,11,7,4], step:.42, wave:'sine', vol:.035 },
      sfx:{
        jump:  [220,620,.14,'sine',.12],
        puff:  [600,1400,.13,'sine',.07],
        stomp: [420,90,.2,'sine',.18],
      },
    },
  },
  { id:'frost', name:'Frosty Peaks', cost:1000,
    theme:{ tint:[-80,20,35], hills:['#e8f4ff','#bfd9f4','#8fb1dc'], accent:'#ffffff', motes:'snow' },
    plat:{
      grass: { base:'#4a7fb5', top:'#eef8ff', trim:'#ffffff', paw:'#6fa3d6' },
      mover: { base:'#2f6f9e', top:'#58b4dc', trim:'#cdf1ff', eye:'#fff', pupil:'#0c2438' },
      plank: { base:'#6d8fb3', top:'#a9d6ee', trim:'#e4f7ff', crack:'#355878' },
      cloud: { base:'#8f86cf', top:'#f4f1ff', trim:'#cfc8f5' },
      golden:{ base:'#a9841c', top:'#f4cf45', trim:'#fff9dc', paw:'#fff9dc', glint:'#ffffff' },
      spring:{ base:'#d9486b', top:'#ffc9d5', trim:'#ffffff' },
    },
    foe:{
      cuke: { body:'#3e9c86', dark:'#154a40', eye:'#fff', pupil:'#082420', accent:'#9be3cf' },
      rock: { body:'#b7d4ec', dark:'#3c5f88', accent:'#8fb3d6' },
      ufo:  { body:'#dbe7f5', dark:'#2f4a70', eye:'#7ff0ff', accent:'#ff6f91', shield:'rgba(255,255,255,.85)' },
      drop: { body:'#5aa9d6', dark:'#1d4d73', eye:'#fff', pupil:'#0a2238', accent:'#c2ecff' },
    },
    audio:{
      ambient:{ root:523.25, notes:[0,7,12,16,19,null,16,null,12,7,null,null], step:.3, wave:'triangle', vol:.02 },
      sfx:{
        jump:  [520,980,.09,'triangle',.08],
        crack: [1200,300,.14,'triangle',.09],
        star:  [1320,1980,.14,'sine',.07],
      },
    },
  },
  { id:'autumn', name:'Autumn Woods', cost:1000,
    theme:{ tint:[5,-35,-105], hills:['#d8904a','#b0612e','#7f3f20'], accent:'#ffd36b', motes:'leaves' },
    plat:{
      grass: { base:'#6e3b1f', top:'#c4622d', trim:'#f0a75a', paw:'#ffe8c4' },
      mover: { base:'#4f6b25', top:'#7d9c3a', trim:'#cfe28c', eye:'#fff', pupil:'#1c2608' },
      plank: { base:'#5a3a26', top:'#8a5c3b', trim:'#c29468', crack:'#2e1b0f' },
      cloud: { base:'#c9965a', top:'#fff3dc', trim:'#f2cf95' },
      golden:{ base:'#a67410', top:'#ffc61a', trim:'#fff3c4', paw:'#fff3c4', glint:'#ffffff' },
      spring:{ base:'#b5302f', top:'#ffb3a1', trim:'#fff3dc' },
    },
    foe:{
      cuke: { body:'#6f9a2e', dark:'#2f4710', eye:'#fff', pupil:'#141f05', accent:'#bfdd74' },
      rock: { body:'#8f6a50', dark:'#3b2416', accent:'#6e4d37' },
      ufo:  { body:'#e8b36b', dark:'#5a2f14', eye:'#fff0a8', accent:'#d9482f', shield:'rgba(255,230,180,.85)' },
      drop: { body:'#d9822b', dark:'#6b350c', eye:'#fff', pupil:'#2b1503', accent:'#ffc27a' },
    },
    audio:{
      ambient:{ root:146.83, notes:[0,7,10,14,15,14,10,7], step:.5, wave:'triangle', vol:.03 },
      sfx:{
        jump:  [190,380,.11,'triangle',.14],
        crack: [240,70,.2,'sawtooth',.09],
        stomp: [300,70,.2,'square',.09],
      },
    },
  },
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
