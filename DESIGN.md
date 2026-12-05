# Black Hole: Galaxy Eater — Design & Handoff

## 0. North Star (read before every change)

**The game is about FEELING yourself grow.** You start as a just-born, minuscule black hole eating
dust, and you become something vast. Every change must strengthen that growth feeling.

**One loop: Born → grow → collapse → reborn stronger.** (v9)
- **Growth is THE progression.** Tier-ups and layer merges are the rewards. There is nothing else to grind for inside a run.
- **Galaxies flow into each other** with a gentle in-play transition: a soft caption, a crossfade, a star quietly added to the star map. No summary screen, no shop, nothing interrupts play.
- **Collapse is the ONLY reset.** **Dark Matter is the ONLY meta currency.** **The perk constellation is the ONLY upgrade screen.**
- **Goal stars are optional discoveries.** They're noted in the logbook and give a little Dark Matter, with no separate perk track.
- **Everything you meet fits your scale.** Every event and object only appears when it's edible or at most one tier up (no meteor showers in Space Dust). Anything bigger waits in the back depth layers.

**Zen exists to calm and refocus, then let you go.** It never traps you.

**Check every change against these three questions. If one gets a "no", rethink the change.**
1. Does it make growth more *felt*? Think scale, the world shrinking around you, and the next layer arriving. Does it fit the one loop, or does it add a second currency, screen or reset?
2. Is it calm? No startles, no flashes, no clutter.
3. Does it serve Zen's purpose? Calm, refocus, then a clean exit.

**Standing preferences (Brian)**
- **Audio:** soft and research-based. See `docs/AUDIO_RESEARCH.md` and §7d. No harsh sounds; music must never cause headaches.
- **Grindy galaxies are welcome as walls.** A slow, heavy galaxy is fine as a gate. There is no actual boss.
- **The wisp (v9.2: an unlock, the Growth Witness):**
  - No wisp until you light **Companion** on the constellation (Appetite, tier 1, 5 DM, opens after your first collapse). Its purpose is to witness growth: a calm glow + wider orbit on every tier-up / layer merge, then ONE soft hint toward food your new size. No random food tours.
  - In Zen it stays beside the hole as the breath guide and doesn't wander off to hint. **Guide rings stay out of Zen** (v9.5.1): no breathing-guide ring, no magnet ring. **The hole looks the way it did before v9.7, in every mode including Zen** (Brian, Nov 11 2026). The only thing removed from that look is the grain cloud that circled it all the time. Debris appears only while something is being eaten, and then it is gone.
  - In every mode it is drawn above everything and is never covered.
- **Zen level pacing is liked.** Keep Zen durations as they are.
- **Keep the prestige/Ascension structure:** collapse → Dark Matter → constellation perks, with optional galaxy goals and calm rivals (v9: one loop, one currency, one upgrade screen).

Read this first if you're the bot picking up this game. It records what the game is for, the
rules it follows, how it works, and how to ship changes. Current version: **v9.17.0** (gentle camera look-ahead, on top of the v9.16.3 screen-space trails, the v9.16.2 world landmark hint fix, the v9.16.1 loop friction, the v9.16.0 quiet growth step, the v9.15.0 comet trails, the v9.14.0 Void Rift aurora, the v9.13.0 Star Meadow, the v9.12.0 reef and flagship, the v9.11.0 Neutron Forge, and the v9.10.0 Galaxy 2 pictures)
(`VERSION` in `js/game.js`, `CACHE_NAME = "blackhole-v9.17.0"` in `sw.js`, `SAVE_VERSION = 9` in `js/save.js`).
Live: https://awsumbtech.github.io/blackhole_game/ (GitHub Pages, built from `main` / root).

## 1. Purpose

- This is Brian's **personal** game. It's ad-free, a time-waster he plays to refocus, lower anxiety and bring his heart rate down.
- **It will never be published.** No Play Store, no monetization, no analytics, no accounts. "Production ready" means it feels finished to him, not that it's ready to ship.
- He plays it on a **Samsung Galaxy S25 Ultra**, installed as a PWA from Chrome (Add to Home screen).

## 2. Design rules (non-negotiable)

1. **Calm.** No startles: no screen shake, no white flashes, no sudden loud sounds, no punishing fail states.
2. **Gentle pacing.** Lots of small bites and slow, fine growth.
3. **Clear cues.** Every event gets a ~2.5s soft telegraph (edge glow, breathing ring or gathering light) and a calm caption the first time. Explain anything new in the Stats > "What's that?" codex.
4. **Themed environments.** Each galaxy (biome) has its own palette, nebula, drone chord, pentatonic eat-sound key, signature event and mechanic.
5. **Breather levels.** Every 3rd galaxy (Planet Nursery, Star Meadow) is a short, generous breather.
6. **Polish before adding features.** Brian has said "keep polishing what we have before we build more". Ask him before starting a new feature, and give him numbered options.
7. **Calm is the default and he loves it.** Since v7.2 the clock, par and time-record code is gone. Ascension has no clock, and bumping costs nothing. Never add them back.
8. A slow 10s breathing pulse (~6 breaths/min) runs through the drone, the biome glow and the hole halo. There's an optional breathing-guide ring.
9. Settings to respect: Reduce Motion, soft palette, breathing guide, visual quality (Auto/High/Lite), touch style.

## 3. Art direction

**Soft and painterly: glows and gradients.** Sprites are still drawn in code (`js/art.js`). From v9.7 the sky, the hole's ring and the eat-streak are supplied paintings in `assets/` (see below), each owned by its own object.
- Lit planets with cloud bands, atmospheres, rings and moons. Stars have coronas, meteors have soft craters, wrecks are muted hulls with warm windows, comets have tapered tails.
- The black hole has a tilted swirling accretion disk, a photon ring, a lensed arc and star lensing.
- Particles are spiral glow streaks. Bloom is used instead of flashes.
- Sprites are painted once into cached canvases (by type, variant and size), with a ~2.5 ms/frame paint budget. Auto quality drops to Lite when frames run long.
- The sky is one still painting per galaxy, owned by `Backdrop` (`assets/backdrop_<key>.jpg`). The old four-layer parallax backdrop was removed in v9.7.
- **v8 Painterly.** Keep the look premium but calm. Light comes from the upper left.
  - **Planets and moons:** a terminator, limb darkening and an atmospheric crescent (`litSphere`). Hard shapes get a rim light (`rimLight`).
  - **The hole:** doppler beaming on the left side of the disk, a lensed ring that is brighter on the left, wide bloom and a faint shimmer.
  - **Clouds:** painterly puffs with dust lanes. Stars span colour temperatures and twinkle slowly (never blink).
  - **Grade:** vignette plus biome grade as a CSS layer (`#grade`, `js/grade.js`).
  - **UI:** glass panels (`--glass`).
  - **Rules:**
    - Paint every new effect into a cache at paint time; per frame it may only stamp sprites.
    - Keep extras High-only (Lite gets the cheap version), and switch movement off with Reduce Motion.
    - Full-screen effects go in CSS, not canvas: a full-screen canvas blit tipped headless Auto into Lite.
  - **The wisp draws last in the world.** In Zen it stays beside the hole.
- **v8.1 (bolder).**
  - **The hole:** an Interstellar-style thin, wide disk (`DISK_IN` 1.45, `DISK_OUT` 3.6, `TILT` 0.17), with lensed arcs over and under the shadow (`arcSprite`). It must read clearly at phone size.
  - **Skies:** each galaxy's sky is the JPG owned by `Backdrop`. The key list is `KEYS` in that file. The old coded per-biome sky painter was removed in v9.7.
  - **Rivals** use `rivalSprite`; **discoveries** have per-find sprites; **landmarks** use `lmSprite` in worlds.js.
  - **Rules:**
    - Every new visual is painted once and stamped.
    - The sky replaces the background fill (no extra full-screen layer).
    - Glow and extra passes are High only; motion is off under Reduce Motion.
  - **Icons:** regenerate with `python3 tools/make-icons.py`.
