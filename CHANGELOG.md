# Changelog

All notable changes to Black Hole: Galaxy Eater. Saves carry forward through every version.

## v9.17.0 — Gentle camera look-ahead (Dec 5 2026)

The view sits a little ahead of the way the hole is drifting, so a phone has a bit more space in front of the finger. The zoom, the tier pull-back, and the growth-step ease are the same.

- The lead is the hole's velocity over 0.3s, capped at 0.16 of the shorter screen side (about 62px on a 390-wide phone). It eases with `1 - exp(-0.04 * dt)` (dt is a 60Hz frame), about a 0.4s settle, so a turn does not twitch. Speeds under 0.05 world units per frame count as stopped, and the lean then eases back out.
- The existing follow ease still trails a steady drift by about 11.5 frames. Held thrust settles under the speed cap because of friction, so a framed cruise on a phone ends about 12px ahead of the hole. The cap, in screen pixels, is the same size at every zoom.
- A tier reveal eases the lead out. It does not reset the zoom or the pull-back.
- Reduce Motion in Settings, and a device that asks for reduced motion (`prefers-reduced-motion`), turn the lead off. The offset stays zero.
- Follow-finger and the mouse aim from the hole, not the middle of the screen, so the point under the pointer is still where you steer. The joystick is still a drag.
- Owner: `CameraLookAhead` in `js/core/CameraLookAhead.js`. Tuning is `js/data/camera.js`. `tools/v9170-look-ahead.cjs` blocks CI. Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.17.0`.

## v9.16.3 — Trails sit behind what they trail, as you see it (Nov 29 2026)

Every trail now sits directly behind its object as the object moves ON SCREEN (its world motion minus the camera's, so the river and camera drift count), follows the path the object actually flew, and bends when that path bends. Trail art and colours are unchanged.

- New `ScreenPath` (`js/core/ScreenPath.js`) remembers where a thing has been on screen (camera-relative position history with ages, smoothed speed, hold/ease/jump-guard heading). `CometTail` and `MeteorStreak` extend it, so there is one shared aim rule.
- Hot meteor: reads as a real fireball. A bright white-yellow head glow sits over the rock, and a luminous train (white-yellow core fading through orange to nothing) trails it along the recorded path, brightest and widest at the head, narrowing and fading with distance and age (gone in about 2.5 s), length scaled by speed. Two new painted images, `comet-meteor-train.png` and `comet-meteor-head.png` (in `assets/comets/`), are drawn additively over the existing soft entry-streak glow. Their tuning (brightness, width, length, fade, head size) is the `meteor` block in `assets/comets/index.json`, read by `MeteorStreak`. The leading-heat rim faces on-screen travel.
- Food comet and the Golden Comet: two tails, as in real comets. The dust tail (existing art) curves back along the on-screen path. A new thin ion tail (the existing blue plume, one straight blit; the picture is the index's `ion` id) points directly away from the star, the black hole, whichever way the comet moves. Both lengthen nearer the star.
- Particles (bursts, sparks): drawn from screen velocity (world minus camera step), bent by the pull toward the hole as one exact quadratic, instead of a fixed curl.
- Wisp trail: recorded camera-relative, so it follows the screen path when the camera moves.
- Comet dust ribbon: on a tight bend it adds slices and a little overlap so the slices stay seamless.
- Not changed: inflow streaks (already hole-relative, spiralling) and the radar breadcrumb (a map track, not a motion trail).
- Owner: `ScreenPath` in `js/core/ScreenPath.js`. `tools/screen-space-trails.cjs` blocks CI; before/after clips are in `docs/proof/screen-space-trails/`. Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.16.3`.

## v9.16.2 — Fix world landmark hint crash (Nov 28 2026)

When nearby edible food runs thin, the gentle edge pointer toward the nearest off-screen landmark now draws cleanly instead of crashing the frame.

- Extracted the screen-space world overlay (arrival banner and off-screen landmark edge hint) into `WorldOverlay` (`js/core/WorldOverlay.js`), fixing the block-scoped `const px`/`const py` Temporal Dead Zone `ReferenceError` that aborted `Scene.draw()` and wiped out the radar and overlays whenever `W.hint.a > 0.02`.
- World thin-food detection, `EdgeCue` sprite art, landmark placement, and `Scene.draw()` layer order are unchanged.
- Owner: `WorldOverlay` in `js/core/WorldOverlay.js`. Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.16.2`.

## v9.16.1 — Loop friction (Nov 25 2026)

The birth, the hints, and a rebirth are quieter to start. The birth animation and its length are the same.

- Steering works from the first moment of birth, including Start Over and a rebirth after collapse. It used to be ignored for the whole birth (2.83–3.53 s) even while food was already being eaten.
- The steer hint appears when birth starts, above the fading intro, and hides once you have steered (including follow-finger). It used to arrive 2.4–2.6 s after play had already started. The galaxy line waits until that hint has been up for 2.5 s. The pill never takes the press.
- The old "Zen mode is on… Tap Zen below" hint is gone. That toggle has not existed since v7.
- Hints wait their turn. Each one stays at least 2.5 s before the next replaces it. Duplicates are dropped. The queue holds three. A direct tap (restart, an in-progress restart, almost there) shows immediately.
- The intro Skip button is at least 44 px tall (it was 59×38).
- A rebirth after collapse skips the title wordmark. The first launch of a fresh save still shows it. The three lines are unchanged. That cut is the wordmark's 3.4 s hold plus the 300 ms gap after it.
- Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.16.1`.

## v9.16.0 — Quiet growth step (Nov 25 2026)

A calm beat between tier-ups, so growing feels like something before the first reveal. Nothing else in the run changes.

- At one third and two thirds of the way from a tier's start to the next tier line, the camera eases back for about 1.2 seconds and one soft chime plays. The ease leaves and comes back gently. No snap, no shake.
- No caption, no hint, no new food, and no change to spawns, pacing, or how fast you grow. Each third happens once per tier, in every galaxy. It stays quiet during the intro, birth, collapse, Zen, and a tier-up reveal.
- Reduce Motion plays the chime and leaves the camera still.
- The chime is one quiet sine, with a slow attack and a long release, under the eat notes. Mute and the effects volume still apply.
- Owner: `GrowthStep` in `js/core/GrowthStep.js`. Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.16.0`.

## v9.15.0 — Fluid curved comet trails (Nov 24 2026)

A comet's tail follows the path that comet actually flew. The black hole, the HUD, and the save are the same.

- The painted plume is sliced along a fixed world-space path, so a river bend, an orbit, or the hole's pull leaves a curve. A resting comet keeps a short soft wisp. A fast current gets a long stream.
- Being eaten fades the trail. A respawn drops the path instead of stretching a line across the view. Reduce Motion holds the billow still and spawns no sparkles.
- Sparkles ride that same wake. Comet finds use the same curve.
- Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.15.0`.

## v9.14.0 — Galaxy 5 painted aurora (Nov 24 2026)

Void Rift's feeding ribbon is a chain of painted wisps, about 15% presence, wide enough to sit on the corridor. The black hole, the HUD, the sky file, and the save are the same.

