KITTY SKYWARD - AI COLLABORATOR FOOTNOTE & ARCHITECTURE NOTES
================================================================
Purpose: Persistent context for future AI collaborators reading this codebase.
Status: Non-executable documentation; does NOT affect gameplay, physics, UI, or build output.

1. PROJECT OVERVIEW & STACK
- Vanilla ES module web game ("Kitty Skyward") built with HTML5 Canvas (`#game`), CSS (`style.css`), and plain JavaScript modules under `js/`.
- Zero external runtime dependencies or build step required; designed for static hosting (such as Netlify).

2. MODULE MAP (`js/`)
- `config.js`: Core constants (`W`, `GRAV`, `JUMP`, `SPRING`, `STOMP`, `MAXFALL`, `MAXVX`, `ACCEL`, `FRICTION`), zones (`ZONES`), upgrades (`UPGRADES`), skins (`SKINS`), crate fish prize weights (`FISH_PRIZES`), `CAT_CHANCE`, missions (`MISSIONS`), crate spawn tuning, and math/wrap utilities.
- `state.js`: Persistent player save state (`save`), `localStorage` persistence (`persist`, `saveBest`), mission generation (`fillMissions`), and live session `runtime` container (`mode`, `G`, `H`, `input`).
- `sim.js`: Fixed/delta-stepped simulation (`update`), procedural platform/item/foe generation (`generate`), player movement, horizontal screen-wrapping, swept platform landing, butterfly flight (`fly`), bubble shield (`blast`), yarn projectiles (`throwYarn`), zones (`arrive`), Nine Lives (`rescue`), and skin-specific particle effects (`spawnSkinEffect`).
- `render.js`: 2D canvas rendering (`render`), altitude-interpolated sky gradients + per-skin background tints/hills/motes (`SKIN_THEMES`), five altitude zones/landmarks, platforms, items, cucumbers/UFOs/rocks, yarn balls, Pip (`drawPip`, `preview`), and HUD (`drawHud`).
- `audio.js`: Web Audio API synthesizer (`tone`, `meow`, `sfx`) with mute state, audio context unlock (`initAudio`), and subtle per-skin jump/special/meow sound accents.
- `ui.js`: DOM screen/overlay state (`setMode`), shop/skins/missions (`renderShop`), crate spinner (`openCrates`, `spin`), touch/pointer/keyboard flow, and game-over/pause handlers.
- `tilt.js`: Optional device orientation / tilt steering controls.
- `main.js`: Entry point wiring canvas sizing, RAF loop (`requestAnimationFrame`), input listeners, and UI events.

3. KEY INVARIANTS & DESIGN DECISIONS
- Screen wrapping: Horizontal world width is `W`; entities wrap with `wrap()` and measure shortest horizontal distance with `wrapDx()`.
- Safe platforming: `generate()` paces vertical steps within a single jump's reach and prevents consecutive cloud platforms (`prevPathSolid`) so single-use clouds do not create unwinnable gaps.
- Duplicate-free crates: `lockedCats()` filters `SKINS` to `k.crate && !save.skins.includes(k.id)`. Both prize rolling (`rollPrize()`) and crate reel preview/filler slots (`openCrates()`, `filler()`) use `lockedCats()` so already-owned skins are never rolled or shown in the reel animation; when all crate cats are owned, the reel falls back to fish slots.
- Gentle skin theming: Skin themes (`SKIN_THEMES` in `render.js`, accents in `audio.js`, particles in `sim.js`) subtly tint skies/hills, add ambient motes, and layer light audio/particle accents without replacing core gameplay or zone scenery.