- **v9 art (every type its own little painting).** Brian: "the space dust looks like mobs", "planets and meteors need different graphics for everything".
  - **Looks:** each type has a set of looks (`LOOKS` in art.js); `lookOf(e)` takes `e.look` if >= 0, else the seed. Types in `OWN` paint their own palette, so their cache key is `type||look|variant` (planet keeps variant for rings/moon). One look always paints the same.
  - **v9.10.0 paintings.** Dust, grit, meteors and comets are pictures (`SpaceDust`, `SpaceRock`, `Comet`, `CometTail`, `CometSparkle`). A comet is cyan or silver from its seed, never a tint. Pebble clusters are a few of the four painted rocks plus a dust wisp; loose pebbles and meteors are one rock, swayed only a little so the upper-left light stays put. Galaxy 2's river is `CurrentStream` (soft wisps and flow motes). Edge arrows and the radar are `EdgeCue` and `RadarInstrument`. A hot meteor still has its entry streak and leading glow. The hole, the HUD, and the save are unchanged.
  - **v9.11.0 Galaxy 7.** The Neutron Forge sky is the painted `assets/backdrop_forge.jpg` (`Backdrop` is unchanged; only the file moved). Pulsar jets are `PulsarBeam`: two opposing paintings from `assets/pulsar`, rotated about the pivot, wider while a gravity wave flares, never a code cone. Neutron cores, both the Forge landmarks and `type === "neutron"` food, are `NeutronStar` from `assets/neutron`. The Lighthouse is the cool core and the Ember Pulsar is the ember core. The radar's Forge landmark is the painted pulsar pip. Star, system, nebula, cluster, and galaxy keep the look they already have. The wisp, the hole, the HUD, and every Forge mechanic (spin `0.0019`, the beam bonus, flare timing, placement) stay as they are.
  - **v9.15.0 comet trails.** The painted tail is no longer one rigid stamp. `CometTail` remembers the comet's world path in a fixed ring and `PictureCatalog.blitSlice` lays that painting along the curve, so a river bend, an orbit, or the hole's pull leaves a trail that actually turned. A resting comet keeps a short soft wisp. A fast current gets a long stream. Reduce Motion holds the billow still and spawns no sparkles. Being eaten fades the trail. Sparkles ride the same wake. The hole, the HUD chrome, and the other paintings stay as they are.
  - **v9.14.0 Galaxy 5 Void Rift.** The sky stays `assets/backdrop_void.jpg` (`Backdrop` is unchanged; that file already matches the approved midnight indigo). The feeding ribbon is `AuroraRift` (`assets/aurora`, role `wisp`). `aurora-wisp-subtle-1` and `aurora-wisp-subtle-2` are chained along `aurora.pts` by arc length, step `0.44` of the wisp length, turned to the tangent, with a slow drift from the frame clock (still when Reduce Motion is on). Each wisp is drawn at height `wide * 1.95` and length `segH * (w / h)`, `wide = b0 * 0.045`, so the visible silk fills the feeding corridor. Screen blend, base alpha `0.15`, `1.45×` while a void gift is boosting. The two code strokes are gone. A missing PNG uses the first decoded sibling; if every wisp is missing, nothing is drawn and food still gathers on the ribbon. The Void Rift radar ribbon is `0.18` (rivers stay `0.35`). The hole, the HUD chrome, and Galaxies 1–4, 6, and 7 stay as they are.
  - **v9.13.0 Galaxy 6 Star Meadow.** The sky is the new `backdrop_meadow.jpg` (`Backdrop` is unchanged). Meadow fields are `MeadowField` (`assets/meadow`, role `field`), a screen blend at 0.32 over the old diameter, turned once per meadow. Growing buds wear `BloomHalo` (role `halo`): the seed picks `bloom-halo-subtle-1` or `bloom-halo-subtle-2`, and `ringRadiusPx` / `sizePx` in the index put the painted ring on the live radius `e.radius * (1.7 + k * 0.6)`. Alpha is `(1 - k) * 0.90 * spawnAlpha`. The glow disc, `lmSprite("meadow")`, and the stroked ring are gone. A missing PNG draws nothing; the bud still blooms and can be eaten. The meadow radar pip is `landmark-meadow`. The hole, the HUD chrome, and Galaxies 1–5 and 7 stay as they are.
  - **v9.12.0 Galaxy 1 and Galaxy 4.** Debris Reef beds are `ReefBed` (`assets/reef`, soft screen blend). The look is picked from role `bed` in manifest order, so another bed is a new row. Haze, the merge fade, and the breath are unchanged. Ruined Armada's landmark is the same `Flagship` class, now blitting `assets/flagship`: hull-1 is the primary hero, hull-2 the darker wreck, and `flagship-ember.png` is a luminous overlay on the same pivot (nose `+x`). The old slice-paint generator is gone. Fade, near-haze, and the slow tumble stay. Reef and flagship radar marks are their own pips, chosen by `landmarkRole` along with the Forge pulsar pip. `backdrop_reef.jpg` and `backdrop_armada.jpg` are the new skies. `Backdrop.js` is unchanged. The hole, the HUD chrome, and Galaxies 2, 3, 5, 6, and 7 stay as they are.
  - **Moons and planets** are the v9.9.0 paintings on `Body`: the types named in `assets/moons` and `assets/planets`. Rings are painted layers.
  - **Stars** by spectral type (`SPECTRA`, M to B, spots on cool stars); the Cradle sun is pinned to `look: 0` (G). **Systems:** sun by type, tilted orbits, little lit worlds, sometimes a companion star or a belt. **Nebulae:** emission, blue reflection, planetary ring, dark pillars (only where the glow is), supernova filaments. **Clusters:** globular or open. **Galaxies:** spiral, barred, elliptical, irregular, edge-on.
  - **Light:** always upper left (`LX, LY`). Rocks sway (sin of rotation, ±0.35 rad) instead of spinning so their light stays put. `shade()` gives a curved terminator; `facets()` lights chips.
  - **Back layers** use 8 looks per type; an object merging forward keeps the look it had in the haze.
  - **Sky/backdrop:** the near "mote" layer is faint dust streaks, far galaxies are dim small smudges with no bright eye-like core (they read as creatures/food before).
- **v9.4 ships (`js/ships.js`).** Brian: "the space ships need a lot of attention." Language, from Foss / Homeworld / The Expanse research:
  - **Silhouette first.** Each class has its own outline, readable at 20 px: drone (pod + solar wings), shuttle (delta), freighter (container spine), cruiser (arrowhead), capital (spine + ring bar + vanes).
  - **Detail hierarchy (big / medium / small):** main hull, then modules (engines, cargo, ring, radiators, bridge), then grouped greebles. Hulls are mirror-symmetric builds of boxes, prows and pods.
  - **Layered plates:** each part is filled lit-from-above. It gets a warm key rim on its upper edge and a bounce rim in the galaxy's own colour (`setShipLight`) on the lower edge, so overlapping plates read as layers.
  - **Panel seams, odd plates, warm window rows.** Windows sell scale, so capital ships carry dense rows. There is one muted accent stripe per look, Foss-style colour blocking.
  - **Engines:** painted nozzles, plus a live glow that breathes with the galaxy breath (never flickers). Nav lights are steady red and green.
  - **Wrecks:** darker, rust-warm hull with scorch and soot streaks. Torn plates are cut out with the frame ribs showing. Capital wrecks have their stern snapped off and rotated.
  - **Light:** living ships are symmetric. They are flipped when heading left so their warm rim stays on top; wrecks keep their baked light and tumble slowly.
  - Ship sprites may use the 200 and 260 px buckets (High), because detail is what sells scale.
  - **Gallery:** `/workspace/bhpt/shipgallery.py` paints every class × look.
- **v9.6 Flagship (`js/core/Flagship.js`).** Retired as a painter in v9.12.0: the landmark is now the painted hull and ember in `assets/flagship` (see the v9.12 note above). What follows is the v9.6 look it replaced. The Ruined Armada landmark is a hi-res capital-class wreck, not a scaled-up ship sprite (the 260 px bucket made it blurry). Same language as §3 ships: warm key rim on top, galaxy bounce rim below (`shipLight()` from ships.js), layered plates with contact shadows, staggered plating, trenches, city blocks, mostly dark windows with a few lit warm clusters, an edge-on habitat ring torn open, a spine snapped in two (the aft half offset and turned), steady (never blinking) marker lights.
  - **One job:** `layout(look)` is pure data, `paint()` is a generator that paints a 2048 px (Lite 1280 px) sprite a few ms per frame (each step flushed into a 1 px canvas so raster cost lands in that frame), `draw()` blits hull + an additive quarter-res ember layer. 2-entry cache keyed by look, galaxy light and quality.
  - **Calm:** it fades in over 1.2 s once painted, drifts its rotation very slowly, embers breathe with the galaxy; under Reduce Motion it is static and embers hold. Haze alpha rises gently from 0.40 to 0.54 as you approach. It stays a backdrop: its hull wrecks carry eat / too-big.
  - **Zen look:** `sprite(..., ring = false)` (worlds.js passes `state.mode !== "zen"`) paints it without the habitat ring loop, only two short torn spars at the hub collar, so it never reads as a ring around the hole. Cached as its own sprite key.
  - **Gallery:** `/workspace/bhpt/flaggallery.py`; shots `/workspace/bhpt/v96shots.py <port> <tag> [rm|zen|eat|g11]`.
  - **Audit tool:** `tools/art-gallery.html?type=planet&px=40&n=12&cols=3&q=high[&hot][&blur=2]` paints every look of a type; `/workspace/bhpt/v9gallery.py` and `v9game.py` screenshot all types and tiers.

- **v9.7 Sky and a hole that only sheds debris while it eats.**
  - **The hole** is the pre-v9.7 painting again (`js/art/hole.js`): the same disk, photon edge and lensed arc, in play and in Zen. The circling grain cloud (`Inflow` `nIn`) is the one thing removed. Rising motes and the impact burst stay.
  - **DebrisField** (`js/core/DebrisField.js`): only while a bite is in flight. Four soft shards, each the eaten item's own sprite through the painted `assets/fx/shard_mask_{1..4}.png`, composited once, cropped to the mask, and cached. A bite happens inside the painted shadow, so the shards are placed at the item's angle on the rim, just outside `shadowRadius` by half the shard's true diagonal (`0.5·hypot(dw, dh)·scale`). They orbit with the disk for about half to three-quarters of a turn over 0.7–1.0 s, tightening, shrinking and fading. Alpha is 0 as that footprint meets the shadow, and nothing is drawn on the black centre. Each shard starts at about 0.25–0.4 of the eaten item, and at least about 6 CSS px. If the masks have not loaded, one piece is the whole sprite on that same rim, still that image only. Idle draws nothing. Cap 18. `clear()` on galaxy init, which covers Zen and collapse. The mask sheet and its note live in `assets/fx/source/`.
  - **Backdrop** (`js/core/Backdrop.js`): one JPG per biome (`assets/backdrop_<key>.jpg`, keys in `KEYS` in that file). Drawn once per frame, cover-fit, no parallax. The old coded sky painter and the four-layer mote backdrop were deleted in v9.7.
  - **GoldenVeil** (`js/core/GoldenVeil.js`): `assets/sky/golden_veil.jpg`, a full-frame warm haze, over the backdrop with `screen` at 0.35, only when the galaxy is golden. Missing file: no-op.