- `assets/backdrop_void.jpg` is unchanged. It was already the approved midnight-indigo sky.
- `AuroraRift` blits `assets/aurora/aurora-wisp-subtle-1.png` and `aurora-wisp-subtle-2.png` along the ribbon. Height is `1.95 ×` the corridor (`b0 * 0.045`) so the visible silk matches that width. Screen blend at `0.15`, `1.45×` while a void gift is boosting. The two code strokes are gone.
- A missing wisp uses the first decoded sibling. If every wisp is missing, nothing is drawn. Food still appears and drifts along the ribbon.
- The Void Rift minimap ribbon is `0.18`. Comet Current rivers stay `0.35`.
- Placement, feeding, and the void gift are unchanged. Galaxies 1–4, 6, and 7 stay as they are.
- Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.14.0`.

## v9.13.0 — Galaxy 6 painted overhaul (Nov 24 2026)

Star Meadow's sky, fields, and growing-bud rings are paintings, about a fifth of the old glow. The black hole, the HUD, and the save are the same.

- `assets/backdrop_meadow.jpg` is the calm espresso meadow sky. `Backdrop` is unchanged.
- `MeadowField` blits `assets/meadow/meadow-field-subtle-1.png` with a screen blend at 0.32, over the meadow's old diameter, turned once from the meadow's place. The glow disc and `lmSprite("meadow")` are gone. A missing picture draws nothing.
- `BloomHalo` blits `bloom-halo-subtle-1` and `bloom-halo-subtle-2` on a growing bud. The seed picks the ring, and the manifest's `ringRadiusPx` / `sizePx` keeps that painted ring on the live bloom radius. The stroked circle is gone. A missing picture draws nothing. Buds still grow and can be eaten.
- The Star Meadow minimap mark is `radar-pip-meadow-subtle.png`, chosen by `landmarkRole`. Edible, too-big, pulsar, reef, and flagship pips stay on their own roles.
- Placement, bloom timing, and the stellar-birth hurry are unchanged. Galaxies 1 through 5 and Galaxy 7 stay as they are.
- Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.13.0`.

## v9.12.0 — Galaxy 1 and Galaxy 4 painted overhaul (Nov 24 2026)

Debris Reef and the Ruined Armada landmark are paintings, on top of the v9.11.0 Neutron Forge. The black hole, the HUD, and the save are the same.

- `ReefBed` blits `assets/reef/reef-bed-1.png` and `reef-bed-2.png` with a soft screen blend. Which bed is manifest order (`role: "bed"`). Haze, the merge fade, and the breath are the same. A missing picture draws nothing.
- `Flagship` blits `assets/flagship`. `flagship-hull-1` is the primary hero, `flagship-hull-2` the darker wreck, and `flagship-ember.png` is a luminous overlay on the same pivot, nose `+x`. The slice-paint generator is gone. Fade, near-haze, and the slow tumble stay. A missing ember still draws the hull.
- The Debris Reef and Ruined Armada minimap marks are `radar-pip-reef.png` and `radar-pip-flagship.png`, chosen by `landmarkRole`. The Forge pulsar pip stays. Edible and too-big pips keep their own roles.
- `backdrop_reef.jpg` and `backdrop_armada.jpg` are the new skies. `Backdrop.js` is unchanged.
- Reef placement, regrowth, rock spawning, bump physics, and meteor reseeding are unchanged. Flagship placement, size, brittle hulls, and the Ship flotilla are unchanged. Galaxies 2, 3, 5, and 6 are unchanged. Galaxy 7 stays the v9.11.0 paintings.
- Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.12.0`.

## v9.11.0 — Galaxy 7 painted overhaul (Nov 24 2026)

Neutron Forge's sky, pulsar jets, and neutron cores are paintings. The black hole, the HUD, the wisp, and the save are the same.

- `assets/backdrop_forge.jpg` is the dark violet Forge sky. `Backdrop` is unchanged.
- `PulsarBeam` draws the two opposing jets from `assets/pulsar`, rotated about each picture's pivot. The visible tip is the bonus reach (`1.5` of the set), and the +50% hitbox is that same painted footprint, including the flare. The old pie-slice gradient is gone. Spin and flare timing are unchanged.
- `NeutronStar` draws the cool and ember cores for the Lighthouse, the Ember Pulsar, and `neutron` food. `STAR_PAINTERS.neutron` is gone. Star, system, nebula, cluster, and galaxy stay painted in code.
- The Forge radar landmark uses `radar-pip-pulsar.png`. Edible and big pips have their own roles and are looked up by role. Beam diameter lines are not drawn on the minimap.
- `Theme` loads the pulsar and neutron indexes with the same per-image retry as the other catalogs. One failed PNG does not hide its siblings. Cache name was `blackhole-v9.11.0` (v9.12.0 bumps it).

## v9.10.0 — Galaxy 2 painted overhaul (Nov 23 2026)

Comets, grit, dust, the Comet Current, the edge cues, and the radar are paintings. The black hole, the HUD, and the save are the same.

- `Comet` draws a cyan or silver coma and nucleus from `assets/comets`. The seed picks the pair. Nothing is tinted.
- `CometTail` aims the painted plume behind the comet's own travel, in every galaxy, and on a comet find. `CometSparkle` drifts a few ice-dust motes along a moving plume and drops them when the comet is eaten or leaves. Reduce Motion does not spawn or drift them.
- `SpaceRock` draws one painted pebble for a loose rock or a meteor, and a small cluster of three or four for the gravel look, plus a dust wisp. The sway stays small so the upper-left light stays upper-left. `SpaceDust` draws the dust filament.
- `CurrentStream` replaces Galaxy 2's stroked river with wide hushed wisps (about 14–20% opacity, screen blend) and motes that follow the current. Reduce Motion freezes the motes. `assets/backdrop_current.jpg` is the calm sky with no diagonal stripe.
- `EdgeCue` replaces the flat edge triangles and the landmark chevron in every galaxy. `RadarInstrument` replaces the radar's rects, rings, square blips, and the river tubes. Landmarks in other galaxies are small painted pips.
- A bite of a rock, a dust mote, or a comet leaves that painted piece in the debris field. A hot meteor still has its entry streak and its heated leading edge.
- The five painted indexes are `index.json` (`assets/comets`, `rocks`, `dust`, `current`, `hud/radar`). A picture that fails to decode retries on its own and does not hide the rest of its folder. `Theme` still loads them with the same timeout, backoff, and online retry, and still never rejects into boot.
- The gold disc, the too-big ring, and the arrival disc stay gone. Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.10.0`.

## v9.9.0 — Art manifests (Nov 16 2026)

Ships, planets, and moons are named by the art files.

- `Theme` loads `assets/ships/manifest.json`, `assets/planets/manifest.json`, and `assets/moons/manifest.json`. Another theme is a different root folder.
- Ship class, extent, look count, the tier ladder, upgrades, wingmen, and scrap crumbs come from that ship index. `SHIP_CLASSES` and the planet painters are gone. A class or type marked `test` draws when asked for and is not rolled at random. The courier and test-crystal are those entries.
- `Body` draws the manifest layers with `drawImage` only, back ring then body then front ring. Until the pictures decode, the body is not drawn and cannot be eaten. A bite can use that type's painted debris frames.
- Based on v9.8.1: the gold disc, the too-big ring, and the arrival disc stay gone for every object, including planets and moons. A ship still draws its painted `liveEdge` / `wreckEdge`.
- `Theme.start` never rejects into boot: a missing or hanging index is caught, timed out, and retried with backoff (2s, doubling to a 30s cap) plus a retry on the window `online` event. The race timer is cleared. The three index files are in the service worker precache. The play or title screen still appears, and bodies and ships appear once the index recovers. A craft spawned while the ship index was missing picks its class once the catalog is ready, the same way a body picks its type.
- A body's `ready` state depends only on its body and ring layers. Missing debris frames draw nothing; the body can still be eaten.
- Ship tier bands live in `assets/ships/manifest.json`. Adding another class does not move capital off tier 8+.
- Planets and moons share one `Body` class (`js/core/Body.js`). The `js/ships.js` stub is gone. Test-only art (courier, test-crystal) stays out of play preloads and out of random scrap picks. `createEntity` declares `artType`. Debris frame lists are cached on the manifest.
- Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.9.0`.

## v9.8.1 — No gold disc, no too-big ring (Nov 16 2026)

Brian: remove every gold disc, and the circle around things that are still too big. A new way to show "too big" comes later, as an art object.

- The filled gold disc is gone for every object type. It was the radial-gradient halo on a big catch.
- The warm arrival disc on an object merging in from a back layer is gone too. The object still starts hazy and sharpens as it arrives. The full-screen "world opens" pulse on a tier-up stays.
- The stroked too-big ring is gone for every object type, including ships. Nothing is drawn in its place.
- A ship still draws the gold edge painted on its sheet (`liveEdge` / `wreckEdge`), on the same timing as before.
- Big Appetite still gives big catches 60% more, and it still brings that ship edge in a little sooner. The codex, that perk, the first-catch hint and the bump hint no longer mention a halo, a disc or a ring. Soft palette still mutes the colours. Its only remaining colour swap is the radar dot for something still too big, amber instead of rose. That dot is unchanged.
- Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.8.1`.

