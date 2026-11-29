// v9.16.16 Feeding class cleanup (review.md F-16, Feeding part).
// Verifies:
//   1. Object-gate check on js/core/Feeding.js: single `export class Feeding`,
//      zero loose module-level functions or constants/variables before the class,
//      zero loose functions or mutable state after the class (only the 1-line
//      compat alias `export const MEATY = Feeding.MEATY;`), zero procedural
//      canvas draw calls, and all 12 constants/helpers declared as Feeding statics.
//   2. Runtime static surface & export compatibility: all 12 static members live
//      on Feeding with exact expected values, and MEATY === Feeding.MEATY across
//      Feeding.js, js/core/index.js, and window.__bh.meaty.
//   3. Eat-behaviour regression suite (behaviour-identical): regular bite,
//      capped bite, big-catch bite with combo chaining, breather-biome bite,
//      calm bump (velocity push, invuln, combo pause, zero mass loss),
//      power-up pickup + 2x bite + slurp sweep, rival swallow, and combo expiry.
//   4. Release metadata agrees for >= 9.16.16.
//
// Usage:
//   node tools/feeding-class-cleanup.cjs [port] [--out <path.json>]
// Exit 0 when every check passes.

const fs = require("fs");
const path = require("path");
const { Browser } = require("./lib/browser.cjs");
const { releaseAgrees } = require("./lib/release.cjs");
const { chromium } = Browser.playwrightCore();

const PORT = process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "8765";
const outIdx = process.argv.indexOf("--out");
const OUT_PATH = outIdx >= 0 ? process.argv[outIdx + 1] : null;
const CHROME = Browser.chromePath(chromium);
const URL = `http://127.0.0.1:${PORT}/?debug`;