- **v9.8.1 The gold disc and the too-big ring are gone (Nov 16 2026).** Brian: "Remove all gold discs. I hate the circle around the ones that are too big." The filled gold disc is gone for every object type. The warm arrival disc on an object merging in from a back layer is gone too. That object still starts hazy and sharpens as it arrives. The stroked too-big ring is gone for every object type, including ships. Nothing stands in for these cues. A ship's `liveEdge` / `wreckEdge` frame stays. A new too-big cue waits on an art object.
- **v9.5 Inflow (`js/core/Inflow.js`).** Brian liked a live-event visual (strong glow on bright things over a flat saturated background, particles lifting off the main object, a burst where a bass hit and the visuals land together, fast particles stretched into streaks). Adapted to the calm rules:
  - **Inflow:** grains on the disk plane (flattening from a fatter cloud far out to the disk's 0.17 tilt), Kepler-ish (angular speed ∝ r^-1.5, infall ∝ r^-0.5), fed along two slowly turning arms so shear winds them into spiral streams. The streak length grows faster than speed, so far grains are dots and near ones are streaks. The far half draws before the hole, the near half after it. **v9.7:** the circling grain cloud is not drawn (`nIn` stays 0). Motes and the impact burst below remain.
  - **Motes** rise off the disk and fade. **Impact** (tier-up 1.0, big swallow / rival 0.6): a radial spark burst plus a warm bloom, both eased in over ~4–6 frames to match the swell's 60 ms attack, fading over ~1.2 s. Warm cream-to-ember ramp, **never white**. Bursts within ~0.8 s merge.
  - Everything is a stamped soft streak sprite (feathered ends, no hard "pill" strokes), additive, positions in hole radii so it follows and scales with the hole.
  - Backgrounds are untouched: only the hole and its matter glow.
  - **Rule:** visual + sound for an impact always go through `impact(strength)` in game.js, which calls `inflow.burst` and `audio.playSwell` in the same frame. **In Zen the strength is halved** (both together; Brian approved).

## 4. Controls

- **Default:** a floating virtual thumbstick. It appears under the thumb anywhere on screen, and dragging further means a faster drift. Let go to coast. This keeps the whole screen visible, which is why Brian asked for it.
- Option: "follow finger" (Settings). Desktop: mouse, or WASD/arrow keys. Pause with Esc/P or the top-left button.
- Code: `js/input.js`.

### 4b. Controls bar & HUD (v9.5.2, `js/core/HudControls.js`)
- **Layout:** `Pause | Sound + volume | Stats ........ Restart`. Restart sits alone at the far right (was 6 px from Pause), dimmer, because it's rarely needed. Zen shows `Pause | Sound` only.
- **Touch targets:** every bar control is at least **44×44 CSS px** (`--tap`). The bar is 52 px (`--bar-h`). The volume slider has a 44 px-tall touch area while its visible track stays 4 px (`--track-h`, drawn by the track pseudo-element). Settings On/Off toggles, the settings sliders and "Start completely over…" are 44 px tall too.
- **Restart asks first:** a calm card ("Restart this galaxy?", what stays), with the safe choice, **Keep drifting**, as the bright button and **Restart galaxy** as the quiet one. No red, no alarm. The world holds still while it's open; Escape or a tap on the backdrop keeps drifting. From the pause menu it unpauses after restarting.
- **HUD type:** GALAXY / SCALE labels 11 px at 66% (were 9.3 px at 50% on phones), biome 12 px, goal 11.5 px (`--hud-label`, `--hud-biome`, `--hud-goal`).
- **One place for sizes:** the `:root` block at the top of `css/game.css`; `HUD_TAP` in HudControls.js mirrors `--tap` for tests. game.js only passes hooks (pause, restart, audio, volume, stats, hold).
- **Gate:** before calling a build live, run the design-review checklist (390×844 + 375×667 + 412×915 + 844×390 + 1440×900; layout/geometry audits; tap pass; rubric; P0–P3). Script: `/workspace/bhpt/hud/cap.py <root> <port> <outdir>`.

## 5. Growth system — v5 "Vast"

- **Scale-tier ladder** (`js/tiers.js`, `TIER_STEP = 2.6`): Space Dust → Grit & Pebbles → Asteroids → Comets & Ice → Moons → Planets → Giant Worlds → Stars → Star Systems → Nebulae → Star Clusters → Galaxies → Galaxy Groups → Cosmic Web (and on). Each step is 2.6× the hole radius.
- **Continuous journey.** Each galaxy starts again as fine dust around you, but your size is carried over: the **previous peak is the floor**. A regular galaxy gives about one tier, a breather about half a tier.
- **Tier reveal.** The camera slowly pulls back (~2.5s) while you keep moving. A soft chime plays and a quiet line names the new scale. The music adds one layer per tier, up to six.
- **Look-ahead (v9.17.0, `CameraLookAhead`).** While the hole is moving, the camera eases toward a point a little ahead of it: about 0.3s of that drift, capped to a small fraction of the screen so the lean stays the same size at every zoom. Reduce Motion, and a device that asks for reduced motion, leave the lean off. A tier reveal eases it back out. Zoom and the pull-back are unchanged. Touch and the mouse still aim at the world point under the pointer.
- **Growth step (v9.16.0, `GrowthStep` in `js/core/GrowthStep.js`).** At one third and two thirds of the way from a tier's start radius to the next tier line, play one quiet camera ease-back of about 1.2s and one soft chime. The ease is a raised cosine: it leaves and comes back, with no snap and no shake. The tier-up reveal above is unchanged. No caption, no hint, no new food, and no change to spawns, pacing, or progression. Each third fires once per tier (a dip back across the line does not play it again), in every galaxy and every tier. A collapse rebirth or a full start-over clears those marks. A galaxy hop in the same run does not. It does not fire during the intro, birth, collapse, Zen, or while a tier-up reveal is running; if a third would land on that reveal, skip it. Reduce Motion plays the chime and does not move the camera. The chime is one sine, quieter than an eat note, with a slow attack and a long release, on the effects bus so mute and volume still apply.
- **No edges.** Objects spawn in a band just outside the view and recycle at about 2 view radii, keeping a steady density (~25–40 visible, ~60 nearby).
- Radar is centred on you, with a trail and rim markers for out-of-range landmarks.
- Pacing (v5.1): regular galaxies take ~3–5 min, breathers ~70s. **Brian likes these durations; keep them.** v6 made bites bigger and retuned gains per galaxy (`MEATY.byBiome` in `js/core/Feeding.js`) so bot clear times match v5.2 within ~10% (bot baseline: Reef 174s, Comet 267s, Nursery 93s, Armada 255s, Void 213s, Meadow 82s). v6 bot result: Reef 176s, Comet 253s, Nursery 97s, Armada 268s, Void 200s, Meadow 85s. Breathers and Armada are bite-ceiling-bound (`MEATY.capBiome`). Re-run the bot after any pacing change (it can start at any galaxy by seeding a save with that galaxy and floorMass).

### 5b. Growth you can feel (v8.3, `js/depth.js`). This serves the North Star.
- **The play layer holds what fits you now.** A brand-new hole sees only dust: tier 0 food is dust only, with no biome signature and no big fish while in tier 0. Inedible "bigger fish" are kept to the minimum pace needs (3–4 per regular galaxy from tier 1 on, 1–2 in breathers; cutting them to 2 slowed Comet Current ~15%), and they drift in from the back layer. **At most ~1 tier above you (v8.4):** a big type or biome signature whose home tier (the first tier it is food) is more than one above yours never enters play (`homeTier` in tiers.js); bigger fish are 1.3–2.2× your radius (one tier is 2.6×), and at Grit & Pebbles they are rough rock only. Anything 2+ tiers up stays in the back depth layers.
- **Landmarks follow the layers too.** At tier 0 the Debris Reef reefs are faint haze with no rock; the tier-1 set merges in (fades up over `MERGE_FRAMES`) with rock, and its caption (`minTier: 1` in `MECHANICS`) waits until then. A fresh game opens with "You've just been born. Drift and gather the dust."
- **Back depth layers show the next 3 tiers** (layers for tiers t+1, t+2 and t+3; Lite shows 2).
  - They are hazy, dimmer, sparser and on slower parallax, using pre-blurred cached sprites (`blurFor`).
  - Deeper layers look bigger but blurrier: they are huge things far away.
  - They are hashed in screen space, so there is no per-object state. They never interact.
- **Merge on tier-up.** The layer for the tier you just reached steps forward. Up to 14 of its visible objects become real food at the same screen spots.
  - Each one starts at its hazy apparent size (`depthK0`), then sharpens, brightens and grows in over `MERGE_FRAMES` (~2.5s). It is non-interactive while `depthT` < 1.
  - Deeper layers glide forward one step at the same time, and the camera pull-back plays together with the merge.
  - The first time for each tier: the tier chime plus the caption "You're big enough now. The <things> drift closer."
- **You visibly outgrow food within a tier.** Food is sized from a lagging reference: `growRef` = anchor·(R/anchor)^0.4. Fresh food therefore gets relatively smaller as you grow, until the next reveal.
  - `e.gainK` = (full/actual size)² gives back the bite value, so balance is unchanged.
- **Rivals** fade and scale in from the back over 2.5s and can't touch you until fully arrived. **Galaxy start** resets the layers (fine dust at your scale, bigger things behind).
- When adding tiers or types, check `layerTypes()` picks a sensible representative (it scores what is newly prominent at that tier).

## 6. The 7 galaxy mechanics (`js/worlds.js`)

| Galaxy | Mechanic | Paired event |
|---|---|---|
| Debris Reef | Teal reefs of rock clusters that regrow after grazing | Meteor Shower reseeds the reefs |
| Comet Current | Rivers of light carry you and comets along | Comet Stream pours comets in upstream |
| Planet Nursery (breather) | The Cradle: a young sun with orbiting planets that leave orbit as you near | Stellar Birth adds worlds |
| Ruined Armada | Brittle hulls crumble when bumped, shedding food | Derelict Flotilla |
| Void Rift | An aurora ribbon where small food keeps appearing | Void Gift draws food toward you |
| Star Meadow (breather) | Star buds bloom over ~30s, and patient bites are bigger | Stellar Birth blooms the nearest meadow |
| Neutron Forge | Sweeping pulsar beams; food eaten inside one gives +50% mass | Gravity Wave widens the beams |

The rhythm runs Reef → Comet → *Nursery* → Armada → Void → *Meadow* → Forge → repeat. Landmarks are seeded by galaxy number. Per-biome `gainK`: Comet 0.85, Forge 0.8, Meadow 1.15.

**Mechanics regenerate ahead of the player (v5.1).** When you travel away, a new same-scale set is built ahead of you, and earlier sets return if you go back. This fixed Brian's report that Comet Current rivers only existed near the start. Cradle orbiters and Armada hulls also regrow nearby. Any new mechanic must follow you the same way.

## 7. v5.2 features

- **Star map** (`js/starmap.js`, opened from the title screen or Stats): one drifting star per cleared galaxy, coloured by biome and joined by constellation lines. Tap a star for its name, clear date and peak scale. Older saves are back-filled. It only animates while open.
- **Companion wisp** (`js/wisp.js`): since v9.2 an unlock (Companion perk) and a `Wisp` class; see §0. Rename it in Settings once it's with you.
- **Save backup** (`js/save.js`): export as a code or a .txt file, and import with a checksum and version check plus a confirmation. Progress otherwise lives in the browser's localStorage, and saves carry forward through every version.
- Cleanup: the `window.__bh` test hook only loads on localhost or with `?debug`. The version is shown in Settings.

## 7b. v6.0 features ("Next Level")

- **Meatier bites:** food 12–30% of your radius (was 8–22%), ~44 objects around the view (was 60; breathers 52). Each bite swells the hole a touch (`gulp`). Per-galaxy gain factors keep clear times unchanged.
- **Big catches:** bigger fish used to get a soft gold halo from 82% of their size (`BIG_HALO_FROM` in `js/render.js`), steady once edible. Eating one is a ~1s smoothstep swirl (`e.swallow`) with a warm chime in the biome key. No shake. **v9.8.1:** that disc and the too-big ring are removed. A ship's painted gold edge stays (`BIG_HALO_FROM` still gates it). A replacement for the too-big cue waits on an art object.
- **Discoveries** (`js/discoveries.js`): 21 finds, 3 per biome. Planted at ~35s and ~120s (breathers: one at ~22s) just off-screen ahead of you, re-planted ahead if you wander >4.5 view radii away (they follow the player). Cue: soft edge glow fading in over ~2.5s, the wisp leaning toward it, and a one-time caption. Not food. Saved in `records.discoveries` (SAVE_VERSION 6; older saves migrate with `{}`).
- **Logbook** (`js/logbook.js`): opened from the title screen or Stats. Found entries show name, line and when; unfound show "???" per biome.
- **Wisp:** `wispReact(state, "catch"|"discovery")` twirls it; in breathers it rests close with a slow curl and gives no hints; it perks up near a discovery (`state.discoveryNear`).
- **Melodic bites** (`js/audio.js`): an 8-note pentatonic phrase in the biome key, one note per bite, one note drifts every 12 bites, restarts after a 2.5s pause, new phrase per galaxy (`newPhrase`). Bite volume lowered.
- **End-of-galaxy ritual:** (v6–v8; dropped in v9, folded into the in-play galaxy flow: a soft chime and the galaxy caption, the star joins the map silently.)
- Codex: four new "What's that?" entries (golden halo, shimmer, wisp, a new star).

## 7c. v7.0 — two modes, each with one job

**Ascension (the game).** Purpose: a deep, satisfying long-term climb. You always have a next
goal (the next galaxy, the next star rating, the next constellation node, the next milestone),
and every collapse makes you visibly stronger. It is still calm: no clock, no loss, nothing
punishes. Ascension replaced the old non-Zen mode and absorbs the old journey (saves migrate).

**Zen session (the refocus tool).** Purpose: 3, 5 or 10 minutes to reset attention, then get
back to real life. It must never trap Brian. No rewards, streaks, Dark Matter, "one more" button
or saves. It ends with three slow breaths and "What's the one thing you're doing next?" (optional,
kept locally only), then a send-off back to the title.

### Prestige design (v9: one loop) (`js/ascension.js`, `js/rivals.js`, `js/constellation.js`)
Born → grow → collapse → reborn stronger. One reset (Collapse), one meta currency (Dark Matter),
one upgrade screen (the constellation). There is no in-run currency or shop (stardust was removed
in v9; saves refund it, see below).
- **Inside a run, growth is the progression.** Tier-ups and depth-layer merges are the rewards.
- **Galaxy flow** (core/GalaxyFlow.js). At the target size the galaxy
  is credited quietly (stats, records, `galaxyLog` star, run depth). Phase `flowout` (90 frames)
  softly veils the view toward the next galaxy's colour while you keep drifting and eating. The
  next galaxy is built under the veil (`initGalaxy(n, null, true)` keeps your drift), then `flowin`
  (130 frames) lifts it with a caption ("GALAXY N", biome, line; the tier-banner style) and a soft
  chime. Play never stops; no modal. The star map lives in the pause menu and on the title.
- **Tier gating** (`js/tiers.js`): `fitType(state, id)` swaps any explicitly spawned type more than
  one tier up for the biggest food of your tier; `eventFor(state, id)` swaps stream events whose
  content isn't edible yet (meteor shower / comet stream / derelict flotilla → meteor shower or
  Dust Drift) and Stellar Birth below tier 6 for a Soft Bloom. All `fireEvent` and mechanic spawns
  pass through these.