## v9.8.0 — Ships draw from sheets (Nov 15 2026)

The first object-art step. A ship is a picture. Features are unchanged.

- `SpriteSheet` loads one class sheet and its JSON, and draws a frame by column name and look row, pivoted at the centre. The nose in the art faces right.
- `Ship` owns one craft: class, look, live or wreck, the vertical flip when it faces left (`ctx.scale(1, -1)`), the wreck tumble, the four plates, and the engine glow. The big-catch gold edge is the painted `liveEdge` or `wreckEdge` frame, breathing then steady on the same timing as the old disc. Ships do not use that disc. A sheet that fails to load tries again after a few seconds.
- `paintShip` and `drawShip` are gone. There is no code hull, gradient, or tint standing in for a missing picture. Until the sheet decodes, the ship is not drawn.
- Looks are still chosen once in `adoptShip` (`(Math.random() * 8) | 0`) and kept. Sheets load when a galaxy that can show a ship starts, and they are not in the precache list.
- A scrap crumb is one plate frame from the hull it broke off (`scrapFrom`: that class, that look, and the crumb index as the plate). A bite of a ship leaves that hull's four plate frames in the debris field. They swirl and fade with the other debris. Nothing is masked or cut. A craft whose sheet has not decoded cannot be eaten.
- Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.8.0`.

## v9.7.3 — Comet tails follow the comet (Nov 13 2026)

A comet's tail was sampling the head relative to the camera, so steering the black hole swung every tail along with the view.

- The tail now samples the comet's own place in the world (`e.x, e.y`, and the same for a find). The player, the camera and zoom are not part of the step. A curve (an orbit, a river, ordinary drift) still turns the tail, because that motion is the comet's. A step longer than the view is still ignored, and a comet that is barely moving keeps its heading.
- Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.7.3`.

## v9.7.2 — Comet tails (Nov 13 2026)

A comet's tail was aimed from its stored velocity. Several motions never write themselves into that velocity, so the tail spun or pointed the wrong way anywhere on screen.

- Each comet owns a `CometTail`. It aims the existing tail pictures behind the step the comet just took on screen, and it keeps the last heading when that step is tiny. The pictures, the length and the speeds are unchanged. A zoom-only change, or the player turning without moving, does not swing it. The hold and the ease are per frame-time, and a step longer than the view (a respawn or a wrap) is ignored.
- The Golden Comet and the Twin Comets use the same object. Their tail used to turn on a clock (`time`), even while the find sat still.
- Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.7.2`.

## v9.7.1 — Shard bookkeeping (Nov 13 2026)

Nothing Brian asked to see is different. The eat still lasts the same time and travels the same arc.

- The painted shard-mask sheet is kept at `assets/fx/source/shard_masks_sheet.jpg`, with its note beside it. `assets/fx/shard_mask.SOURCE.md` points there.
- A shard's reach is half its real diagonal (`0.5·hypot(dw, dh)·scale`), so a wide shard fades when that corner meets the shadow. Square shards are unchanged apart from the rounding of the old 0.71 factor.
- `shadowRadius()` in `js/art/hole.js` is the same size the hole used before v9.7 (`radius·1.3·(1 + gulp·0.08)`, and gulp is 0 under Reduce Motion). The hole still draws with it.
- Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.7.1`.

## v9.7 — Calm skies, the original hole (Nov 11 2026)

The galaxies were too busy. Brian liked the hole the way it was. The only thing wrong with it was the grain cloud that circled it all the time.

- **The hole.** It is drawn exactly as it was before this version, in play and in Zen: the same disk, the same edge, the same order. `AccretionRing` and `Absorption` are gone, and so are their images.
- **Debris.** The circling grain stream (`Inflow`, `nIn`) is off. `DebrisField` exists only during a bite: four slices of the eaten item's own sprite appear at that item's angle, just outside the black rim, and orbit with the disk for about half to three-quarters of a turn. They shrink and fade over 0.7–1.0 s and are gone before they touch the shadow. While nothing is being eaten it does not draw. A big catch and a tier-up still get the short warm burst. The rising motes stay.
- **Skies.** Each galaxy draws its painted backdrop (`assets/backdrop_<key>.jpg`). The picture does not scroll. The old coded nebula, star specks and parallax dust are not drawn. A golden galaxy also lays `assets/sky/golden_veil.jpg` over that sky, a full-frame warm haze (`screen` at 0.35).
- **Round 2.** About 45% fewer morsels in view (`DENSITY` 44→24, breathers 52→29; cradle worlds 18→10, reef rocks and meadow buds cut the same way). Each bite is worth that back: food is about 20% wider, gain is 1.12, the usual ceiling is 3 (was 2), and Nursery and Meadow ceilings are 1.67 so those breathers do not stall. A 48s greedy drift on all 7 galaxies is the check. Reef had run about 20% fast, so its gain is 0.66 and its ceiling is 2.45 (now about 0.90× mass and 0.92× progress). Forge had run about 35% fast on the shared ceiling, so its gain is 0.54 and its own ceiling is 2.3 (remeasured at about 1.09× mass and 1.12× progress). Comet stays near the old pace. Armada's progress is 0.82× the old run; only its time to 1.35× mass matches (26.0s before, 25.8s after). It stays the slow wall. The cradle sun has no extra halo and is drawn smaller. Comet rivers are one thin ribbon. The aurora and the pulsar beams stay readable and quiet, and a beam no longer glows the hole. Depth haze is two sparse layers. The combo is one dim `×` line; the mass bonus is unchanged and no longer written out.
- Saves are unchanged (SAVE_VERSION 9). Cache name is `blackhole-v9.7`.

## v9.6.1 — Core split (live Nov 4 2026)

Code structure only. Nothing changes in play, look, sound or saves (SAVE_VERSION stays 9; old saves load).

- `js/game.js` went from 1,821 lines to a 136-line boot file. Its work now lives in single-job systems in
  `js/core/`: GameLoop, Scene, ScreenFlow, ZenSession, CollapseFlow, PlayControls, Feeding, Player,
  RunTracker, Galaxy, Hud, ScreenOverlay, PerfMonitor, Settings, Menus, Lifecycle, GameState, Display.
  They share one `state` and reach each other through one `game` object; no loose globals, and the only
  `window.*` in game.js is the `?debug` hook `__bh`.
- `js/art.js` (1,628 lines) is now an 18-line index with the same exports; painters live in `js/art/`
  by kind of object (dust, rocks, comets, planets, stars, deep sky, hole, rival) plus shared kit, sprite
  cache and quality.
- World mechanics and landmark layouts, object types and biomes moved to plain data files in `js/data/`.
- Removed two unused art helpers and stray imports. sw.js caches every new file (CACHE_NAME blackhole-v9.6.1).

