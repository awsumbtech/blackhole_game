// ─── Feeding ───
// Eating, bumping and pickups: how much a bite is worth (the pacing constants),
// the calm bump off things too big, power-up pickups and swallowed rivals.

import * as audio from "../audio.js";
import * as ui from "../ui.js";
import { rand } from "../entities.js";
import { onWorldBump, worldMassMul } from "../worlds.js";
import { Ship } from "./Ship.js";
import { Body } from "./Body.js";
import { wispReact } from "../wisp.js";
import { POWERUPS, activatePowerup } from "../powerups.js";

export class Feeding {
  static hypot(x, y) { return Math.sqrt(x * x + y * y); }   // 2-arg Math.hypot without the varargs cost
  static clamp(v, min, max) { return Math.min(max, Math.max(min, v)); }

  // Largest single bite as a share of your mass. Growth is exponential, so this
  // (more than the galaxy target) sets the pace: ~6% => roughly 2.5-4 min per galaxy for a person.
  static MAX_BITE = 0.042;     // v4.1: worlds add food (reefs, rivers, aurora), so bites are a little smaller
  static MAX_BIG_BITE = 0.056;  // outgrown "bigger fish" are a slightly bigger treat
  static BREATHER_BITE = 0.055; // breathers: food is big and everywhere, so a smaller cap keeps it ~1-1.5 min
  static MIN_BITE_CAP = 6;
  static REGULAR_GAIN = 0.26;   // v4.1: share of a bite's mass you keep in regular galaxies (breathers 0.5)
  // v5: each galaxy now climbs only ~1 tier (instead of ~14x in size), so every
  // bite counts for less: "very small increments". These scale all of the above.
  static PACE = 0.16;
  static BREATHER_PACE = 0.095;
  // v6 "meatier bites": food is bigger and sparser, so each bite carries more but
  // the total time per galaxy is unchanged (tuned with the playtest bot).
  // gain scales what a bite gives, cap lifts the per-bite ceiling so big morsels count.
  // Per-galaxy factors keep each galaxy's v5.2 clear time (bot-measured, within ~10%).
  // v9.7: the view holds 24/44 of the old regular count (29/52 in a breather) and
  // food is ~20% wider. A first pass overshot Reef and Comet and undershot
  // Nursery (its ceiling replaces `cap`, so it did not get the raise). These
  // factors are what a 32s greedy drift matched to the old mass rate.
  static MEATY = { gain: 1.12, breatherGain: 1.12, cap: 3, byBiome: {
    "Debris Reef": 0.66, "Comet Current": 0.63, "Planet Nursery": 0.56, "Ruined Armada": 0.53,
    "Void Rift": 0.85, "Star Meadow": 0.56, "Neutron Forge": 0.54 },
    // bite ceiling per galaxy (breathers and Armada are ceiling-bound, so this sets their pace)
    // v9: Nursery, Void Rift and Meadow a little quicker; Comet and Armada stay the walls
    // v9.7: Nursery and Meadow ceilings up so fewer worlds still clear on time. Armada's stays low.
    capBiome: { "Debris Reef": 2.45, "Planet Nursery": 1.67, "Star Meadow": 1.67, "Ruined Armada": 1.2, "Neutron Forge": 2.3 } };
  // Calm bump: a soft, eased nudge away from something too big. No shake, the
  // combo just pauses, and it never costs mass.
  static BUMP_PUSH = 2.4;          // was a hard 7x speed kick
  static COMBO_PAUSE = 120;        // combo holds for 2s instead of resetting

  constructor(game) {
    this.game = game;
    this.state = game.state;
  }

  meatyK() {
    const state = this.state;
    return (Feeding.MEATY.byBiome[state.biome.name] ?? 0.62) * (state.biome.breather ? Feeding.MEATY.breatherGain : Feeding.MEATY.gain);
  }