- **Run depth** = galaxy number in the current run. Per depth d:
  - growth needed ×`CLIMB_GROWTH^(d-1)` (`DEPTH.CLIMB_GROWTH`; breathers ×0.85 of that with Quiet Cradle).
  - food density `1 - 0.035(d-1)`, floor 0.62.
  - calm rival holes from depth 3: 1 + floor((d-3)/2), max 3, size 1.5 + 0.12(d-3) × yours.
    Rivals eat food and ease you aside. They never take mass. Once outgrown they turn gold and
    can be swallowed.
- **Collapse** (from 3 cleared). Offered, never forced: when growth clearly slows (over 3 min in
  a galaxy and on pace for 9+, the sim's wall; breathers 2 / 4.5 min) a soft "Growth is slowing · Collapse?" pill
  appears under the HUD (`checkCollapseNudge`). Always available from the pause menu. The confirm
  card shows the Dark Matter breakdown, then the singularity, then the constellation, then the
  rebirth: the same newborn intro as the first launch ("Collapse N." / "Reborn." / "Grow.", then
  the birth) at Galaxy 1 as dust. Dark Matter = `3·cleared^1.5 + 2·peakTier` + finds bonus (f6)
  + 5/golden galaxy, × Fortune.
- **Constellation:** 27 nodes in three branches (Reach, Appetite, Fortune), 7 tiers each. Tiers
  3 and 5 are forks (a real choice). Tier costs 8 / 16 / 28 / 45 / 70 / 100 / 150. The old shop
  and galaxy perks are folded in: Solar Wind (speed, was Thrusters + Current Rider), Momentum
  (combo cap and window, was Momentum + Patient Bloom), Second Helping (power-up length and
  frequency, was Power Surge + Aurora Heart), Quiet Cradle (f3b, breathers need 15% less growth,
  was Cradle Blessing), Star Reader (f5b, goal stars give double DM). Reach/pull nodes cover the
  old Event Horizon and Gravity Well. Seed Mass, Salvager and Pulsar Core are gone.
- **Galaxy goals are optional discoveries:** each biome has its own goal (graze reefs, ride rivers,
  eat orbiting worlds, hull crumbs, aurora bites, full blooms, bites in beams), rated 1–3 stars,
  shown on the HUD and in the logbook. Each new best star gives +2 DM (`GOAL_DM`, ×2 Star Reader).
  No perks hang on them.
- **Milestones** by collapse count (only the ones that change what you see):

  | Collapses | Unlock |
  |---|---|
  | 1 | golden galaxies (8%, +5 DM each) + Ember skin |
  | 3 | supernova runs (12% of runs, bites ×1.5) + Aurora skin |
  | 6 | Pearl skin |

- **v9 save migration (SAVE_VERSION 8):** unspent stardust plus the cost of every bought upgrade
  level becomes Dark Matter at 25 stardust each (a maxed shop ≈ 125 DM); each galaxy perk owned
  gives 8 DM and is removed (f3b/f5b keep their ids with the new effects). v1 saves' legacy
  stardust bonus is included. A one-time title hint says what came back.
- **Tuning numbers** (`tools/collapse-sim.mjs`, run `node tools/collapse-sim.mjs`): see the v9
  table below.

  - Bot time ≈ base × climbK^0.72 (base back-fitted from v9 bot runs at depths 1–7: Reef 186s,
    Comet 263, Nursery 93, Armada 262, Void 147, Meadow 84, Forge 204). Humans are about 1.2× the bot.
  - The wall: the next galaxy would take more than 9 minutes (the same line as the in-game nudge).
  - Comet Current and Ruined Armada stay the grind walls (Brian likes them); v9 made Nursery, Void
    Rift and Meadow a little quicker (`MEATY.byBiome` / `capBiome`).

  | Cycle | Depth | Min | DM | Perks | Power |
  |---|---|---|---|---|---|
  | 1 | 6 | 29 | 66 | 0 | 1.00 |
  | 2 | 8 | 37 | 112 | 5 | 1.29 |
  | 3 | 8 | 31 | 112 | 9 | 1.57 |
  | 4 | 10 | 37 | 149 | 13 | 1.88 |
  | 5 | 10 | 35 | 192 | 15 | 2.00 |
  | 6 | 10 | 30 | 192 | 18 | 2.27 |
  | 7 | 13 | 46 | 271 | 21 | 2.43 |
  | 8 | 15 | 49 | 328 | 23 | 3.28 |
  | 9 | 17 | 44 | 544 | 26 | 4.81 |

  First collapse: ~29 min of cleared galaxies, and the prompt appears ~3 min into Neutron Forge
  (depth 7). The tree fills in about 10 collapses (~6.5 hours).

### Zen design (`js/zen.js`)
- **Arc:**
  - settle: 0–15%, food builds up.
  - flow: 15–75%.
  - wind-down: 75–100%. Food thins, the music layers drop and one held note resolves.
  - A thin arc at the top of the screen is the only clock.
- **Breath pull:** about 6 breaths a minute (`BREATH_MS`). Gravity is ×(1 − 0.6·sin): things drift
  out on the inhale and come in on the exhale. No breathing-guide ring in Zen (v9.5.1); the wisp breathes beside you once it's unlocked.
- **Exit:**
  1. Three guided breaths (4 s in, 6 s out). They can be skipped.
  2. The question, which can be skipped.
  3. "Go do it." / "Go gently."
  4. A single "Back to the title" button.

  The journey is snapshotted before a session and restored after it, untouched.

## 7d. Audio rules (v7.1). Read `docs/AUDIO_RESEARCH.md` before touching sound

Brian got headaches from the v7.0 drone. Follow these rules for any new sound:
- Sine waves only, with no detune, no LFO and no chorus. Overlapping tones must be exact just-intonation
  consonances, at least a fourth apart.
- Music is sparse and slow: one note every 5.5 s or more, with fade-ins of seconds. Leave silence.
- Keep the whole mix under a 1.8 kHz lowpass (ear-sensitive band) and above 150 Hz (phone speakers).
- The bed is brown noise (surf), not a synth drone.
- Effects: fade-in of at least 20 ms, in the key. Don't add new loud cues.
- **One exception below 150 Hz (v9.5): the impact swell** (`playSwell`). Root/4 (48–65 Hz) + exact ×2, ×3 sines, 60 ms linear
  fade-in, slow fade, its own path (lowpass 190 Hz, highpass 32 Hz) into the shared compressor. On a phone speaker you hear
  the ×3 partial (145–195 Hz); on headphones you feel the body. Never two within 1.2 s. Measured: no energy above 300 Hz,
  peak −23.7 dBFS at default volume, no clicks.
- Music and Effects have separate volumes. Defaults stay low.
- Check every audio change with `tools/audio-analyze.py`: peak, RMS, centroid, 2–5 kHz energy, and
  envelope roughness.

## 7e. Code style & architecture (v7.2, classes since v9.1)

The code should read the way a veteran game programmer would write it: lean and direct.
- **No framework, no build step, no TypeScript.** Vanilla ES modules on canvas.
- **Small purposeful classes + composition** (v9.1). Prefer a clear public surface per system
  so you can upgrade, replace or enhance one piece at a time — or the whole thing. Not enterprise
  piles of interfaces. Hot data stays plain objects.
- **Hot loops** (`frame`, `updateEntities`, `updateGravityWell`, `tryConsume`, `draw*`) must not
  allocate. That means no array literals, closures, template strings or `splice` per frame.
  - Cache strings on the object (`e._mc`, `lm._mm`).
  - Compact arrays in place.
  - Use the local 2-argument `hypot`.
- **Entities have one shape.** Every field written in hot code is declared in `createEntity`
  with a default that means "unset". Don't add new per-entity fields elsewhere; add them there.
  Entities stay plain objects (class instances would fight the hot-loop rule).
- Use `$()` for `getElementById`.
- Check changes with `/workspace/bhpt/perfbench.py` (frame time, allocation rate and garbage
  collections, plus optional CPU and allocation profiles) and `smoke_all.py` (every screen).
  - Save migration is checked by `migcmp.mjs`, which must produce identical output to the
    previous version.

### Object map (v9.6.1) — upgrade / replace one system at a time

`js/game.js` is boot only: it builds one `state` (core/GameState.js) and a `game` object that
holds every system, in a fixed order, then restores the save and starts the loop. Each system
gets `game` and reaches the others through it (`game.hud.hint(...)`, `game.galaxy.init(...)`).
No module-level game globals; the only `window.*` in game.js is the `?debug` hook `window.__bh`.
Browser-window code lives in two places only: `Display` (resize, devicePixelRatio) and
`Lifecycle` (keys, tab hidden/closed, the `bh-update` flag from index.html, audio unlock).

```
js/game.js              boot: state + systems + wiring, save restore, first screen, __bh
js/core/
  GameState.js          createState(): the one plain state object (save.js persists part of it)
  Display.js            canvas, size, DPR + sharpness cap (follows window resize)
  GameLoop.js           rAF frame: timing/dt, then every update in a fixed order; resync()
  Scene.js              draw order for one frame (sky → depth → world → hole → overlays → veils)
  ScreenFlow.js         title, intro + birth, drift-in, idle title world, fresh start, first screen, dev start
  ZenSession.js         Zen: start / update / beginExit / restore (journey snapshot)
  CollapseFlow.js       collapse confirm, singularity moment, reborn run
  PlayControls.js       pause menu, controls bar actions (HudControls), stats view, P / Esc
  Feeding.js            bites (pacing constants MEATY etc.), bumps, power-up pickups, swallowed rivals
  Player.js             hole radius from mass, steering + drift, radar trail
  RunTracker.js         galaxy goals + stars, Ascension run time/depth, Hungry Wisp, rivals, finds
  Galaxy.js             init(galaxy, resume, flow): sets up a galaxy; progress()
  Hud.js                DOM HUD + hint toast (one at a time, each at least 2.5s), event warnings
  ScreenOverlay.js      tier banner, thumbstick, floaters, combo counter, mouse cursor
  PerfMonitor.js        frame-time ring, auto quality drop, __bh.perf() report
  Settings.js           apply settings, setSetting, quality (art + DPR cap), hole skin filter
  Menus.js              constellation, star map, logbook, save backup code; state.version
  Lifecycle.js          save restore at boot, autosave, hidden/pagehide, calm update reload, audio unlock
  breath.js             breathPhase(now) (4 s in, 6 s out)
  Camera.js             framing, zoom, tier reveal pull-back; follow target includes look-ahead
  CameraLookAhead.js    v9.17.0 lead added to that follow target (off when motion is reduced)
  Growth.js             tier-ups, depth-layer merge spectacle, banner
  GalaxyFlow.js         in-play galaxy transition + collapse nudge
  Fx.js                 particles, ripples, floaters
  Flagship.js           v9.12 Armada landmark: blit a painted hull + ember (fade, haze, tumble)
  ReefBed.js            v9.12 Debris Reef beds from assets/reef
  MeadowField.js        v9.13 Star Meadow fields from assets/meadow
  BloomHalo.js          v9.13 painted rings on growing star buds
  AuroraRift.js         v9.14 Void Rift ribbon from assets/aurora
  PulsarBeam.js         v9.11 Forge jets from assets/pulsar
  NeutronStar.js        v9.11 neutron cores from assets/neutron
  FlagshipLight.js      rim colour the flagship still asks for; does not tint a ship
  Theme.js              loads the art indexes under assets/
  ArtManifest.js        one type's painted layers
  BodyCatalog.js        planet or moon index
  ShipCatalog.js        ship classes, extents, looks, and identity helpers
  Body.js               blit manifest layers for one planet or moon
  Inflow.js             v9.5 motes and impact burst (v9.7: the circling grain cloud, nIn, is off)
  Backdrop.js           v9.7 painted galaxy sky (one JPG per biome, no parallax)
  DebrisField.js        v9.7 pieces of the eaten sprite, only while a bite is in flight
  CometTail.js          painted plume follows the comet's own world path
  Comet.js              coma + nucleus from assets/comets
  CometSparkle.js       pooled ice-dust motes along that curved wake
  SpaceRock.js          pebbles and pebble clusters from assets/rocks
  SpaceDust.js          dust filaments from assets/dust
  CurrentStream.js      Galaxy 2 river wisps and flow motes
  EdgeCue.js            painted off-screen direction
  RadarInstrument.js    painted radar dial
  PictureCatalog.js     one folder of named paintings
  HudControls.js        v9.5.2 controls bar (pause, sound, volume, stats, restart) + calm restart confirm
  DevMode.js            hidden play-test sandbox (v9.3): panel, save suspension + snapshot restore
js/art.js               thin index: same exports as before (spriteFor, drawBlackHoleArt, heatFor, tailFor...)
js/art/
  quality.js            art quality + cache registry (artCache(); a quality change clears all)
  kit.js                shared paint helpers (colour, rng, shading, craters, rings, atmosphere)
  sprites.js            sprite cache + painter table (lookOf, spriteFor, beginArtFrame, artStats)
  dust.js  rocks.js  comets.js  stars.js  deepsky.js   painters by kind of object
                        planets and moons are js/core/Body.js (manifest layers)
  hole.js               the black hole, its disk and reveal fx; rival.js  rival holes
js/data/                plain data, no logic
  worlds.js             MECHANICS, SET_PREFIX, LAYOUTS (per-galaxy mechanics + landmarks)
  objects.js            objectTypes          biomes.js   biomeCatalog, BREATHERS, REGULARS
js/core/ShipCatalog.js  ship identity from assets/ships/manifest.json, including tier bands.
                        Drawing is js/core/Ship.js + SpriteSheet.js.
                        FlagshipLight names the flagship rim colour and does not tint a hull.
                        Entity fields: ship, wreck, steer, look, artType
js/entities.js          plain entity factory (createEntity declares every field), biome picking
js/living-world.js      gravity, spawn, EventSystem (fireEvent / eventFor)
js/worlds.js            per-galaxy mechanics & landmarks (logic; data in js/data/worlds.js)
js/depth.js             DepthLayers (hazy back tiers + merge snapshot)
js/ascension.js         Ascension / Dark Matter / perks / milestones
js/constellation.js     Constellation screen
js/audio.js             Audio (drone, layers, soft SFX)
js/render.js            Renderer (entities, hole wrapper, particles, radar)
js/input.js             Input (thumbstick / follow / mouse / keys)
js/save.js              Save + migration
js/zen.js               Zen sessions (picker, arc, exit)
js/wisp.js              Wisp companion class: unlock / isActive / update / draw / react / setSkin / setAnim
```

**Rule:** change one system's public methods or swap its file; leave the others alone. Keep the
update order (GameLoop) and draw order (Scene) in one place each. New per-frame work goes in the
system that owns it, called from GameLoop; don't grow game.js again.

Measured for v7.2 at Galaxy 5 (Void Rift, depth 5), 412×915 at DPR 2, headless Chromium, 3 runs of 20 s each:

| | v7.1 | v7.2 |
|---|---|---|
| JS frame time, average | 0.95–1.23 ms | 1.12–1.17 ms (same within noise) |
| JS frame time, p95 | 1.3–1.7 ms | 1.4–1.5 ms |
| Allocation rate | 3.5–3.7 MB/s | 1.95–2.1 MB/s |
| Garbage collections per 20 s | 62–73 | 29–32 |
| Load to title | 0.38–0.50 s | 0.37–0.45 s |

### Dev mode (v9.3, `js/core/DevMode.js`) — play-test any level at will

**Unlock (phone):** open the game URL with `?dev` once (e.g. `https://awsumbtech.github.io/blackhole_game/?dev`), **or** in the app: Settings → tap the grey version line at the very bottom 7 times quickly. A small **DEV** pill appears bottom-left (flag in localStorage `bh_dev`, separate from the save).

**Use:** tap DEV → choose Galaxy (−/+), Biome (Auto or any of the 7), Scale (tier), Run depth, Zen, Companion → **Start sandbox run**. The pill turns amber "DEV · sandbox". Tap it again for live tools: fire any event, Tier up (reveal + merge), Wisp on/off, Freeze time, FPS overlay, Collapse prompt, Restart with new picks, **Exit sandbox** (reloads to the title with the real journey). **Turn dev mode off** hides everything.

**Save safety:** on entry the raw save string is snapshotted to sessionStorage and `setSaveSuspended(true)` makes `save()`/`writeBackup()` no-ops. Exit restores the snapshot and reloads. If the page reloads mid-sandbox (crash, update), `DevMode.recover()` runs before `load()` and restores the snapshot. Tested: a full collapse inside the sandbox leaves the real save byte-identical.

**Hooks:** game.js passes `start / fireEvent / tierUp / setWisp / collapse / perf / reloadToTitle`; `state.devBiome` overrides the biome for one `Galaxy.init`; `dev.frozen` zeroes `dt`. `__bh.dev` exposes it for headless sweeps (`Object.assign(__bh.dev.cfg, {...}); __bh.dev.enter()`).

**Calm check:** after visual changes, sweep the 7 biomes at a few tiers at 412×915 and look for large moving bands, snakes, or hard pulsing (v9.3 sweep: `/workspace/bh_v93_sweep.png`).

## 8. Version history (short; full detail in CHANGELOG.md)

- **v9.17.0 Gentle camera look-ahead (Dec 5 2026):** While the hole moves, `CameraLookAhead` eases the view toward a point about 0.3s ahead, capped so the lean stays a small fraction of the screen at every zoom. Reduce Motion and prefers-reduced-motion turn it off. A tier reveal eases it out. Zoom is unchanged. Touch and mouse aim from the hole. `tools/v9170-look-ahead.cjs` blocks CI. Cache `blackhole-v9.17.0`.
- **v9.16.3 Screen-space trails (Nov 29 2026):** Trails used to aim from world motion or stored velocity, so with the camera moving or in a Comet Current river they pointed the wrong way, and each was a fixed straight streak. `ScreenPath` (`js/core/ScreenPath.js`) now records each object's camera-relative position history, and `MeteorStreak`, `CometTail`, the Golden Comet, particles and the wisp trail draw along it. A meteor has a bright painted head and a luminous painted train (`comet-meteor-head.png`, `comet-meteor-train.png`, tuned in the `meteor` block of `assets/comets/index.json`) that fades in about 2.5 s; a comet has a straight ion tail pointing away from the black hole plus a dust tail curving back along its path, both longer nearer the hole. The art is the existing art. `tools/screen-space-trails.cjs` blocks CI; before/after clips are in `docs/proof/screen-space-trails/`. Cache `blackhole-v9.16.3`.
- **v9.16.2 World landmark hint crash (Nov 28 2026):** When nearby edible food ran thin, the gentle edge pointer toward an off-screen landmark crashed the frame: `drawWorldsOverlay` read a block-scoped `const px`/`py` before it was declared. The overlay (arrival name and edge hint) now lives in `WorldOverlay` (`js/core/WorldOverlay.js`), which takes the world-to-screen helpers as arguments. Looks, landmark placement and draw order are unchanged. `tools/fix-hint-arrow-tdz.cjs` blocks CI. Cache `blackhole-v9.16.2`.
- **v9.16.1 Loop friction (Nov 25 2026):** Measured on a fresh save at 390×844 before the cut: touches were ignored for the whole birth (2.83–3.53 s) even while food was already being eaten; the steer hint arrived 2.4–2.6 s after play started, after the player had already touched; an outdated "Zen mode is on… Tap Zen below to switch it off" hint showed about 7 s into a fresh save's second launch (that toggle has been gone since v7), including over the title and the Zen picker; the toast replaced a hint instantly (a combo hint was visible 0.25 s, and 3 hints showed in the first 6 s); the intro Skip button was 59×38 px. After: steering is on from the start of birth (Start Over and a post-collapse rebirth use the same `endIntro` release). `BIRTH_FRAMES` stays 170, so the birth looks the same. The steer hint shows when birth starts, sits above the fading intro so it can be read immediately, and hides once the player has steered (joystick or follow). The galaxy line waits behind it for at least 2.5 s. The Zen-toggle hint is deleted. Hint queue rule: one toast at a time, each stays at least 2.5 s before the next replaces it, duplicates are dropped, the queue holds 3, and a direct tap (restart, almost there) shows immediately instead of waiting. Skip's padding is 12 px and its height is at least 44 px. A rebirth after collapse skips the title wordmark; the very first launch of a fresh save still shows it, and the three rebirth lines are unchanged. That skip removes the wordmark hold (`INTRO_MARK_MS` 3400) and the 300 ms gap after it. Measured at 390×844: the first launch reaches birth at 13.2 s and still shows the wordmark; a rebirth reaches birth at 9.5 s with no wordmark, 3.7 s saved. `tools/v9161-loop-friction.cjs` is the blocking check. The steer pill never takes the press: it stays pointer-events none, so a touch on the hint still steers. Cache `blackhole-v9.16.1`.
- **v9.16.0 Quiet growth step (Nov 25 2026):** Between tier-ups the hole barely changes size on screen, and the first reveal was the first moment that felt like growing. `GrowthStep` (`js/core/GrowthStep.js`) watches the radius. At one third and two thirds of the span from the tier line to the next, it plays one soft chime and asks `Camera` for a 1.2s ease-back that returns. No caption, no hint, no new food. Spawns, pacing, and the tier ladder stay as they are. A third is spent once per tier, so a bounce does not replay it, and the same thirds apply in every galaxy. Intro, birth, collapse, Zen, and a running tier-up reveal stay quiet; a third that would land on the reveal is skipped. Reduce Motion is the chime alone. The chime is one low sine on the effects bus, under the eat notes. `tools/v9160-growth-step.cjs` blocks CI. Cache `blackhole-v9.16.0`.
- **v1–v2:** core eat-and-grow, stardust upgrade shop (removed in v9) (6 upgrades × 5 levels), galaxy summary, stats/records, bigger fish/threats, power-ups (Magnet, Slow-Mo, Double Mass), mid-galaxy saves, PWA fixes.
- **Joystick:** the floating thumbstick became the default.
- **v3.0 Calm & Themed:** Zen default, telegraphed events, Void Gift, biome rhythm with breathers, breathing pulse, codex.
- **v4.0 Feels Finished:** title screen, first-launch intro, drift-in, pause menu, painterly art, new black hole, quality setting.
- **v4.1 Worlds:** the 7 galaxy mechanics, landmarks, pacing.
- **v5.0 Vast:** the tier ladder, no edges, camera reveals, parallax sky, local radar, music layers.
- **v5.1 Polish:** mechanics follow you, regrowth, readable vast food, radar rim markers, pacing.
- **v5.2 Star Map & Wisp:** star map, wisp, save backup, cleanup, README and CHANGELOG. Merged to `main` from `v2-fun-update` (that branch is kept).
- **v9.3 Calm currents + dev mode:** Comet Current sky bands (60 bright beziers) replaced by soft cloud + 3 faint lanes; rivers one faint ribbon with sparse, very slow streaks (static under Reduce Motion). Forge beams spin 0.0019 (was 0.0028) and are softer; forge sky shells fainter. Hidden `DevMode` sandbox (§7e) with save suspension.
- **v9.4 Ships:** one ship system (`js/ships.js`, §3) with five seeded classes by tier (drone, shuttle, freighter, cruiser, capital), 8 looks each. Wrecks (Armada, flotillas) tumble slowly; living ships steer nose-first in small formations with breathing engine glow. The blinking light was removed. Eaten ships split into 4 plates that spiral in. The Flagship is a broken capital ship with a debris field. Armada crumbs are hull plates.
- **v9.5 Inflow:** event-driven light around the hole (`js/core/Inflow.js`, §3): spiralling accretion inflow with speed-stretched streaks, rising motes, and a radial streak burst + warm bloom on tier-up / big swallow, synced to a new low soft swell (§7d exception). Pooled, allocation-free, quality-scaled, still under Reduce Motion.
- **v9.5.2 Touch pass:** 44 px bar controls and a 44 px volume touch area, Restart moved to the far right with a calm confirm, larger GALAXY/SCALE labels, settings toggles 44 px (and the Breathing guide "Off" no longer clipped). New `HudControls` class (§4b).
- **v9.6 Flagship:** the Ruined Armada Flagship is redrawn as a detailed hi-res capital wreck (`js/core/Flagship.js`, §3), painted once into a cached sprite over ~30 frames, then a single blit. Frame cost unchanged (~0.9 ms high quality).
- **v9.15.0 Fluid curved comet trails (Nov 24 2026):** The painted tail follows the path the comet actually flew. `CometTail` keeps that path in a fixed ring, in world space, and stamps the tail painting in slices along it. A turn in the Comet Current, an orbit in the Nursery, or a bend near the hole leaves a curve instead of a swinging plank. Length follows the real step: a short wisp at rest, a long stream in a fast current, and a fade as the comet is eaten. A respawn or a wrap drops the path instead of drawing a line across the view. Sparkles spawn on that same wake and fade with the bite. Comet finds use the same curve. Reduce Motion holds the billow still and spawns no sparkles. `tools/v972-tails.cjs` checks world motion and blocks CI again. The hole, the HUD chrome, and the other galaxies' paintings are unchanged. Cache `blackhole-v9.15.0`.
- **v9.14.0 Galaxy 5 painted aurora (Nov 24 2026):** Void Rift's feeding ribbon is painted wisps from `assets/aurora`, about 15% presence, wide enough that the silk matches the corridor (`b0 * 0.045`). `AuroraRift` chains them along the path. The code strokes are gone. The sky file `backdrop_void.jpg` is unchanged. A missing picture uses a decoded sibling, or draws nothing. Food still gathers on the ribbon. The radar ribbon for the rift is fainter (`0.18`). Galaxies 1–4, 6, and 7 stay as they are. The hole and the HUD chrome are unchanged. Cache `blackhole-v9.14.0`.
- **v9.13.0 Galaxy 6 painted overhaul (Nov 24 2026):** Star Meadow's sky, fields, and bud rings are paintings, about a fifth of the old glow. `MeadowField` and `BloomHalo` blit `assets/meadow`. The meadow radar pip is its own role. Bloom timing and eating are unchanged. A missing picture draws nothing. Galaxies 1–5 and the v9.11.0 Forge stay as they are. The hole and the HUD chrome are unchanged. Cache `blackhole-v9.13.0`.
- **v9.12.0 Galaxy 1 and Galaxy 4 painted overhaul (Nov 24 2026):** Debris Reef beds and the Ruined Armada flagship are paintings, on top of v9.11.0. `ReefBed` blits `assets/reef`. `Flagship` blits `assets/flagship` and no longer paints a canvas. Reef and flagship radar marks are their own pips. The reef and armada skies are the new JPEGs. Placement, regrowth, rock spawning, bump physics, meteor reseeding, flagship tumble, near-haze, brittle hulls, and the Ship flotilla are unchanged. Galaxies 2, 3, 5, 6, and the v9.11.0 Forge stay as they are. The hole and the HUD chrome are unchanged. Cache `blackhole-v9.12.0`.
- **v9.11.0 Galaxy 7 painted overhaul (Nov 24 2026):** Neutron Forge's sky, pulsar jets, neutron cores, and pulsar radar pip are paintings. `PulsarBeam` and `NeutronStar` read `assets/pulsar` and `assets/neutron`. A missing picture draws nothing, and one failed image does not hide its siblings. The Forge minimap no longer strokes beam lines; the pulsar landmark is a painted pip. Edible and big radar pips are looked up by their own roles. Star, system, nebula, cluster, galaxy, the wisp, the hole, and the other galaxies stay as they are. Spin, the +50% beam bonus, flare timing, and placement are unchanged. Cache was `blackhole-v9.11.0`.
- **v9.10.0 Galaxy 2 painted overhaul (Nov 23 2026):** Comets, pebble clusters, loose rocks, dust, the Comet Current, edge cues, and the radar are paintings. `Theme` also loads `assets/comets`, `rocks`, `dust`, `current`, and `hud/radar`, with the same timeout, backoff, and online retry as the ship and body indexes. A bite of those types leaves the painted piece. The gold disc, the too-big ring, and the arrival disc stay gone. The black hole, the HUD bars, and the save are unchanged. Cache `blackhole-v9.10.0`.
- **v9.9.0 Art manifests (Nov 16 2026):** Ships, planets, and moons are named by manifests under `assets/`. `Theme` loads the indexes and never rejects into boot: a missing or hanging index is timed out and retried with backoff, and again when the network comes back. A craft spawned while the ship index was missing picks its class once the catalog is ready. The three index files are in the service worker precache. A new ship or planet is an image plus a manifest entry. The hard-coded ship class list and the planet painters are gone. Ship tier bands live in the ship index, so capital stays at tier 8+ if another class is added. The courier and test-crystal are test entries: they draw when asked for, they are not on the random ladder, and they are not preloaded in play. `Body` blits painted layers (back ring, body, front ring) for a planet or a moon. Ready depends only on those layers; missing debris draws nothing and the body can still be eaten. A bite can use that type's painted debris frames. Based on v9.8.1: the gold disc, the too-big ring, and the arrival disc stay gone for every object, including planets and moons. A ship still draws its painted `liveEdge` / `wreckEdge`. `FlagshipLight` still names the flagship's rim colour until that landmark is a sheet. Cache `blackhole-v9.9.0`.
- **v9.8.1 No gold disc, no too-big ring (Nov 16 2026):** the filled gold disc is gone for every object type, and the stroked too-big ring is gone for every object type, including ships. The warm arrival disc on food merging in from a back layer is gone as well. The hazy-to-sharp merge stays, and so does the full-screen "world opens" pulse. Nothing replaces the removed discs or the ring. A ship's painted `liveEdge` / `wreckEdge` stays. The too-big cue is removed pending an art-object replacement. Big Appetite still adds 60% to a big catch and still brings a ship's gold edge in sooner (0.72 instead of 0.82). Cache `blackhole-v9.8.1`.
- **v9.8.0 Ships are painted sheets (Nov 15 2026):** `Ship` draws one craft from `assets/ships/<class>.webp`. `SpriteSheet` loads the picture and its JSON and draws a named frame, centred. The nose in the art faces right. Facing left is a vertical flip (`ctx.scale(1, -1)`). A wreck still tumbles, an eaten ship still breaks into four plates, and the engine glow still breathes. The big-catch gold edge is the `liveEdge` or `wreckEdge` frame, with the same breath-then-steady timing. `paintShip` and `drawShip` are deleted. Until a sheet has decoded, that ship is not drawn. A failed load tries again after a few seconds. The five sheets are not precached. Cache `blackhole-v9.8.0`.
- **v9.7.3 Comet tails follow the comet (Nov 13 2026):** v9.7.2 sampled the head relative to the camera, so the player's steering became part of every tail. The tail now samples world position only. It is independent of the player and the camera. An orbit, a river or drift still turns it, because that is the comet's own step. Cache `blackhole-v9.7.3`.
- **v9.7.2 Comet tails (Nov 13 2026):** `CometTail` owns the heading. Over 60s the old `atan2(-vy, -vx)` diverged wherever the on-screen step was not the stored velocity: Nursery orbits (velocity cleared, then a fresh speck of drift, so the tail jumped at random far from the hole), Comet Current (the river is added to position), and a drifting camera. The Golden Comet tail was a clock (`time * 0.0002`) and now uses the same object. Cache `blackhole-v9.7.2`.
- **v9.7.1 Shard bookkeeping (Nov 13 2026):** the four P3 cleanups from the v9.7 review are done. The mask source sheet is committed (`assets/fx/source/shard_masks_sheet.jpg`). Shard reach uses half the true diagonal. The review script reads `display.dpr`. `shadowRadius()` stays, because it is the pre-v9.7 shadow size and the hole draws with it. Cache `blackhole-v9.7.1`. Orbit speed and timing were not touched.
- **v9.7 Calm skies + feeding (Nov 11 2026):** every galaxy uses a painted backdrop (`assets/backdrop_<key>.jpg`, keys in `Backdrop.js`) owned by `Backdrop`. No parallax: the portraits are composed full-frame, and sliding them would crop the dust lane. The old coded sky painter and the four-layer mote backdrop were deleted. Orbit scribbles, stacked cradle rings, meadow specks and aurora curtains are quieted or gone. Round 2: `DENSITY` is 24 regular / 29 breather (was 44 / 52) and cradle worlds are 10 (was 18). Bites pay that back (gain 1.12, default ceiling 3, Nursery and Meadow ceilings 1.67, food ~20% wider). A 48s drift on all 7 is the check. Reef's own ceiling is 2.45 and its gain is 0.66 after it ran ~20% fast. Forge's own ceiling is 2.3 and its gain is 0.54 after it ran ~35% fast. Comet stays near the old pace. Armada progress is 0.82×; only its time to 1.35× matches, and it stays the slow wall. The hole is the pre-v9.7 disk again. The circling grain cloud is off (`nIn` is 0); motes and the impact burst stay. `DebrisField` replaces `AccretionRing` and `Absorption`: four slices of the eaten sprite ride the rim for a fraction of a turn, then nothing. SAVE_VERSION stays 9.
- **v9.6.1 Core split (live Nov 4 2026):** code structure only, zero gameplay/visual/audio/save change (SAVE_VERSION 9). game.js (1.8k lines) split into single-job systems in `js/core/` (GameLoop, Scene, ScreenFlow, ZenSession, CollapseFlow, PlayControls, Feeding, Player, RunTracker, Galaxy, Hud, ScreenOverlay, PerfMonitor, Settings, Menus, Lifecycle, GameState, Display) wired through one `game` object; art.js split by kind of object into `js/art/` behind a thin index; world, object and biome definitions moved to `js/data/`. Checked with a seeded, fake-clock dev sweep (pixel diff vs main), perf bench and save migration compare.
- **v9.5.1 No Zen ring:** the breathing-guide ring (shown in Zen before the wisp was unlocked) and the magnet ring are never drawn in Zen. Brian's rule: no ring around the hole in Zen.
- **v9.2 Growth Witness:** the wisp is an unlock (Companion, Appetite tier 1, 5 DM, after first collapse) and a `Wisp` class with `setSkin`/`setAnim` hooks for later looks. It glows and widens its orbit on tier-up/merge, gives one post-merge hint toward new-scale food, twirls on big catches/finds, breathes beside you in Zen. Random food tours removed. Hungry Wisp needs Companion. SAVE_VERSION 9 grants Companion to anyone who had collapsed or owned Hungry Wisp. Zen without the wisp shows the breath ring.
- **v9.1 Systems + merge spectacle:** small system classes (`js/core/`: Camera, Growth, GalaxyFlow, Fx) with stable public surfaces; entities stay plain objects for hot loops. Code style §7e now prefers composition over god-objects. Kick-up: richer layer-merge on tier-up — soft "world opens" pulse, warm arrival rim on merging food, banner names what drifts closer. The warm arrival rim was removed in v9.8.1. The pulse and the banner stay. Behavior otherwise identical; saves unchanged (v8).
- **v9.0 One loop + painted looks:** born → grow → collapse → reborn stronger. Stardust and its shop removed (save v8 refunds them as Dark Matter, 25 stardust = 1 DM, +8 DM per galaxy perk); galaxy perks folded into constellation nodes; no summary screen: galaxies flow into each other in play (soft veil, caption, chime, star added silently; star map in pause and title); soft collapse prompt when growth slows, then constellation and a rebirth intro; goal stars are optional logbook entries worth +2 DM per new best star; milestones pruned to golden / supernova / skins. Events and mechanic objects are tier-gated (`fitType`, `eventFor` in tiers.js: content at most one tier up; Dust Drift / Soft Bloom stand in at Space Dust). Rebalanced (Nursery, Void Rift, Meadow quicker; Comet and Armada stay the walls). Art: every type has painted looks (§3).
- **v8.6 A real beginning:** the intro is a dark void that hides the galaxy (wordmark, then "Drift. / Eat what's smaller. / Grow."), then the void lifts over ~2.8s while the newborn hole is born in the play view (`state.birth` scales the drawn hole). `seenHints.intro` is set only when the intro has played, and boot shows the intro whenever it is unset, so an interrupted start-over resumes at the beginning. SW updates: `reg.update()` whenever the app returns to the front; on `controllerchange` the game saves and reloads at a calm moment (title or hidden), coming back to the title.
- **v8.5 True fresh start:** title "Start completely over" (`startCompletelyOver` in core/ScreenFlow.js) wipes progress, Ascension, the star map's galaxy log and all `seenHints` (onboarding, codex seen flags, tier/merge captions), ends any Zen session, then replays the first-launch intro and drift-in into a newborn dust-only galaxy 1. Settings, lifetime stats, fastest times, the logbook and Zen notes stay.
- **v8.4 Still tiny:** big inedible objects in play are at most ~1 tier up (`homeTier` filter on big types and biome signatures; bigger-fish 1.3–2.2× your radius; rough rock only at Grit & Pebbles); Debris Reef reefs are back-layer haze at tier 0 and merge in at tier 1 (caption waits, `minTier`); newborn opening hint.
- **v8.3 Growth you can feel:** North Star (§0); a fresh game is dust only, bigger tiers wait in blurred back depth layers and merge into play on tier-up (`js/depth.js`, §5b); the hole visibly outgrows its food; rivals drift in from the back; reef tendrils (the "snakes") removed.
- **v8.1 Painterly, bolder:** Interstellar hole, painted per-biome skies, detailed sprites, spaghettification, reveal ring, violet rivals, unique discoveries, richer landmarks, new icon + splash.
- **v8.0 Painterly:** graphics uplift (doppler disk, bloom, painterly nebulae with dust lanes, coloured twinkling stars, planet terminators/scattering, vignette + grade, glass UI); wisp drawn on top, stays beside the hole in Zen.
- **v7.2 Lean:** refactor with no gameplay change. Cut the dead Zen/timed toggle and its timer, par and bump-loss code, Reset All, shake and unused code. Hot loops are allocation-light (about 40% less garbage). Fixed the hidden Settings Done button on the title screen.
- **v7.1 Calm Sound:** research-based audio rebuild (surf bed, sparse just-intonation sines, 1.8 kHz lowpass, Music/SFX sliders). No ring in Zen; the wisp breathes 4 in / 6 out.
- **v7.0 Ascension + Zen:** prestige loop (collapse → Dark Matter → constellation), galaxy goals, rivals, milestones, golden/supernova/rare finds; Zen sessions with breath pull and a clean exit. Save v7.
- **v6.0.1 Softer Sound:** all effects softened (lower bites, slow attacks, sine/triangle only, 1.6 kHz lowpass, compressor and limiter). **Brian wants soft audio: keep new sounds this gentle.**
- **v6.0 Next Level:** from a bot playtest. Meatier bites (same clear times), big-catch halo + slow swallow, discoveries + logbook (save v6), livelier wisp, melodic bites, end-of-galaxy ritual. Built on `main`.

## 9. File layout

```
index.html          HUD, title, overlays, star map + logbook screens
assets/             v9.7 paintings: backdrop_<key>.jpg, sky/golden_veil.jpg
manifest.json       PWA manifest        sw.js   network-first service worker (CACHE_NAME, ASSETS: every js file + those paintings)
css/game.css        all styling         icons/  icon.svg, icon-192.png, icon-512.png
js/game.js          boot only (~140 lines); systems in js/core/ (map in §7e)
js/core/            GameLoop, Scene, ScreenFlow, ZenSession, CollapseFlow, PlayControls, Feeding, Player,
                    RunTracker, Galaxy, Hud, ScreenOverlay, PerfMonitor, Settings, Menus, Lifecycle,
                    GameState, Display, breath + Camera, CameraLookAhead, Growth, GrowthStep, GalaxyFlow, Fx, Inflow, Backdrop,
                    DebrisField, GoldenVeil, Flagship, ReefBed, MeadowField, BloomHalo, AuroraRift, PulsarBeam, NeutronStar, DevMode, HudControls,
                    Theme, ArtManifest, BodyCatalog, ShipCatalog, Body, FlagshipLight,
                    PictureCatalog, Comet, CometSparkle, SpaceRock, SpaceDust,
                    CurrentStream, EdgeCue, RadarInstrument
js/art.js + js/art/ painterly sprites by kind (stars, deepsky), hole, rival, kit; comets, dust and rocks are js/core pictures; planets and moons are js/core/Body.js
js/data/            plain data: worlds (mechanics, landmark layouts), objects (types), biomes, camera look-ahead
js/tiers.js         scale ladder         js/worlds.js       per-galaxy mechanics & landmarks
js/entities.js      entity factory, biome picking   js/living-world.js gravity, spawning, gentle events (CFG)
js/core/ShipCatalog.js  ship identity from the ship index; drawing is Ship
js/grade.js         v8 vignette/grade (CSS layer)
js/core/GoldenVeil.js  golden-galaxy veil, full frame, screen at 0.35 (assets/sky/golden_veil.jpg)
js/depth.js         DepthLayers (back tiers + merge snapshot); Growth owns the spectacle
js/render.js        particles, ripples, radar        js/audio.js     WebAudio drone, layers, sounds
js/wisp.js          companion wisp       js/starmap.js     star map
js/discoveries.js   rare finds (v6)      js/logbook.js     logbook screen (v6)
js/ascension.js     v7 prestige logic    js/constellation.js perk screen
js/rivals.js        calm rival holes     js/zen.js          Zen sessions + exit
tools/collapse-sim.mjs  collapse-curve model (node)   tools/audio-analyze.py  offline audio render + metrics
js/powerups.js      power-ups            js/progression.js base mods, run records, formatting
js/save.js          localStorage, migration, backup codes   js/ui.js  HUD, stats, settings, codex
js/input.js         thumbstick, follow-finger, mouse, keyboard
```

**New file? Add it to `ASSETS` in sw.js** or the installed app breaks offline.

Vanilla JS ES modules on canvas, with no build step and no dependencies. Run it locally with `python3 -m http.server 8080`. Add `?debug` to the URL for `window.__bh`, which includes `__bh.perf()`.

## 10. Deploy workflow

1. Work on a branch or on `main`. The box has `gh` logged in as **awsumbtech**. The repo is at `/workspace/repos/blackhole_game`.
2. **Bump `CACHE_NAME` in `sw.js` every version** (and `VERSION` in `js/game.js`). Otherwise the phone keeps serving the old files.
3. Update CHANGELOG.md, and README.md if anything player-facing changed.
4. Push to `main`. Pages rebuilds in about a minute.
5. Verify the live URL serves the new `sw.js` cache name.
6. Take **phone-size screenshots** (about 412×915 portrait, like the S25 Ultra) in the box browser and show them to Brian. Older screenshots are in `/workspace/blackhole_*.png`.
7. Tell Brian to close and reopen the installed app once to pick up the update.

## 11. Lessons

- **Commit and push early and often.** Executor runs got interrupted several times mid-work. Small commits meant nothing was lost. After an interruption, check `git status`/`git log` before redoing anything.
- Confirm scope with Brian before building. Once, "a c and e" was misread, and he wanted the star map, not app polish. Repeat back what you think he picked.
- Test pacing with the bot or `__bh` before handing over. Balance complaints have come up often.
- Keep messages to Brian short, warm and phone-scannable. He has ADD-style focus, so give one clear next step.

## 12. Backlog (awaiting Brian's pick; don't start without asking)

- **F1. Resolved in v9.15.0.** `tools/v972-tails.cjs` checks the comet's own world step (`e.x - p.x`, `e.y - p.y`) against the painted `comet-tail` slice at the head. Comet finds move in the world; a camera pan does not swing a stationary find. It is a blocking step in `.github/workflows/tests.yml`, next to `tools/v915-comet-trails.cjs`.

- **Open P3:** a meteor's entry streak (`render.js`, the hot-meteor tail) still aims from stored velocity, so it can disagree with the on-screen step the way comet tails used to. Comet tails are fixed; this one was left.
- **Ships, known and left:** A crumb is one plate frame from the hull it came off (`scrapFrom`: that class, that look, plate index). A bite of a ship is those four plate frames in the debris field, not a mask cut. `SOURCE.md` lists accepted art issues (cruiser looks that still read alike, a short capital wreck, and the rest). They are not papered over in code. The gold edge is faint at catch size until the art team repaints it thicker. The gold disc and the too-big ring were removed in v9.8.1, not converted to art (OO-MIGRATION B20 and B21, steps 9 and 10). A replacement too-big cue waits on an art object.
- **Open P3:** in Zen a planet's faint ring can touch the hole's edge.
- **Open P3:** portrait lock (not approved).
- **App polish** (parked by Brian): proper icon, splash screen, keep screen awake, landscape support.
- Achievements
- Photo mode
- Music (fuller soundtrack)
- Pinch zoom on the star map
- Optional gentle vibration (haptics, off by default, subtle)
- From the v6 playtest (not built yet): quieter combo counter (hide numbers above ×25; combo stardust is overweighted), make upgrades feel visible, fewer repeat events per galaxy (no back-to-back repeats), give Magnet a purpose, slightly bigger/brighter late-tier food on phone
- Discoveries follow-ups: radar marker for a near find, more finds per biome, a logbook "complete a biome" moment