## v9.6 Flagship (Nov 2026)

- **The Flagship is back, and huge.** The Ruined Armada's landmark is repainted as a detailed, hi-res capital-class wreck instead of a blown-up ship sprite: a long armoured hull snapped in two behind its torn habitat ring, stepped prow plates, a bridge tower, hangar wings, radiator vanes, plated decks with dark city blocks and scattered warm windows, scorch and torn holes, and a drive bank where two drives still smoulder.
- Lit like the v9.4 ships: warm light from above, the galaxy's own colour bouncing from below. Steady marker lights, no blinking; embers breathe slowly with the galaxy. Calm: it fades in softly and drifts very slowly.
- Reduce Motion: it holds still and the embers stay steady.
- **Zen:** the Flagship is drawn without its habitat ring (just two short torn spars at the hub), so nothing ever reads as a ring around the hole.
- The two still-warm drives glow soft and dim rather than orange.
- Painted once into a cached picture a little at a time (no hitch), then drawn in one step, so frame cost is unchanged.

## v9.5.2 Touch pass (Nov 2026)

- **Bigger buttons.** Pause, Sound, Stats and Restart are 44×44 px (were 36×36). The volume slider is easier to grab: a 44 px-tall touch area with the same thin 4 px track.
- **Restart can't be hit by accident.** It moved to the far right of the bar, away from Pause, and now asks first with a calm card: "Restart this galaxy?" The bright button is **Keep drifting**; **Restart galaxy** is the quiet one. Escape or tapping outside keeps drifting.
- **Readable HUD labels.** GALAXY and SCALE are 11 px (were 9.3 px on phones) and a little brighter; the biome name and goal line went up a touch.
- **Settings:** On/Off toggles and the music/effects sliders are 44 px tall, and the Breathing guide toggle no longer loses its "Off" half on phones.
- Zen bar is just Pause and Sound. Nothing else changed in play, art or sound. Saves unchanged.
- Code: the bar is its own `HudControls` class (`js/core/HudControls.js`); sizes live in one `:root` block in `css/game.css`.

## v9.5.1 No ring in Zen (Nov 2026)

- **Zen never draws a ring around the hole.** The breathing-guide ring that showed in Zen before the wisp was unlocked is gone, and so is the magnet's dashed pull ring (the magnet still works). With the wisp, it still breathes beside you as before.
- The Breathing guide setting still works outside Zen.

## v9.5 Inflow (Nov 2026)

- **The hole is fed.** A steady stream of glowing matter spirals in along two slowly turning arms. Grains speed up as they fall, and their soft streaks stretch along their motion as they near the disk (far grains are dots, near ones are streaks). Each bite tucks one grain in from where the food was, and the stream warms a little.
- **Soft motes** drift up off the disk and fade, like embers rising.
- **Impact on tier-up and on a big swallow:** a radial bloom of streaked sparks (fast ones are long streaks that shorten as they slow) and a warm glow, landing on the same frame as a new **low, soft swell**: the key's root two octaves down (48–65 Hz) with its exact 2nd and 3rd harmonics, a 60 ms fade-in, a ~2.5 s fade-out and nothing above 190 Hz. No white flash, no shake. A tier-up and a merge never stack (one burst, one swell).
- **Zen:** the impact (burst and swell together) is half strength.
- **Reduce Motion:** a few still embers, no motes, and the impact is a still glow only (the swell still plays).
- Quality: High 112 grains / 20 motes / 40 sparks per tier-up; Lite 44 / 8 / 22. All pooled in typed arrays with fixed caps: no objects, arrays, closures or strings created per frame.
- Dev mode panel has a **Big-swallow impact** button next to Tier up.
- `tools/audio-analyze.py` can analyse existing clips: `python3 tools/audio-analyze.py clip.wav` (adds mids share, sub-band share and a click check).

## v9.4 Ships (Oct 2026)

- **Every ship is redrawn from scratch.** Before, every craft was the same flat lavender stencil with three yellow dots and a blinking light. Now there are five ship classes, each a small painting with plating, panel lines, rim light, tiny warm windows, engine nozzles and one muted colour stripe:
  - **Survey drones:** a pod on solar-panel wings.
  - **Shuttles:** swept lifting bodies with a canopy and twin drives.
  - **Freighters:** a spine of coloured cargo containers, a bridge up front and a drive block with radiator vanes.
  - **Cruisers:** long arrowhead warships with stepped armour plates, side sponsons and three drives.
  - **Capital ships:** city-sized arks with an edge-on habitat ring, hangar decks with lit bays, radiator vanes and a bank of four drives.
- **Ships get bigger as you do.** Drones and shuttles come first, freighters and cruisers next, and capital ships only at the top scales. Bigger catches are one class up.
- **Wrecks vs living ships.** In the Ruined Armada (and in Derelict Flotillas) ships are dead: dark windows, scorch, torn plates with the frame showing, and capital wrecks snapped in two. They tumble very slowly. Elsewhere ships are alive: they turn to face where they're gliding, often fly with one or two wingmen, and their engines glow dimly and breathe slowly with the galaxy. **The blinking light is gone** (it flickered).
- **Eating a ship:** it splits into four hull plates that spiral softly into the hole. No flash.
- **The Flagship** is now a broken capital ship with its own slow debris field. It sits a little back from play (the sky shows through it).
- **Ruined Armada hulls** now crumble off torn hull plates (they used to be generic pebbles), with a few slow motes of dust instead of a lavender confetti burst.
- **Derelict Flotillas** drift in as one loose line on a shared heading.
- **Far away:** ships in the hazy back layers are the class of that scale, and keep their heading as they drift forward into play.
- Under the hood, all ship code lives in `js/ships.js`, with one surface for class, painter, motion and break-apart. Saves are unchanged.

## v9.3 Calm currents + dev mode (Oct 2026)

- **Comet Current is calm now.** The "waves" were the painted sky (about 60 bright diagonal bands) plus wide glowing river ribbons with fast streaks. The sky is now soft cloud with three barely-there lanes; the rivers are one faint ribbon with a few sparse streaks that creep along very slowly (still under Reduce Motion). You can still see and ride them.
- **Neutron Forge is a bit quieter:** pulsar beams sweep about a third slower and are a little softer; the sky's shock shells are fainter.
- **Dev mode (hidden play-test panel).** Open the game with `?dev`, or tap the version line at the bottom of Settings 7 times. A small **DEV** button appears bottom-left. From it: pick a galaxy, biome, scale, run depth, Zen and Companion, then start a sandbox run. Inside: fire any event, tier up (reveal + merge), wisp on/off, freeze time, FPS overlay, collapse prompt. **Your real save is never touched**: it is set aside on entry, every save is switched off inside, and "Exit sandbox" puts it back and returns to the title. "Turn dev mode off" hides it again.
- Offline cache now includes the `js/core/` files.

## v9.2 Growth Witness (Oct 2026)

- **The wisp is now something you earn.** After your first collapse, light **Companion** on the constellation (Appetite, 5 Dark Matter) and a little wisp joins you for good.
- **It has a purpose: it witnesses your growth.** When you grow into a new scale it glows and widens its orbit with the "world opens" moment, then drifts once toward food your new size. It still twirls after a big catch or a find and rests in breather galaxies. The old random food tours are gone.
- **Zen:** once it's with you, it breathes beside the hole (in for 4, out for 6). Before that, Zen shows the soft breathing ring.
- **Hungry Wisp** now needs Companion first.
- **Saves:** if you've collapsed before, or owned Hungry Wisp, Companion is already lit for you.
- Under the hood the wisp is a `Wisp` class with skin and animation hooks, so colours and new motions can come later without a rewrite.

## v9.1 Systems & a wider view (Oct 2026)