  /** Per frame: combo timer, slurps in progress, bites, bumps, pickups. */
  update(dt) {
    const state = this.state, game = this.game;
    let ateThisFrame = 0;
    let totalTone = 0;
    let totalMassGained = 0;
    const R = state.radius;

    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.comboTimer = 0;
        state.comboCount = 0;
      }
    }
    if (state.invuln > 0) state.invuln = Math.max(0, state.invuln - dt);

    for (const e of state.entities) {
      if (e.consumed) continue;
      if (e.consuming) {
        // Slurp toward the center while spinning down
        const pull = 1 - Math.pow(1 - 0.18, dt);
        e.x += (state.playerX - e.x) * pull;
        e.y += (state.playerY - e.y) * pull;
        e.consumeProgress += (e.swallow ? (state.settings.reduceMotion ? 0.035 : 0.016) : 0.06) * dt;
        if (e.consumeProgress >= 1) e.consumed = true;
        continue;
      }
      if (e.depthT < 1) continue;   // v8.3: still drifting in from a back layer
      // A craft with no decoded frame is not there yet. It cannot be eaten or bumped.
      if (e.type === "craft" && !Ship.for(e).ready()) continue;
      if ((e.type === "planet" || e.type === "moon") && !Body.for(e).ready()) continue;

      const dx = e.x - state.playerX;
      const dy = e.y - state.playerY;
      const dist = Feeding.hypot(dx, dy);

      // Power-up pickup
      if (e.powerup) {
        if (dist < R + e.radius) {
          e.consuming = true;
          e.consumeProgress = 0;
          this.collectPowerup(e);
        }
        continue;
      }

      const edible = R > e.radius * state.eatRatio;
      const touchDist = R + e.radius * (0.4 + state.mods.reachBonus);

      if (edible && dist < touchDist) {
        const comboBonus = 1 + Math.min(state.comboCount, state.mode === "zen" ? 25 : state.ascMods.comboCap) * 0.01;
        const dbl = state.active.double > 0 ? 2 : 1;
        // Small absolute floor keeps the opening seconds snappy
        const biteK = state.biome.breather ? Feeding.BREATHER_BITE : (e.bigFish ? Feeding.MAX_BIG_BITE : Feeding.MAX_BITE);
        const pace = state.biome.breather ? Feeding.BREATHER_PACE : Feeding.PACE;
        const cap = Math.max(Feeding.MIN_BITE_CAP, state.mass * biteK) * pace * (Feeding.MEATY.capBiome[state.biome.name] ?? Feeding.MEATY.cap);
        const gk = (state.biome.breather ? 0.5 : Feeding.REGULAR_GAIN) * this.meatyK() * pace;
        // biome.gainK evens out pacing for galaxies whose mechanic adds a lot of food
        let gain = Math.min(e.mass * e.gainK * gk * (state.biome.gainK || 1) * comboBonus, cap) * dbl * worldMassMul();
        // v7 Ascension: perks (Appetite), supernova runs, and big-catch perks
        if (state.mode !== "zen") {
          gain *= state.ascMods.gain * (state.asc.run.supernova ? 1.5 : 1);
          if (e.bigFish) gain *= state.ascMods.bigCatch;
        }
        game.run.trackGoal(e);
        state.mass += gain;
        game.player.updateRadius();

        state.comboCount += 1;
        state.comboTimer = state.mods.comboWindow;
        state.run.eaten += 1;
        if (state.comboCount > state.run.bestCombo) state.run.bestCombo = state.comboCount;

        ateThisFrame += 1;
        totalTone += e.tone;
        totalMassGained += gain;
        state.gulp = Math.min(1, state.gulp + 0.25 + Math.min(0.5, gain / state.mass));

        game.fx.spawnRipple(e);
        game.debris.spawn(e);
        e.consumed = true;

        if (e.bigFish) {
          // Big catch: the chime and the short impact. The pieces are DebrisField.
          e.swallow = true;
          state.run.bigFish += 1;
          state.stats.bigFishEaten += 1;
          if (!state.run.bestCatch || e.radius > state.run.bestCatch.r) state.run.bestCatch = { r: e.radius, type: e.type };
          game.fx.floater(e.x, e.y, "Big catch", "#ffcf6e", 19);
          state.gulp = 1;
          audio.playBigCatch();
          game.impact(0.6);
          wispReact(state, "catch");
          game.hud.hint("bigcatch", "Big catch. Drift into the ones that fit.", 3600);
        }
      } else if (!edible && state.invuln <= 0 && (e._spawnAlpha ?? 1) > 0.6 && dist < R + e.radius * 0.85) {
        this.bump(e, dx, dy, dist);
      }
    }

    // Sweep finished/expired entities
    const es = state.entities;
    let keep = 0;
    for (let i = 0; i < es.length; i++) if (!es[i].consumed) es[keep++] = es[i];
    es.length = keep;

    if (ateThisFrame > 0) {
      const avgTone = totalTone / ateThisFrame;
      const massRatio = Feeding.clamp(totalMassGained / (state.mass * 0.15), 0, 1);
      audio.playConsume(avgTone, massRatio, state.comboCount);
      if (state.comboCount >= 3 && state.comboCount % 3 === 0) audio.playComboChime(state.comboCount);

      state.totalConsumed += ateThisFrame;
      state.stats.totalConsumed += ateThisFrame;
      state.stats.highestMass = Math.max(state.stats.highestMass, state.mass);
      state.stats.bestCombo = Math.max(state.stats.bestCombo, state.comboCount);

      if (state.comboCount === 8) game.hud.hint("combo", "Chain bites quickly: combos add bonus mass", 3200);
    }

    if (!state.nearGoalPlayed && state.mass >= state.targetMass * 0.9) {
      state.nearGoalPlayed = true;
      audio.playNearGoal();
      game.hud.show("Almost there…", 1800, { urgent: true });
    }

    if (state.mass >= state.targetMass && !state.transitioning) game.galaxyFlow.complete();
  }

  bump(e, dx, dy, dist) {
    const state = this.state, game = this.game;
    onWorldBump(state, e);           // Ruined Armada: brittle hulls crumble
    const d = Math.max(1, dist);
    const nx = -dx / d;
    const ny = -dy / d;
    const ss = state.speedScale;
    // Blend toward the push instead of overwriting velocity, so it glides
    const into = state.playerVX * -nx + state.playerVY * -ny;
    if (into > 0) {
      state.playerVX += nx * into;
      state.playerVY += ny * into;
    }
    state.playerVX += nx * Feeding.BUMP_PUSH * ss;
    state.playerVY += ny * Feeding.BUMP_PUSH * ss;
    e.vx -= nx * 0.15 * e.baseSpeed;
    e.vy -= ny * 0.15 * e.baseSpeed;

    state.invuln = 60;
    if (state.comboCount > 0) state.comboTimer = Math.max(state.comboTimer, Feeding.COMBO_PAUSE);
    state.run.bumps += 1;
    state.stats.bumps += 1;

    const bx = state.playerX - nx * state.radius;
    const by = state.playerY - ny * state.radius;
    const n = state.settings.reduceMotion ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const a = Math.atan2(-ny, -nx) + rand(-1.2, 1.2);
      const sp = rand(0.4, 1.2) * ss;
      state.particles.push({
        x: bx, y: by, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        size: (1 + Math.random() * 1.5) * Math.max(1, state.radius * 0.05),
        color: "#cdd8ff", alpha: 0.5, age: 0, maxAge: 40, gravity: 0
      });
    }
    audio.playBump();
    game.hud.hint("bump", "That one is still too big. Grow a little, then come back for it.", 3800);
  }

  collectPowerup(e) {
    const state = this.state, game = this.game;
    const def = POWERUPS[e.powerup];
    activatePowerup(state, e.powerup);
    state.run.powerups += 1;
    state.stats.powerupsCollected += 1;
    audio.playPowerup(e.powerup);
    game.fx.floater(e.x, e.y, def.label, def.color, 18);
    const pn = state.settings.reduceMotion ? 10 : 20;
    for (let i = 0; i < pn; i++) {
      const a = (i / pn) * Math.PI * 2;
      const sp = rand(0.8, 2) * state.speedScale;
      state.particles.push({
        x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        size: (1.5 + Math.random() * 2) * Math.max(1, state.radius * 0.06),
        color: def.color, alpha: 0.9, age: 0, maxAge: 45, gravity: 0
      });
    }
    ui.updatePowerupBar(state);
    const tips = {
      magnet: "Magnet: nearby food drifts toward you",
      slow: "Slow-Mo: the galaxy slows down, you don't",
      double: "Double Mass: every bite counts twice"
    };
    game.hud.hint("pu_" + e.powerup, tips[e.powerup], 3000);
  }

  onRivalSwallow(rv) {
    const state = this.state, game = this.game;
    const gain = state.mass * 0.035 * state.ascMods.bigCatch * state.ascMods.gain;
    state.mass += gain;
    game.player.updateRadius();
    state.gulp = 1;
    state.run.bigFish += 1;
    if (!state.run.bestCatch || rv.r > state.run.bestCatch.r) state.run.bestCatch = { r: rv.r, type: "rival" };
    game.fx.floater(rv.x, rv.y, "Rival swallowed", "#ffcf6e", 19);
    audio.playBigCatch();
    game.impact(0.6);
    wispReact(state, "catch");
    game.hud.hint("rival_eat", "You outgrew a rival. Another, a little bigger, will drift in later.", 4000);
  }
}

// Compat alias for js/core/index.js (kept untouched); Feeding.MEATY is the owner.
export const MEATY = Feeding.MEATY;
