# Black Hole: Galaxy Eater

**v9.16.17** · A calm, ad-free little space game. You're a tiny black hole drifting through space:
eat what's smaller than you, grow, and slowly climb from space dust to the cosmic web.
No ads, no purchases, no timers, no way to lose.

Play: **https://awsumbtech.github.io/blackhole_game/**

## Two ways to play

- **Ascension**: the long climb. Every galaxy in a run is a little bigger and sparser, with calm
  rival holes drifting about (outgrow one and it turns gold: swallow it). When it starts feeling
  heavy, **Collapse** into a singularity. The run resets, and you earn **Dark Matter** (much more
  the deeper you went). Spend it on the **Constellation**, a skill tree with three branches (Reach,
  Appetite, Fortune). Each galaxy type also has its own goal worth 1–3 stars, and 3 stars unlocks
  its own perk. Collapses unlock golden galaxies, supernova runs and hole skins.
- **Zen session**: 3, 5 or 10 calm minutes. The pull follows a slow breath. The session winds down
  on its own, ends with three slow breaths, and asks what you're doing next. Nothing to collect,
  no streaks.

## How to play

- **Move:** on a phone, touch anywhere and drag. A soft thumbstick appears under your finger;
  the further you drag, the faster you drift. Let go to coast. (Settings can switch to
  "follow finger".) On a computer, use the mouse, or WASD / arrow keys.
- **Eat** anything smaller than you. Bumping into something bigger nudges you away. Each bite
  is a real mouthful and plays the next note of a slow, evolving tune in the galaxy's key.
- **Big catches:** something close to your size. When it fits, drift in for a slow swallow and
  a warm chime. A ship near that size shows the thin gold edge painted on its picture.
- **Discoveries:** a few rare finds hide in every galaxy (a golden comet, a lost probe, a whale
  nebula...). A faint glow at the screen edge, and your wisp leaning that way, mean one is near.
  Everything you find goes in your **Logbook** (title screen or Stats).
- **Grow through scales.** Each galaxy grows you a little. Cross into a new scale (Asteroids,
  Moons, Planets, Stars, Nebulae, Galaxies...) and the camera slowly pulls back to show the bigger
  universe. Your size carries into the next galaxy.
- **Galaxies** each have their own feel: ride Comet Current's rivers, graze Debris Reef, follow
  Void Rift's faint aurora, bloom stars in Star Meadow (painted fields and a thin ring while a bud grows), sit in Neutron Forge's pulsar beams for +50%... Every third galaxy is a
  quick, generous breather. Gentle events (with a soft warning first) are explained in Stats >
  "What's that?".
- **One loop: born, grow, collapse, reborn stronger.** Outgrow a galaxy and the next one opens
  around you while you keep drifting. When growth slows, you can **Collapse** (a soft prompt, or
  the pause menu) for **Dark Matter**, light permanent perks on the **constellation**, and be
  reborn as dust, stronger. Each galaxy type also has an optional goal (up to 3 stars).
- **Your wisp** drifts along with you, now and then floats toward something worth eating, twirls
  after a big catch, rests during breathers and perks up near a discovery.
- **Star map** (title screen, pause menu or Stats): a star for every galaxy you've passed. Tap one.
- **Pause** (top-left button or Esc / P) for Resume, Collapse, Star map, Settings, Title.

## Settings worth knowing

Hole skin (once unlocked), Reduce Motion, soft palette, breathing guide, visual quality (Auto drops
detail if the phone needs it), touch style, your wisp's name, and **Save backup** (export a code or
file, import it on another device; the game checks it and asks before replacing anything).

## Install on your phone

1. Open the link above in Chrome (Android) or Safari (iPhone).
2. Android: menu (⋮) > **Add to Home screen** / **Install app**. iPhone: Share > **Add to Home Screen**.
3. It then opens full-screen like an app and works offline. Updates arrive automatically the next
   time you open it online (close and reopen once if you don't see a change).

Your progress lives in the browser on that device. Use Settings > Save backup before clearing
browser data or switching phones.

## Run it locally

ES modules need HTTP (`file://` won't work):

```bash
python3 -m http.server 8080   # or: npx serve
```

Open http://localhost:8080. Add `?debug` to the URL (or use localhost) for the `window.__bh` test hook.

No build step and no dependencies: vanilla JavaScript and canvas. All art is drawn in code.

See [CHANGELOG.md](CHANGELOG.md) for version history.

## Project structure

```
index.html        HUD, title, overlays, star map and logbook screens
manifest.json     PWA manifest
sw.js             network-first service worker (offline fallback); bump CACHE_NAME each release
css/game.css      all styling
js/game.js        main loop, state, camera, tiers/reveals, saves, wiring
js/tiers.js       the scale ladder (names, sizes, food mix per scale)
js/entities.js    object types and the seven biomes
js/living-world.js  gravity, spawning around the view, gentle events
js/worlds.js      per-galaxy mechanics and landmarks (follow you as you travel)
js/art.js         painterly code-drawn sprites (cached) and the black hole
js/core/Backdrop.js  one still painted sky per galaxy (the old parallax file was removed in v9.7)
js/render.js      particles, ripples, radar
js/wisp.js        the companion wisp
js/starmap.js     the star map screen (and the end-of-galaxy ritual)
js/discoveries.js rare biome-themed finds (v6)
js/logbook.js     the logbook screen (v6)
js/audio.js       procedural WebAudio drone, music layers and sounds
js/powerups.js    power-ups
js/progression.js base mods, run records, formatting
js/save.js        localStorage save, migration, backup codes
js/ui.js          HUD, stats, settings, codex
js/input.js       thumbstick, follow-finger, mouse, keyboard
```

## License

MIT. All art and sound are generated in code.