- **Code you can upgrade piece by piece.** The messiest parts of the main loop are now small system classes in `js/core/` — Camera, Growth, GalaxyFlow, Fx — each with a clear public surface. Entities stay plain objects so the hot loops stay allocation-free. Swap or enhance one system without rewriting the rest.
- **Growth feels bigger when a new scale arrives.** On a tier-up the next layer still drifts in from the haze, and now:
  - A soft radial "world opens" pulse lifts around you (calm, no flash; off under Reduce Motion).
  - Things arriving get a warm arrival rim while they sharpen.
  - The banner names what drifted closer ("Asteroids drift closer").
- Saves are unchanged (still v8). Zen, Ascension and the one loop are the same.

## v9.0 One loop (Oct 2026)

- **One loop: born, grow, collapse, reborn stronger.** Growing (tier-ups and new layers arriving) is the progression inside a run. Collapse is the only reset, Dark Matter the only currency, the constellation the only upgrade screen.
- **No more stardust or shop.** What you had (unspent stardust plus everything you'd spent on upgrades) came back as Dark Matter, 25 stardust each. Galaxy perks you'd earned give 8 Dark Matter each. Their best effects now live on the constellation:
  - Solar Wind: +15% speed.
  - Momentum: bigger combos and a longer combo window.
  - Second Helping: power-ups last longer and show up more often.
  - Quiet Cradle: breather galaxies need less growth.
  - Star Reader: goal stars give double Dark Matter.
- **Galaxies flow into each other.** No summary screen: when you outgrow a galaxy, the view softly fades toward the next one while you keep drifting, and it opens around you with its name and a soft chime. The star joins your map quietly. The star map is now also in the pause menu.
- **Collapse when it feels heavy.** When growth clearly slows, a soft "Growth is slowing · Collapse?" appears (also in the pause menu). Collapse shows your Dark Matter, then the constellation, then you are reborn: the newborn beginning plays again ("Collapse 1. Reborn. Grow.").
- **Goal stars are optional.** Each new best star gives +2 Dark Matter and is noted in your logbook. No perks hang on them.
- **Milestones trimmed** to golden galaxies, supernova runs and skins.
- **Everything fits your size.** Events only bring things you can eat or that are one size up. In Space Dust a meteor shower becomes a gentle Dust Drift, and a stellar birth becomes a Soft Bloom.
- **Pacing:** Planet Nursery, Void Rift and Star Meadow are a little quicker. Comet Current and Ruined Armada stay the slow walls. First collapse comes after about half an hour.
- **New art:** every kind of object has its own painted looks. Dust is soft drifting grains, asteroids are lumpy and lit, shower meteors arrive glowing, comets have tails, and moons, planets (10 kinds), stars, nebulae and galaxies all vary.

## v8.6 A real beginning (Oct 2026)

- **Starting over now begins in the dark.** In v8.5, "Start completely over" did play the intro, but it was a few faint words over the galaxy behind the title. It looked like you'd just been dropped into a galaxy.
- **The beginning now:**
  - The screen fades to a dark void and the galaxy is gone.
  - "Black Hole · Galaxy Eater" appears, then "Drift.", "Eat what's smaller." and "Grow."
  - The void slowly lifts, and your newborn hole is born in place, growing from a speck among the dust.
  - Then the controls tip and "You've just been born."
- **Same beginning on first launch.**
- **It can't be lost.** If the app is closed or reloaded before the beginning has played, it plays the next time you open the app.
- **Starting over also closes any open menu or pause screen first.**
- **Updates arrive reliably.** An installed app now checks for a new version every time you return to it. When one arrives, the game saves and reloads at a calm moment (on the title screen or while the app is in the background), then comes back to where you were.

## v8.5 True fresh start (Oct 2026)

- **"Start completely over" on the title screen now really starts from the beginning.** After you confirm, the first-launch intro plays ("Drift. Eat what's smaller. Grow."), then the drift-in. You begin as a newborn hole with only dust, in galaxy 1. Before, it dropped you straight into a galaxy.
- **Every first-time moment comes back:**
  - The controls tip and the "You've just been born" line.
  - Wisp's introduction.
  - The tier and merge captions.
  - Galaxy mechanic captions.
  - The codex "seen" entries.
- **What resets:** your run, Dark Matter, perks, goal stars, collapses and the star map. Any Zen session also ends.
- **What stays:** settings, lifetime records, fastest times, the discovery logbook and Zen notes.

## v8.4 Still tiny (Oct 2026)

Right after your first growth step, the play area no longer shows moon- or planet-sized things you can't eat. Pacing and saves are unchanged.

- **Big objects in play are at most about one tier above you.** Anything two or more tiers up stays in the soft back layers until you grow into it. This also applies to each galaxy's signature object, so for example there are no tiny planets drifting around a pebble-sized hole.
- **"Bigger fish" are now 1.3–2.2× your size** (they were 1.4–2.6×), so they read as things you'll eat soon. At Grit & Pebbles they are rough rocks only.
- **The Debris Reef reefs start as faint haze while you're newborn.** They merge in with their rock when you reach Grit & Pebbles, and their caption waits until then.
- **New opening line** for a fresh game: "You've just been born. Drift and gather the dust."

## v8.3 Growth you can feel (Oct 2026)

The game now puts one thing first: feeling yourself grow. DESIGN.md opens with a North Star section that every change is checked against. Saves from v1 to v8.1 still load, and galaxy clear times are unchanged within normal run-to-run variation.

**A layered world**
- A fresh game starts with only dust in play. You're a newborn, minuscule hole.
- Everything bigger waits in soft background depth layers (new `js/depth.js`). These are blurred, hazy, dimmer, smaller and slower-moving, and you can't touch them. Pebbles sit just behind, meteors and comets further back, then moons, planets and stars.
- When you grow big enough to eat a tier, its layer merges into play. The objects drift forward and sharpen over about 2.5 seconds, along with the usual camera pull-back. The first time, a quiet chime plays with a caption such as "You're big enough now. The pebbles drift closer."
- Each new galaxy starts the same way, with fine food at your scale and the bigger things behind.
- Large things you can't eat yet never appear while you're a newborn (tier 0), and they drift in from the back layer instead of popping in.
- Rivals also drift in from the back. They fade in over about 2.5 seconds and only interact once fully arrived.

**You visibly outgrow your food**
- Between tier-ups, new food is sized from a slowly lagging reference, so the hole grows visibly larger than the crumbs around it. Bite values compensate, so pace is unchanged.

**Calmer level 1**
- Removed the branching, glowing "tendrils" from the Debris Reef. These were the snake-like trails, from both the reef landmark sprite and the reef sky. The reef keeps its soft teal banks, with a few faint glints in their place.

## v8.1 Painterly, bolder (Oct 2026)

A second, much bolder art pass. Gameplay, balance, audio and saves are unchanged, and saves from v1 to v7 still load.

**Black hole**
- The disk is now Interstellar-style. It is a flat, thin, wide band out to 3.6× the hole's radius (it was 2.25×), with layered turbulent bands, dark lanes, and a gradient from white-hot inside through gold and ember to deep red.
- The far side of the disk is lensed into a bright arc over the shadow and a thin arc under it.
- The photon ring is crisp and brighter on the approaching side. Beaming, a warm wide bloom and shimmer (High only) remain.

**Skies**
- Every biome has its own painted sky (new `js/sky.js`), painted once per biome and screen size at half resolution. It replaces the flat background fill, so it costs no extra full-screen blit.
  - Reef: tendrils over teal banks.
  - Comet Current: icy flowing currents.
  - Planet Nursery: green-gold glow with dust pillars.
  - Ruined Armada: violet and amber smoke with heavy dust lanes.
  - Void Rift: a glowing cleft.
  - Star Meadow: golden haze and dense stars.
  - Neutron Forge: shock shells.
- Every sky also gets distant galaxies and dark dust lanes.
- Slow parallax drift, on top of the existing parallax star, cloud and dust layers.

**Objects** (consistent upper-left light)
- Rocks: speckle grit and terminators.
- Comets: an icy nucleus, a glowing coma and sunward jets, plus two tails (a curved dust tail and a straight blue ion tail).
- Gas giants: more bands and storms, a shadow cast by the rings across the globe, the planet's shadow on the rings behind it, and a Cassini gap.
- Stars: granulation, limb darkening and coronal streamers.
- Nebula and galaxy food: more puffs, dust lanes, and more stars in spiral arms.

**Effects**
- Particles are curved, glowing spiral streaks (glow pass on High).
- Big catches stretch toward the hole and glow as they go in (spaghettification); with Reduce Motion they simply shrink.
- Tier reveal: a gentle bloom swell and an expanding dust ring (fixed size under Reduce Motion).
- Rivals: painted violet holes with their own disk, lensed arc and ring. They turn gold once you can eat them.
- Discoveries: each find has its own cached sprite (petals, rings, a comet head with tail, orbiting motes).
- Landmarks:
  - Reefs get painted coral.
  - The Cradle gets a protoplanetary disk.
  - Comet rivers are brighter.
  - Armada hulls are more visible.
  - The aurora gets curtains.
  - Meadows get blossom fields.
  - Pulsar beams get bright cores.
- Wisp: an outer aura with faint rays, plus trailing motes.
- Overlays fade in smoothly.

**App**
- A new icon (192, 512 and maskable 512), rendered from the game's own black hole (`tools/make-icons.py`).
- A splash screen that fades out by itself.

**Perf** (headless, 20 s at galaxy 5, JS ms per frame)
- High: 1.11 avg / 1.6 p95.
- Lite: 0.53 / 0.8.
- Auto stayed on High with 0 drops (2 runs).
- Allocation stays at about 1.8 MB/s. Some per-frame allocations were removed (tail keys, beam side array, particle options).

## v8.0 Painterly (Oct 2026)

A visual pass with no gameplay change. Balance, audio and saves are the same; saves from v1 to v7 still load.

**Wisp**
- In Zen the wisp stays in a close, steady orbit beside the hole and keeps breathing (4 in / 6 out). It no longer drifts off to hint at food or lean toward discoveries.
- In all modes the wisp is drawn last in the world, above every object, particle and the hole, with a soft dark backing so it reads against bright stars.

**Black hole**
- The approaching side of the disk is brighter and whiter (relativistic beaming). The photon ring is brighter and asymmetric, with a wide soft bloom (High only).
- A faint heat shimmer on the photon ring (High only; off with Reduce Motion).

**Sky**
- Nebula clouds are painted from many soft puffs in two biome hues, with a glowing heart and dark dust lanes. There are 5 cloud shapes on High and 3 smaller ones on Lite.
- Stars come in colour temperatures from blue-white to orange-red. Brighter stars get a soft halo (High), and some parallax stars twinkle slowly (High; off with Reduce Motion).
- A soft vignette and a gentle per-biome colour grade. This is a GPU-composited CSS layer, so it costs no canvas time. Lite keeps the vignette and drops the grade.

**Objects**
- Planets and moons have a day/night terminator, limb darkening, a crescent of scattered light on the lit limb and a faint night-side bounce light. Meteors get the terminator (High), and rocky debris gets a rim light (High).
- All of it is painted once into the sprite cache, so nothing extra runs per frame.

**UI**
- Glass panels with a top highlight and blur; refined buttons with a gradient primary; a gradient title wordmark; consistent spacing. Transitions are skipped under Reduce Motion.

**Perf** (headless, 20 s at galaxy 5, JS ms per frame)
- High: 0.95 avg / 1.3 p95 (v7.2: 0.84 / 1.1).
- Lite: 0.48 / 0.6 (v7.2: 0.43 / 0.6).
- Auto stayed on High with 0 drops.
- The per-frame biome-glow gradient is now a cached canvas.

## v7.2 Lean (Oct 2026)

A refactor with no gameplay change. Behaviour, balance, audio and saves are the same, and saves
from v1 to v7 still load.

**Removed**
- The hidden old Zen/timed toggle, along with the timer code that only ran when it was off: the
  hidden Time/Best HUD, the par and speed bonus, "New record" stardust, the 1% bump mass loss,
  and the toggle's hint and CSS.
- The bottom-bar "Reset All" button. Use **Start completely over…** on the title instead.
- Dead screen shake (nothing has triggered it since v3).
- 15 unused functions and constants, plus unused imports.
- A per-entity random id string that was never read.
- A no-op sprite "prerender" hook.
- A duplicate seeded RNG.

**Faster**
- Every entity now has one fixed shape, so position and velocity updates no longer box numbers.
- The edge arrows keep the nearest 6 in fixed slots, with no per-frame array or sort.
- Minimap and arrow colour strings are cached.
- A 2-argument `hypot` in the hot modules.
- Particles and eaten objects are compacted in place instead of `splice`d.
- About 40% less garbage per second and half as many garbage collections; see DESIGN.md §7e.

**Fixed**
- Settings opened from the title screen had its **Done** button hidden under the title buttons.

Service worker cache `blackhole-v7.2`.

## v7.1 Calm Sound (Oct 2026)

Brian said the music gave him a headache and the effects were still harsh. The audio was rebuilt
from research (see `docs/AUDIO_RESEARCH.md` for the sources and rules).

- **New bed.** Soft brown noise, like distant surf, replaces the synth drone. It swells gently with
  the breath (4 s in, 6 s out). The old drone had detuned oscillators, a 2.01× "almost octave", a
  1.498 fifth, triangle overtones and LFO layers. That beating and roughness is the likely headache
  cause.
- **New music.** Sparse single sine notes in just intonation: one every 5.5–9 s, each with a slow
  2.5 s fade-in. Only exact consonances (octave, fifth, fourth, wide third) ever overlap, so nothing
  beats. Scales and tiers only open the note pool a little. They never stack layers.
- **Softer effects.** Every effect is a soft sine "water-drop" pluck in the key, 380–1,000 Hz, with a
  fade-in of at least 20 ms. Rapid bites thin out (90 ms minimum gap), and the combo chime plays only
  every 10th bite.
- **Safer mix.** The whole mix passes a 1.8 kHz lowpass and a 150 Hz highpass (phone speakers can't
  play deep bass cleanly). Default levels are lower.
- **Volume settings.** Settings now has separate **Music** and **Sound effects** sliders with
  on/off switches.
- **Measured.** These come from an offline 30 s render at default volume (`tools/audio-analyze.py`):
  - Peak −22 dBFS, RMS −37 dBFS.
  - Spectral centroid 338 Hz (383 Hz at deeper scales).
  - 0.002% of energy in the 2–5 kHz band.
  - The music's envelope-roughness index is 0.022, against 0.092 for the old Reef drone.
- **Zen visuals.** The breathing ring around the hole is gone. Your wisp is now the breath guide:
  it swells and brightens on the 4 s in-breath and settles on the 6 s out-breath. There is an
  optional, off-by-default "breathe in / breathe out" words setting. Zen's pull now follows the same
  4/6 rhythm.
- Service worker cache `blackhole-v7.1`.

## v7.0 Ascension + Zen (Oct 2026)

Two modes with clear jobs. Save version 7; older saves migrate, so the current journey becomes your
first Ascension run.

**Ascension**: the long, deep climb. It replaces the old Zen/timed toggle and stays calm with no clock.
- **Run depth.**
  - Each galaxy deeper needs 18% more growth than the last, and food thins 3.5% (floor 62%).
  - From Galaxy 3, calm violet rival holes drift and feed. They ease you aside and never take mass.
  - Outgrow a rival and it turns gold, and you can swallow it.
- **Collapse into a singularity.**
  - Available from the pause menu or summary once you've cleared 3 galaxies.
  - The run resets for Dark Matter: `3·cleared^1.5 + 2·peak scale`, plus golden galaxies and finds.
  - A slow, soft singularity screen plays.
- **Constellation**: 27 perks across Reach, Appetite and Fortune.
  - Two forks per branch.
  - Costs: 8 / 16 / 28 / 45 / 70 / 100 / 150.
  - 7 galaxy perks.
- **Galaxy goals.** Each galaxy type has its own 1–3 star goal, shown softly under the galaxy name.
  Three stars unlocks that galaxy's perk.
- **Milestones**: golden galaxies and the Ember skin (1), keep Seed Mass (2), supernova runs and
  Aurora (3), deep variants (4), head start (5), Pearl (6), keep all upgrades (8).
- **Variable rewards**:
  - golden galaxies (×3 stardust)
  - supernova runs (bites ×1.5)
  - shining finds (+3 Dark Matter)
- Stardust and the shop stay as the in-run layer. They reset on collapse.

**Zen session**: a refocus tool.
- Pick 3, 5 or 10 minutes. The session goes settle → flow → wind-down, and food thins as the music
  resolves to one held note.
- The pull breathes at about 6 per minute: things drift out as you breathe in and come to you as
  you breathe out.
- **Clean exit:**
  1. Three guided breaths, which you can skip.
  2. An optional "What's the one thing you're doing next?"
  3. "Go do it." and a single "Back to the title" button.
- No rewards, streaks or "one more". Your Ascension run is untouched.

Also:
- New codex entries.
- Hole skin setting.
- `tools/collapse-sim.mjs` (collapse-curve model).
- New sounds are as soft as v6.0.1.
- Service worker cache `blackhole-v7.0`.

## v6.0.1 Softer Sound (Oct 2026)

Brian found the sounds too sharp. Every sound effect is softer now; the drone and music layers are unchanged.

- Melodic bites play an octave lower, about 40% quieter, with a 50ms fade-in and a longer, gentle
  release. The suction "hush" is now a soft lowpass, eased in instead of clicked on.
- All effects are sine or triangle only. They pass through a warm lowpass filter (1.6 kHz). Every
  chime and cue fades in over at least 45ms and rings out longer.
- Combo chime is less than half as loud and slower. The big-catch chime, tier chime, galaxy-complete
  chord and bump are all quieter and rounder.
- New master chain: a gentle, slow compressor followed by a soft limiter, so stacked bites never poke out.
- Service worker cache `blackhole-v6.0.1`.

## v6.0 Next Level (Oct 2026)

Balance and feel, from a bot playtest. Time per galaxy is unchanged (checked with the playtest bot
against v5.2).

- **Meatier bites.** Food is bigger and a little sparser (food 12-30% of your size, was 8-22%;
  ~44 objects around the view, was 60). Each bite is worth more and the hole visibly swells a touch
  on every bite. Gains are retuned so each galaxy takes the same time as before.
- **Big catches.** Things you've nearly outgrown get a soft gold halo that warms as you close in,
  and turns steady once they fit. Eating one is a slow (~1s) swirling swallow with a warm chime in
  the galaxy's key. The old tiny screen shake on big catches is gone.
- **Discoveries + Logbook.** 21 rare, biome-themed finds (3 per galaxy type: Golden Comet, Lost
  Probe, Whale Nebula, Dandelion Star...). One or two hide in each galaxy (one in breathers), planted
  ahead of you and following you like the mechanics do. A soft edge glow fades in over ~2.5s when
  one is near, with a one-time caption. Drift into it for a gentle rising phrase. The new Logbook
  (title screen or Stats) lists what you've found and when. Save version 6: older saves migrate
  with an empty logbook.
- **Livelier wisp.** It twirls after a big catch, curls up and rests close by during breathers (no
  hints there), and perks up, brighter and leaning that way, when a discovery is near.
- **Melodic bites.** Each bite plays the next note of an 8-note pentatonic phrase in the biome's key,
  so a streak sounds like a tune. The phrase drifts one note every 12 bites, restarts after a pause
  and is new each galaxy. Bite and combo sounds are softer and in key.
- **End-of-galaxy ritual.** Before the summary, the star map opens for a quiet moment: the new star
  drifts up and settles into your sky, with one line about your discoveries or best catch. A low,
  slow chord plays. Tap to move on, or it continues by itself after ~7s. Reduce Motion fades the
  star in place.
- Codex: new "What's that?" entries for the golden halo, the shimmer, the wisp and the new star.
- Service worker cache `blackhole-v6.0`.

## v5.2 Star Map & Wisp (Oct 2026)

- **Star map.** A slowly drifting sky with one star for every galaxy you've cleared, coloured by
  its biome and joined by soft constellation lines. Tap a star for the galaxy's name, the date you
  cleared it and the biggest scale you reached there. Open it from the title screen or from Stats.
  Galaxies cleared before v5.2 are filled in from your save (no date, scale estimated).
  It's its own screen and only animates while it's open.
- **Companion wisp.** A small glowing light drifts beside the hole, breathes with the 10s rhythm,
  grows a little with each scale and every 20-30s floats toward something tasty nearby as a hint.
  It never eats or gets in the way. Name it in Settings (default "Wisp"). Reduce Motion slows it
  and drops its trail.
- **Save backup.** Settings > Save backup: Export copies a backup code and downloads it as a .txt
  file; Import takes a pasted code or a file, checks it (checksum, version), shows what's in it
  and asks before replacing your journey.
- **Cleanup.** The `window.__bh` test hook only loads on localhost or with `?debug`; debug readouts
  trimmed. README rewritten; version history moved here. Version shown in Settings.
- Service worker cache `blackhole-v5.2`.

## v5.1 Polish (Oct 2026)

- **Galaxy mechanics follow you.** Rivers, reefs, the Cradle, hulls, aurora, meadows and pulsars
  used to exist only near where a scale began. Now when you travel away from them a new set is
  built ahead of you at the same scale, and earlier sets come back if you return. Fixes Comet
  Current rivers disappearing after the start.
- Cradle orbiters and Armada hulls regrow while you're nearby.
- Big-scale food (systems, nebulae, clusters, galaxies) is drawn larger so it reads on screen.
- Radar shows landmark icons on its rim when they're out of range.
- Landmark names no longer overlap a tier reveal.
- Pacing retune (regular galaxies ~3-5 min, breathers ~70s; Void Rift and Ruined Armada adjusted).

## v5.0 Vast

The universe now opens up as you grow instead of feeling like a fishbowl.

- **One long journey of scales.** You start as a speck among space dust and climb a ladder:
  Space Dust → Grit & Pebbles → Asteroids → Comets & Ice → Moons → Planets → Giant Worlds →
  Stars → Star Systems → Nebulae → Star Clusters → Galaxies → Galaxy Groups → Cosmic Web (and on).
  Each step is 2.6× in size. The HUD's top-right shows your current scale.
- **Your size carries over.** Each galaxy starts where the last one ended, with fresh fine dust
  around you, and grows you a little further (about one scale step per regular galaxy, half a step
  in a breather). Growth is slower and finer than before: lots of small bites.
- **A wider view.** When you cross into a new scale the camera slowly pulls back (about 2.5s) while
  you keep moving, a soft chime plays, and a quiet line names the new scale. Bigger kinds of
  objects start drifting in.
- **No edge.** Space goes on forever: things appear just outside your view and quietly recycle
  once they're far behind, keeping a steady ~60 objects around you.
- **Layered sky.** Four parallax layers (distant galaxies, nebula clouds, stars, near dust) each
  react to zoom differently, so a pull-back feels deep rather than flat.
- **Landmarks per scale.** Each galaxy's landmarks and mechanic (reefs, rivers, the Cradle, hulls,
  aurora, meadows, pulsars) are rebuilt at every new scale. The old ones stay where they were
  and shrink away behind you.