const EXPECTED_STATICS = [
  "hypot",
  "clamp",
  "MAX_BITE",
  "MAX_BIG_BITE",
  "BREATHER_BITE",
  "MIN_BITE_CAP",
  "REGULAR_GAIN",
  "PACE",
  "BREATHER_PACE",
  "MEATY",
  "BUMP_PUSH",
  "COMBO_PAUSE"
];

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function findClassBounds(stripped) {
  const m = /export\s+class\s+Feeding\s*\{/.exec(stripped);
  if (!m) return null;
  const start = m.index;
  let i = m.index + m[0].length - 1;
  let depth = 0;
  let quote = null;
  for (; i < stripped.length; i++) {
    const ch = stripped[i];
    if (quote) {
      if (ch === "\\") { i++; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "\"" || ch === "'" || ch === "`") { quote = ch; continue; }
    if (ch === "{") depth++;
    else if (ch === "}") {
      depth--;
      if (depth === 0) return { start, end: i + 1 };
    }
  }
  return null;
}

function objectGate(rel) {
  const src = fs.readFileSync(rel, "utf8");
  const stripped = stripComments(src);
  const classes = stripped.match(/export\s+class\s+\w+/g) || [];
  const bounds = findClassBounds(stripped);
  const head = bounds ? stripped.slice(0, bounds.start) : stripped.replace(/export\s+class\s+[\s\S]*$/, "");
  const body = bounds ? stripped.slice(bounds.start, bounds.end) : "";
  const tail = bounds ? stripped.slice(bounds.end) : "";

  const headLooseFn = /^\s*(export\s+)?(async\s+)?function\s+/m.test(head);
  const headLooseState = /^\s*(export\s+)?(const|let|var)\s+/m.test(head);
  const tailLooseFn = /^\s*(export\s+)?(async\s+)?function\s+/m.test(tail);
  const tailMutableState = /^\s*(export\s+)?(let|var)\s+/m.test(tail);

  // Every non-empty top-level line after `export class Feeding { ... }` must be
  // at most the single compat alias `export const MEATY = Feeding.MEATY;`.
  const tailLines = tail.split("\n").map(l => l.trim()).filter(Boolean);
  const compatAliasRe = /^export\s+const\s+MEATY\s*=\s*Feeding\.MEATY\s*;$/;
  const tailUnexpected = tailLines.filter(l => !compatAliasRe.test(l));

  const procedural = /fillRect|strokeRect|beginPath|createLinearGradient|createRadialGradient|\.arc\s*\(|\.stroke\s*\(|createElement\(\s*["']canvas["']\)/.test(stripped);

  const missingStatics = EXPECTED_STATICS.filter(name => {
    const re = new RegExp(`^\\s*static\\s+${name}\\b`, "m");
    return !re.test(body);
  });

  const hudShowIntact = src.includes('game.hud.show("Almost there…", 1800, { urgent: true });');

  const ok = classes.length === 1
    && Boolean(bounds)
    && !headLooseFn
    && !headLooseState
    && !tailLooseFn
    && !tailMutableState
    && tailUnexpected.length === 0
    && !procedural
    && missingStatics.length === 0
    && hudShowIntact;

  return {
    ok,
    file: rel,
    classes: classes.length,
    headLooseFn,
    headLooseState,
    tailLooseFn,
    tailMutableState,
    tailLines,
    tailUnexpected,
    procedural,
    missingStatics,
    hudShowIntact
  };
}

function releaseGate() {
  const release = releaseAgrees("9.16.16");
  const readme = fs.readFileSync("README.md", "utf8");
  const changelog = fs.readFileSync("CHANGELOG.md", "utf8");
  const readmeHas = readme.includes(`**v${release.version}**`);
  const changelogHas = changelog.includes(`## v${release.version}`);
  return {
    ok: release.ok && readmeHas && changelogHas,
    release,
    readmeHas,
    changelogHas
  };
}

async function waitForBh(page) {
  await page.waitForFunction(() => Boolean(window.__bh && window.__bh.state && window.__bh.feeding && window.__bh.dev), null, { timeout: 15000 });
}

(async () => {
  const sourceGate = objectGate("js/core/Feeding.js");
  const release = releaseGate();

  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--disable-gpu"]
  });

  const errs = [];
  let context = null;
  try {
    context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true
    });
    const page = await context.newPage();
    page.on("pageerror", e => errs.push(e.message));
    await page.goto(URL, { waitUntil: "domcontentloaded" });
    await waitForBh(page);

    // ── Check 1: Runtime static surface & compat export identity ──
    const runtimeStatics = await page.evaluate(async () => {
      const feedingMod = await import("/js/core/Feeding.js");
      const indexMod = await import("/js/core/index.js");
      const Feeding = feedingMod.Feeding;
      const bh = window.__bh;

      const hasHypot = typeof Feeding.hypot === "function";
      const hasClamp = typeof Feeding.clamp === "function";
      const hypotValues = hasHypot
        ? { p34: Feeding.hypot(3, 4), zero: Feeding.hypot(0, 0), neg: Feeding.hypot(-6, 8) }
        : null;
      const clampValues = hasClamp
        ? { lo: Feeding.clamp(-5, 0, 1), hi: Feeding.clamp(5, 0, 1), mid: Feeding.clamp(0.42, 0, 1) }
        : null;

      const constants = {
        MAX_BITE: Feeding.MAX_BITE,
        MAX_BIG_BITE: Feeding.MAX_BIG_BITE,
        BREATHER_BITE: Feeding.BREATHER_BITE,
        MIN_BITE_CAP: Feeding.MIN_BITE_CAP,
        REGULAR_GAIN: Feeding.REGULAR_GAIN,
        PACE: Feeding.PACE,
        BREATHER_PACE: Feeding.BREATHER_PACE,
        BUMP_PUSH: Feeding.BUMP_PUSH,
        COMBO_PAUSE: Feeding.COMBO_PAUSE
      };

      const meatyExists = Boolean(Feeding.MEATY && typeof Feeding.MEATY === "object");
      const meatyIdentity = meatyExists
        && feedingMod.MEATY === Feeding.MEATY
        && indexMod.MEATY === Feeding.MEATY
        && bh.meaty === Feeding.MEATY;

      const expectedConstantsOk = constants.MAX_BITE === 0.042
        && constants.MAX_BIG_BITE === 0.056
        && constants.BREATHER_BITE === 0.055
        && constants.MIN_BITE_CAP === 6
        && constants.REGULAR_GAIN === 0.26
        && constants.PACE === 0.16
        && constants.BREATHER_PACE === 0.095
        && constants.BUMP_PUSH === 2.4
        && constants.COMBO_PAUSE === 120;

      const hypotOk = Boolean(hypotValues && hypotValues.p34 === 5 && hypotValues.zero === 0 && hypotValues.neg === 10);
      const clampOk = Boolean(clampValues && clampValues.lo === 0 && clampValues.hi === 1 && clampValues.mid === 0.42);

      // Verify meatyK() matches expected values on Debris Reef (regular) and Planet Nursery (breather).
      Object.assign(bh.dev.cfg, { galaxy: 1, biome: "Debris Reef", tier: 1, depth: 0, zen: false, wisp: false });
      bh.dev.enter();
      bh.dev.frozen = true;
      const meatyReef = bh.feeding.meatyK();

      Object.assign(bh.dev.cfg, { galaxy: 3, biome: "Planet Nursery", tier: 1, depth: 0, zen: false, wisp: false });
      bh.dev.enter();
      bh.dev.frozen = true;
      const meatyNursery = bh.feeding.meatyK();

      const meatyKOk = Math.abs(meatyReef - 0.66 * 1.12) < 1e-12
        && Math.abs(meatyNursery - 0.56 * 1.12) < 1e-12;

      return {
        ok: expectedConstantsOk && hypotOk && clampOk && meatyIdentity && meatyKOk,
        expectedConstantsOk,
        hypotOk,
        clampOk,
        meatyExists,
        meatyIdentity,
        meatyKOk,
        meatyReef,
        meatyNursery,
        constants
      };
    });

    // ── Check 2: Eat, big-catch, breather, bump, power-up, rival & combo regression ──
    const eatRegression = await page.evaluate(async () => {
      const { createEntity, typeById } = await import("/js/entities.js");
      const bh = window.__bh;
      const s = bh.state;
      const f = bh.feeding;

      const near = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;

      // Helper to enter a clean frozen galaxy state with predictable ascMods/mods.
      function setupGalaxy(galaxy, biome) {
        Object.assign(bh.dev.cfg, { galaxy, biome, tier: 1, depth: 0, zen: false, wisp: false });
        bh.dev.enter();
        bh.dev.frozen = true;
        s.entities.length = 0;
        s.ripples.length = 0;
        s.particles.length = 0;
        s.floaters.length = 0;
        s.comboCount = 0;
        s.comboTimer = 0;
        s.invuln = 0;
        s.gulp = 0;
        s.active.double = 0;
        s.playerX = 0;
        s.playerY = 0;
        s.playerVX = 0;
        s.playerVY = 0;
        s.nearGoalPlayed = false;
        s.transitioning = false;
      }

      function makeTestEntity(radius, mass, opts = {}) {
        const e = createEntity(typeById("dust"), opts.x ?? 0, opts.y ?? 0, 1);
        e.radius = radius;
        e.mass = mass;
        e.gainK = opts.gainK ?? 1;
        e.tone = opts.tone ?? 220;
        e.depthT = 1;
        e._spawnAlpha = 1;
        e.vx = opts.vx ?? 0;
        e.vy = opts.vy ?? 0;
        e.baseSpeed = opts.baseSpeed ?? 1;
        e.bigFish = Boolean(opts.bigFish);
        e.consumed = false;
        e.consuming = false;
        e.consumeProgress = 0;
        if (opts.powerup) e.powerup = opts.powerup;
        return e;
      }

      // 1. Regular edible bite (uncapped) in Debris Reef
      setupGalaxy(1, "Debris Reef");
      s.mass = 500;
      const r0 = s.radius;
      const eatenBefore = s.run.eaten;
      const totalBefore = s.totalConsumed;
      const regEnt = makeTestEntity(r0 * 0.4, 20, { x: r0 * 0.5, y: 0 });
      s.entities.push(regEnt);
      f.update(1);

      const regGain = s.mass - 500;
      const reefMeatyK = 0.66 * 1.12;
      const regGk = 0.26 * reefMeatyK * 0.16;
      const regCap = Math.max(6, 500 * 0.042) * 0.16 * 2.45;
      const expectedRegGain = Math.min(20 * 1 * regGk * (s.biome.gainK || 1) * 1, regCap)
        * s.ascMods.gain * (s.asc.run.supernova ? 1.5 : 1);
      const regularBite = {
        ok: near(regGain, expectedRegGain)
          && s.entities.length === 0
          && regEnt.consumed === true
          && s.comboCount === 1
          && s.comboTimer === s.mods.comboWindow
          && s.run.eaten === eatenBefore + 1
          && s.totalConsumed === totalBefore + 1
          && s.gulp > 0
          && s.ripples.length === 1
          && s.radius > r0,
        gain: +regGain.toFixed(6),
        expectedGain: +expectedRegGain.toFixed(6),
        comboCount: s.comboCount,
        ripples: s.ripples.length,
        swept: s.entities.length === 0
      };

      // 2. Capped bite + Big-catch bite chaining comboCount 1 -> 2
      const massBeforeBig = s.mass;
      const bigBefore = s.run.bigFish;
      const statsBigBefore = s.stats.bigFishEaten;
      const bigEnt = makeTestEntity(s.radius * 0.6, 1e6, { x: s.radius * 0.4, y: 0, bigFish: true });
      s.entities.push(bigEnt);
      f.update(1);

      const bigGain = s.mass - massBeforeBig;
      const bigCap = Math.max(6, massBeforeBig * 0.056) * 0.16 * 2.45;
      const expectedBigGain = bigCap * s.ascMods.gain * (s.asc.run.supernova ? 1.5 : 1) * s.ascMods.bigCatch;
      const bigCatchBite = {
        ok: near(bigGain, expectedBigGain)
          && s.entities.length === 0
          && bigEnt.consumed === true
          && s.comboCount === 2
          && s.run.bigFish === bigBefore + 1
          && s.stats.bigFishEaten === statsBigBefore + 1
          && s.gulp === 1
          && s.floaters.some(fl => fl.text === "Big catch"),
        gain: +bigGain.toFixed(6),
        expectedGain: +expectedBigGain.toFixed(6),
        comboCount: s.comboCount,
        gulp: s.gulp,
        bigFish: s.run.bigFish
      };

      // 3. Calm bump off too-big entity (combo pauses at COMBO_PAUSE=120, zero mass loss)
      const massBeforeBump = s.mass;
      const bumpsBefore = s.run.bumps;
      s.invuln = 0;
      s.comboCount = 2;
      s.comboTimer = 30;
      s.playerVX = 2;
      s.playerVY = 0;
      s.particles.length = 0;
      const ss = s.speedScale;
      const bigRock = makeTestEntity(s.radius * 1.6, 5000, { x: s.radius * 1.4, y: 0, vx: 0, vy: 0, baseSpeed: 1 });
      s.entities.push(bigRock);
      f.update(1);

      // dx = +dist, dy = 0 => nx = -1, ny = 0; into = playerVX * -nx = +2 => canceled, then + (-1) * 2.4 * ss
      const expectedBumpVX = -2.4 * ss;
      const calmBump = {
        ok: near(s.mass, massBeforeBump)
          && near(s.playerVX, expectedBumpVX, 1e-6)
          && near(s.playerVY, 0, 1e-6)
          && s.invuln === 60
          && s.comboCount === 2
          && s.comboTimer === 120
          && s.run.bumps === bumpsBefore + 1
          && s.particles.length > 0
          && s.entities.length === 1
          && bigRock.consumed === false
          && bigRock.vx > 0,
        playerVX: +s.playerVX.toFixed(6),
        expectedBumpVX: +expectedBumpVX.toFixed(6),
        invuln: s.invuln,
        comboTimer: s.comboTimer,
        particles: s.particles.length,
        massUnchanged: near(s.mass, massBeforeBump)
      };

      // 4. Power-up pickup ("double") + 2x bite + slurp sweep
      s.entities.length = 0;
      s.invuln = 0;
      s.comboCount = 0;
      s.comboTimer = 0;
      const puBefore = s.run.powerups;
      const puEnt = makeTestEntity(10, 0, { x: s.radius * 0.5, y: 0, powerup: "double" });
      s.entities.push(puEnt);
      f.update(1);

      const puPicked = puEnt.consuming === true && s.active.double > 0 && s.run.powerups === puBefore + 1;
      const massBeforeDbl = s.mass;
      const dblEnt = makeTestEntity(s.radius * 0.4, 20, { x: s.radius * 0.4, y: 0 });
      s.entities.push(dblEnt);
      f.update(1);
      const dblGain = s.mass - massBeforeDbl;
      const dblCap = Math.max(6, massBeforeDbl * 0.042) * 0.16 * 2.45;
      const expectedDblGain = Math.min(20 * 1 * regGk * (s.biome.gainK || 1) * 1, dblCap)
        * 2 * s.ascMods.gain * (s.asc.run.supernova ? 1.5 : 1);

      // Advance slurp so power-up finishes consumeProgress >= 1 and is swept
      f.update(20);
      const powerup = {
        ok: puPicked
          && near(dblGain, expectedDblGain)
          && puEnt.consumed === true
          && s.entities.length === 0,
        puPicked,
        dblGain: +dblGain.toFixed(6),
        expectedDblGain: +expectedDblGain.toFixed(6),
        slurpSwept: puEnt.consumed === true && s.entities.length === 0
      };

      // 5. Rival swallow
      const massBeforeRival = s.mass;
      const bigBeforeRival = s.run.bigFish;
      f.onRivalSwallow({ x: s.playerX + 10, y: s.playerY, r: s.radius * 2 });
      const rivalGain = s.mass - massBeforeRival;
      const expectedRivalGain = massBeforeRival * 0.035 * s.ascMods.bigCatch * s.ascMods.gain;
      const rivalSwallow = {
        ok: near(rivalGain, expectedRivalGain)
          && s.gulp === 1
          && s.run.bigFish === bigBeforeRival + 1
          && Boolean(s.run.bestCatch && s.run.bestCatch.type === "rival"),
        gain: +rivalGain.toFixed(6),
        expectedGain: +expectedRivalGain.toFixed(6)
      };

      // 6. Combo expiry countdown
      s.comboCount = 3;
      s.comboTimer = 5;
      f.update(6);
      const comboExpiry = {
        ok: s.comboTimer === 0 && s.comboCount === 0,
        comboTimer: s.comboTimer,
        comboCount: s.comboCount
      };

      // 7. Breather biome bite (Planet Nursery: BREATHER_BITE=0.055, BREATHER_PACE=0.095, gain=0.5, capBiome=1.67)
      setupGalaxy(3, "Planet Nursery");
      s.mass = 500;
      const brEnt = makeTestEntity(s.radius * 0.4, 1e6, { x: s.radius * 0.4, y: 0 });
      s.entities.push(brEnt);
      f.update(1);
      const brGain = s.mass - 500;
      const expectedBrCap = Math.max(6, 500 * 0.055) * 0.095 * 1.67
        * s.ascMods.gain * (s.asc.run.supernova ? 1.5 : 1);
      const breatherBite = {
        ok: s.biome.breather === true && near(brGain, expectedBrCap) && s.entities.length === 0,
        breather: Boolean(s.biome.breather),
        gain: +brGain.toFixed(6),
        expectedGain: +expectedBrCap.toFixed(6)
      };

      const ok = regularBite.ok && bigCatchBite.ok && calmBump.ok && powerup.ok
        && rivalSwallow.ok && comboExpiry.ok && breatherBite.ok;

      return {
        ok,
        regularBite,
        bigCatchBite,
        calmBump,
        powerup,
        rivalSwallow,
        comboExpiry,
        breatherBite
      };
    });

    const result = {
      ok: sourceGate.ok && runtimeStatics.ok && eatRegression.ok && release.ok && errs.length === 0,
      sourceGate,
      runtimeStatics,
      eatRegression,
      release,
      errs
    };

    const json = JSON.stringify(result, null, 2);
    if (OUT_PATH) {
      fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
      fs.writeFileSync(OUT_PATH, json + "\n");
    }
    console.log(json);
    process.exit(result.ok ? 0 : 1);
  } finally {
    if (context) await context.close().catch(() => {});
    await browser.close().catch(() => {});
  }
})();