- **Local radar.** The minimap is now centred on you with a faint trail of where you've been.
- **Smaller disk.** The black hole's glow and accretion disk take up less of the screen.
- **Music grows with you.** Each scale adds one soft layer to the drone (shimmer, low bass, slow
  plucks, air, an open fifth, distant bells), up to six.
- Older saves start at a scale that matches how far they'd got; a half-played galaxy restarts.

## v4.1 Worlds

Every galaxy now has its own gentle mechanic and a few named landmarks (names fade in softly when you arrive, icons on the minimap, and a faint edge hint points to the nearest one when food runs thin). Each galaxy's signature event feeds its mechanic. All of it is in the Stats codex.

| Galaxy | Mechanic | Paired event |
|---|---|---|
| Debris Reef | Teal reefs hold rock clusters and regrow after you graze them (The Shoals, Pebble Reach, Old Reef, Driftstone) | Meteor Shower reseeds the reefs faster |
| Comet Current | Two rivers of light carry you and their comets along (The Long River, Glacier Run) | Comet Stream pours comets in upstream |
| Planet Nursery | A young sun, The Cradle, with planets on slow orbits; they leave orbit when you come close | Stellar Birth adds new worlds to a ring |
| Ruined Armada | Brittle hulls crumble softly when bumped, shedding edible pieces and shrinking (The Flagship, The Broken Line) | Derelict Flotilla brings brittle hulls |
| Void Rift | An aurora ribbon where small food keeps appearing and drifting along (The Aurora, Stillwater) | Void Gift makes it glow and feed faster |
| Star Meadow | Star buds bloom over ~30s; patient bites are bigger (Goldfield, Sunpatch, The Orchard) | Stellar Birth makes the nearest meadow bloom |
| Neutron Forge | Slow pulsar beams sweep the forge; inside one, food gives +50% mass (The Lighthouse, Ember Pulsar) | Gravity Wave makes the beams flare wider |

Landmarks are seeded by galaxy number (same layout after a reload) and scale with the galaxy as you grow.

**Pacing (bot):** regular galaxies keep 26% of a bite's mass (breathers 50%), bite caps 4.2% / 5.6% of your mass, plus a per-galaxy `gainK` (Comet 0.85, Forge 0.8, Meadow 1.15). The greedy bot clears regular galaxies in about 2.5 to 3.8 min and breathers in about 1 to 1.5 min.

## v4.0 Feels Finished

- **Title screen**: the live game is the backdrop, with a slow close-up of your black hole. Continue (shows your galaxy), New Game (asks first; keeps settings, records and codex) and Settings. Shown when the app opens after more than 10 minutes away; otherwise you drop straight back in.
- **First-launch intro**: three quiet lines ("Drift. / Eat what's smaller. / Grow.") over the hole, about 11 seconds, with Skip. Shown once, never again (not even after New Game).
- **Drift-in**: Continue eases the camera into the hole, a breath of dark, then play.
- **Pause menu**: Resume / Settings / Title screen.
- **Painterly art (all code-drawn)**: lit planets with soft cloud bands, atmospheres, rings and moons; stars with coronas and gentle twinkle; cratered meteors; muted wreck hulls with warm windows; comet heads with tapered tails; soft dust.
- **New black hole**: tilted accretion disk that swirls (inner faster than outer), spins up a little when you eat, a photon ring, light bent over the top (lensed arc) and background stars magnified around the edge.
- **Particles**: soft glowing streaks that swirl and spiral into the hole. Reduce Motion keeps them short and fewer.
- **Backgrounds**: two layers of big soft nebula clouds in each biome's colours.
- **Performance**: every object is painted once into a small cached canvas (by type, colour, variant, on-screen size) and stamped each frame; painting is capped at ~2.5 ms per frame. Settings > Visual quality: Auto (default), High, Lite. Auto drops to Lite (1.5x pixel density, one disk layer, no star lensing, fewer particles) if frames run long. `__bh.perf()` reports frame work time.

## v3.0 Calm & Themed

Built to be a calm, centring time-waster: no startling events, no punishing fail states.

- **Zen mode (on by default):** no clock, no par or time records, bumping costs nothing. Toggle with the **Zen** button or in Stats → Settings.
- **Every event is telegraphed:** a 2.5s soft warning (edge glow, a breathing ring, or gathering light) plus a calm caption the first time. Events are spaced 25-40s apart, never in the first 30s, max 5 per galaxy (3 in breathers).
- **Void Gift:** the old Void Pulse now gently draws nearby food *toward* you.
- **Themed galaxies with a rhythm:** Debris Reef → Comet Current → *Planet Nursery* → Ruined Armada → Void Rift → *Star Meadow* → Neutron Forge → … Every 3rd galaxy is a short "breather" (~1-1.5 min) full of big, easy food. Each biome has its own palette, drone chord, eat-sound key (major pentatonic) and signature event.
- **Breathing pulse:** the drone, biome glow and hole halo swell on a slow 10s cycle (~6 breaths/min). Optional breathing guide ring.
- **Softer everything:** eased bumps (no screen shake; combo pauses instead of resetting), bloom instead of a white flash, soft pad cues, power-ups rarer/longer and fading out instead of ending abruptly.
- **Settings:** Zen, breathing guide, soft palette, reduce motion, touch controls. **"What's that?" codex** in Stats explains every event and galaxy you've seen.

Tuning knobs: `CFG` event spacing in `js/living-world.js`, power-up timings in `js/powerups.js`, `BREATHER_TARGET` in `js/progression.js`, `MAX_BITE` / `BREATHER_BITE` / bump constants in `js/game.js`.

## v2.0

- **Upgrade shop + stardust**: every cleared galaxy pays out stardust (galaxy bonus, objects eaten, best combo, big catches, speed bonus, new records). Spend it on 6 permanent upgrades x 5 levels: Seed Mass, Thrusters, Event Horizon, Gravity Well, Momentum and Power Surge.
- **Galaxy summary screen**: clear time, best combo, objects eaten, big catches, "NEW BEST" badges and a stardust breakdown, with the shop and a Continue button.
- **Stats & Records view** (trophy button): totals, records, fastest clear per galaxy, upgrade levels.
- **Bigger fish**: food and threats now scale with your size. There are always a few red-ringed objects you can't eat yet. Bump into one and you lose a little mass. Outgrow it and swallow it for a **BIG CATCH**.
- **Power-ups**: rare glowing orbs that are always edible. **Magnet** pulls food in, **Slow-Mo** slows the galaxy (not you), **Double Mass** doubles every bite. Active timers show under the HUD.
- **Zoom-out camera** that scales with your size, so the hole stays a sensible size on a phone screen.
- **Real combos**: a 1.25s combo window, and combos add up to +40% mass.
- **Juice**: screen shake, floating text, slurp animation, new sounds for power-ups, bumps, big catches and purchases.
- **Saves mid-galaxy** (mass + run stats), also when the phone backgrounds the app. v1 saves migrate automatically, plus a stardust legacy bonus for galaxies already cleared.
- **PWA fixes**: relative paths (works from a subfolder like GitHub Pages), network-first service worker so edits show up right away, `100dvh` + safe-area layout for phones.

