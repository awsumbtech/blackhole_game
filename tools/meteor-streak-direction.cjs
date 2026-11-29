// Hot meteor entry streaks and heated leading rims follow the meteor's own
// world step, not stored velocity (vx, vy) or camera pan/zoom, using
// CometTail's hold, ease, and jump-guard rules.
// The angle is the one actually drawn (ctx.rotate + drawImage of the streak
// and leading-heat canvases), in the style of tools/v972-tails.cjs.
//   node tools/meteor-streak-direction.cjs [port] [--strip <png-path>]
// Prints one JSON object. Exit 0 when every check passes. Viewport 390x844.

const fs = require("fs");
const path = require("path");
const { Browser } = require("./lib/browser.cjs");
const { releaseAgrees } = require("./lib/release.cjs");
const { chromium } = Browser.playwrightCore();

const argv = process.argv.slice(2);
let PORT = "8765";
let STRIP_PATH = null;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--strip" && argv[i + 1]) {
    STRIP_PATH = argv[++i];
  } else if (!argv[i].startsWith("--")) {
    PORT = argv[i];
  }
}

const CHROME = Browser.chromePath(chromium);
const ORIGIN = `http://127.0.0.1:${PORT}`;
const PROC = /fillRect|strokeRect|beginPath|createLinearGradient|createRadialGradient|\.arc\s*\(|\.stroke\s*\(|createElement\(\s*["']canvas["']\)/;

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function ownerGate(rel) {
  if (!fs.existsSync(rel)) return { file: rel, exists: false, ok: false };
  const src = fs.readFileSync(rel, "utf8");
  const stripped = stripComments(src);
  const classes = stripped.match(/export\s+class\s+\w+/g) || [];
  const outsideClass = [];
  let depth = 0;
  for (const line of stripped.split("\n")) {
    const trimmed = line.trim();
    if (
      depth === 0 &&
      trimmed &&
      !/^import\b/.test(trimmed) &&
      !/^export\s+class\b/.test(trimmed) &&
      trimmed !== "}"
    ) {
      outsideClass.push(trimmed);
    }
    for (const ch of line) {
      if (ch === "{") depth++;
      else if (ch === "}") depth = Math.max(0, depth - 1);
    }
  }
  const looseFn = outsideClass.some(l => /^(export\s+)?(async\s+)?function\b/.test(l));
  const looseState = outsideClass.some(l => /^(export\s+)?(const|let|var)\b/.test(l));
  const looseOther = outsideClass.length > 0;
  const procedural = PROC.test(stripped);
  return {
    file: rel,
    exists: true,
    classes: classes.length,
    looseFn,
    looseState,
    looseOther,
    procedural,
    ok: classes.length === 1 && !looseFn && !looseState && !looseOther && !procedural
  };
}

function filesGate() {
  const owner = ownerGate("js/core/MeteorStreak.js");
  const render = fs.readFileSync("js/render.js", "utf8");
  const sw = fs.readFileSync("sw.js", "utf8");
  const release = releaseAgrees("9.16.3");
  const renderImports = /import\s*\{\s*MeteorStreak\s*\}\s*from\s*["']\.\/core\/MeteorStreak\.js["']/.test(render);
  const renderSamples = render.indexOf("MeteorStreak.for(e).sample(e.x, e.y, dt, Math.hypot(w, h))") >= 0;
  const renderDraws = render.indexOf(".drawStreak(") >= 0 && render.indexOf(".drawHeat(") >= 0;
  const noOldVelAim = render.indexOf("Math.atan2(e.vy, e.vx)") < 0 && render.indexOf("let heat = 0, hang = 0") < 0;
  const swHasOwner = sw.indexOf("./js/core/MeteorStreak.js") >= 0;
  const ok = owner.ok && renderImports && renderSamples && renderDraws && noOldVelAim && swHasOwner && release.ok;
  return {
    ok,
    owner,
    renderImports,
    renderSamples,
    renderDraws,
    noOldVelAim,
    swHasOwner,
    release
  };
}

const HOOK = () => {
  const proto = CanvasRenderingContext2D.prototype;
  const origDraw = proto.drawImage;
  const bag = [];
  proto.drawImage = function (img) {
    if (img instanceof HTMLCanvasElement) {
      const w = img.width || 0;
      const h = img.height || 0;
      if (w > 0 && h > 0) {
        if (w / h > 4) {
          const m = this.getTransform();
          bag.push({
            kind: "streak",
            ang: Math.atan2(m.b, m.a),
            x: m.e,
            y: m.f,
            w,
            h,
            alpha: this.globalAlpha,
            gco: this.globalCompositeOperation
          });
        } else if (w === h && this.globalCompositeOperation === "lighter") {
          const m = this.getTransform();
          bag.push({
            kind: "heat",
            ang: Math.atan2(m.b, m.a),
            x: m.e,
            y: m.f,
            w,
            h,
            alpha: this.globalAlpha,
            gco: this.globalCompositeOperation
          });
        }
      }
    }
    return origDraw.apply(this, arguments);
  };
  window.__meteorDraws = bag;
  window.__seed = (n) => {
    let a = n >>> 0;
    Math.random = () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };
};

async function boot(page) {
  await page.goto(`${ORIGIN}/?dev&debug`, { waitUntil: "load", timeout: 30000 });
  await page.waitForFunction(() => window.__bh && window.__bh.feeding && window.__bh.scene, { timeout: 20000 });
  const skip = page.locator("#btn-skip-intro");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    const sp = document.getElementById("splash");
    if (sp) sp.style.display = "none";
    window.__bh.display.resize();
  });
}

async function waitForArt(page) {
  await page.evaluate(async () => {
    const { Theme } = await import("/js/core/Theme.js");
    const t0 = performance.now();
    while (performance.now() - t0 < 8000) {
      if (Theme.rocks && Theme.rocks.ready && Theme.comets && Theme.comets.ready) break;
      await new Promise(r => setTimeout(r, 40));
    }
  });
}

async function cometCurrentRiver(page) {
  return page.evaluate(async () => {
    const worlds = await import("/js/worlds.js");
    const entities = await import("/js/entities.js");
    const living = await import("/js/living-world.js");
    const discoveries = await import("/js/discoveries.js");
    const bh = window.__bh;
    const s = bh.state;
    s.paused = true;
    window.__seed(2026);
    Object.assign(bh.dev.cfg, { galaxy: 2, biome: "Comet Current", tier: 2, depth: 1, zen: false, wisp: false });
    bh.dev.enter();
    s.paused = true;
    bh.camera.updateScale(window.innerWidth, window.innerHeight, true);

    const wInfo = bh.worlds();
    const lm = wInfo && wInfo.landmarks && wInfo.landmarks[0];
    if (!lm) return { ok: false, reason: "no Comet Current landmark found" };

    s.playerX = lm.x;
    s.playerY = lm.y;
    s.camX = lm.x;
    s.camY = lm.y;

    // Hot meteor #1: stored velocity points downward while Comet Current river pushes up-right.
    const mCross = entities.createEntity(entities.typeById("meteor"), lm.x, lm.y - s.radius * 4.2, 1);
    mCross.radius = s.radius * 1.45;
    mCross.mass = Math.PI * mCross.radius * mCross.radius * mCross.density;
    mCross.hot = 1;
    mCross.vx = 0;
    mCross.vy = 0.18;
    mCross.baseSpeed = 0.25;
    mCross.depthT = 1;
    mCross._spawnAlpha = 1;

    // Hot meteor #2: zero stored velocity (carried purely by river flow, like Void Rift aurora).
    const mDrift = entities.createEntity(entities.typeById("meteor"), lm.x + s.radius * 2.2, lm.y + s.radius * 3.8, 1);
    mDrift.radius = s.radius * 1.35;
    mDrift.mass = Math.PI * mDrift.radius * mDrift.radius * mDrift.density;
    mDrift.hot = 1;
    mDrift.vx = 0;
    mDrift.vy = 0;
    mDrift.baseSpeed = 0.4;
    mDrift.depthT = 1;
    mDrift._spawnAlpha = 1;

    s.entities.push(mCross, mDrift);

    const TAU = Math.PI * 2;
    const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
    const diff = (a, b) => Math.abs(wrap(a - b));
    const dpr = (bh.display && bh.display.dpr) || window.devicePixelRatio || 1;
    const drawnFor = (e, kind) => {
      const z = s.zoom || 1;
      const hx = (e.x - s.camX + s.viewW / 2) * z * dpr;
      const hy = (e.y - s.camY + s.viewH / 2) * z * dpr;
      const cap = (10 * dpr) ** 2;
      let best = Infinity;
      let hit = null;
      for (const d of window.__meteorDraws) {
        if (d.kind !== kind) continue;
        const dd = (d.x - hx) ** 2 + (d.y - hy) ** 2;
        if (dd <= cap && dd < best) {
          best = dd;
          hit = d;
        }
      }
      return hit ? hit.ang : null;
    };

    // Two camera pan phases (right, then up-left) while both meteors ride the river.
    const phases = [
      { name: "pan-right", camVx: 0.45, camVy: 0.12, frames: 35 },
      { name: "pan-upleft", camVx: -0.35, camVy: -0.35, frames: 35 }
    ];

    const stats = {
      cross: { checked: 0, streakWorst: 0, heatWorst: 0, maxDeflection: 0, bad: null },
      drift: { checked: 0, streakWorst: 0, heatWorst: 0, bad: null }
    };
    const prev = new Map();

    for (const phase of phases) {
      // Keep camera near the hot meteors at the start of each pan phase.
      s.camX = mCross.x;
      s.camY = mCross.y;
      s.playerX = mCross.x;
      s.playerY = mCross.y + s.radius * 4.5;
      for (let f = 0; f < phase.frames; f++) {
        // Keep stored velocity small/perpendicular on mCross and zero on mDrift so river dominates.
        mCross.vx = 0;
        mCross.vy = 0.18;
        mDrift.vx = 0;
        mDrift.vy = 0;
        s.playerX += phase.camVx;
        s.playerY += phase.camVy;
        s.camX += phase.camVx;
        s.camY += phase.camVy;
        living.updateLivingWorld(s, 1, 1);
        worlds.updateWorlds(s, 1, 1);
        entities.updateEntities(s.entities, s.bounds, 1);
        bh.feeding.update(1);
        discoveries.updateDiscoveries(s, 1, () => {});
        // Keep camera centred around the river meteors while preserving the independent pan delta.
        s.camX = mCross.x + phase.camVx * (f - phase.frames / 2) * 0.4;
        s.camY = mCross.y + phase.camVy * (f - phase.frames / 2) * 0.4;

        window.__meteorDraws.length = 0;
        bh.scene.draw(0, 1, false);

        for (const [key, e] of [["cross", mCross], ["drift", mDrift]]) {
          const p = prev.get(key);
          const sAng = drawnFor(e, "streak");
          const hAng = drawnFor(e, "heat");
          if (p) {
            const dx = e.x - p.x;
            const dy = e.y - p.y;
            const sp = Math.hypot(dx, dy);
            if (sp > 0.2 && f >= 8) {
              const fwd = Math.atan2(dy, dx);
              const back = Math.atan2(-dy, -dx);
              if (key === "cross") {
                const velAng = Math.atan2(e.vy, e.vx);
                const defl = diff(fwd, velAng);
                if (defl > stats.cross.maxDeflection) stats.cross.maxDeflection = defl;
              }
              if (sAng == null || hAng == null) {
                if (!stats[key].bad) {
                  stats[key].bad = { phase: phase.name, f, reason: "missing draw", sAng, hAng, sp: +sp.toFixed(3) };
                }
              } else {
                const sErr = diff(sAng, back);
                const hErr = diff(hAng, fwd);
                stats[key].checked++;
                if (sErr > stats[key].streakWorst) stats[key].streakWorst = sErr;
                if (hErr > stats[key].heatWorst) stats[key].heatWorst = hErr;
                if ((sErr > 0.26 || hErr > 0.26) && !stats[key].bad) {
                  stats[key].bad = {
                    phase: phase.name,
                    f,
                    streakErrRad: +sErr.toFixed(3),
                    streakErrDeg: +(sErr * 180 / Math.PI).toFixed(1),
                    heatErrRad: +hErr.toFixed(3),
                    heatErrDeg: +(hErr * 180 / Math.PI).toFixed(1),
                    drawnStreakDeg: +(sAng * 180 / Math.PI).toFixed(1),
                    expectedBackDeg: +(back * 180 / Math.PI).toFixed(1),
                    storedVelDeg: +(Math.atan2(e.vy, e.vx) * 180 / Math.PI).toFixed(1)
                  };
                }
              }
            }
          }
          prev.set(key, { x: e.x, y: e.y });
        }
      }
    }

    for (const k of ["cross", "drift"]) {
      stats[k].streakWorst = +stats[k].streakWorst.toFixed(3);
      stats[k].heatWorst = +stats[k].heatWorst.toFixed(3);
    }
    stats.cross.maxDeflectionDeg = +(stats.cross.maxDeflection * 180 / Math.PI).toFixed(1);
    stats.cross.maxDeflection = +stats.cross.maxDeflection.toFixed(3);
    stats.cross.ok = stats.cross.checked >= 40 && stats.cross.maxDeflection > 0.7 && !stats.cross.bad;
    stats.drift.ok = stats.drift.checked >= 40 && !stats.drift.bad;
    return { ok: stats.cross.ok && stats.drift.ok, ...stats };
  });
}

async function zoomAndPanStill(page) {
  return page.evaluate(async () => {
    const entities = await import("/js/entities.js");
    const bh = window.__bh;
    const s = bh.state;
    s.paused = true;
    window.__seed(303);
    Object.assign(bh.dev.cfg, { galaxy: 2, biome: "Comet Current", tier: 2, depth: 1, zen: false, wisp: false });
    bh.dev.enter();
    s.paused = true;
    bh.camera.updateScale(window.innerWidth, window.innerHeight, true);

    const m = entities.createEntity(entities.typeById("meteor"), s.playerX + 40, s.playerY - 60, 1);
    m.radius = s.radius * 1.4;
    m.hot = 1;
    // Stored velocity points down (+90 deg), while actual world travel moves diagonally up-left (-145 deg).
    m.vx = 0;
    m.vy = 0.5;
    m.baseSpeed = 0.7;
    m.depthT = 1;
    m._spawnAlpha = 1;
    s.entities.push(m);

    const TAU = Math.PI * 2;
    const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
    const diff = (a, b) => Math.abs(wrap(a - b));
    const dpr = (bh.display && bh.display.dpr) || window.devicePixelRatio || 1;
    const readAngles = () => {
      const z = s.zoom || 1;
      const hx = (m.x - s.camX + s.viewW / 2) * z * dpr;
      const hy = (m.y - s.camY + s.viewH / 2) * z * dpr;
      const cap = (10 * dpr) ** 2;
      let streak = null, heat = null, bS = Infinity, bH = Infinity;
      for (const d of window.__meteorDraws) {
        const dd = (d.x - hx) ** 2 + (d.y - hy) ** 2;
        if (dd > cap) continue;
        if (d.kind === "streak" && dd < bS) { bS = dd; streak = d.ang; }
        if (d.kind === "heat" && dd < bH) { bH = dd; heat = d.ang; }
      }
      return { streak, heat };
    };

    const stepX = -0.82, stepY = -0.57;
    const expectedBack = Math.atan2(-stepY, -stepX);
    const expectedFwd = Math.atan2(stepY, stepX);
    for (let i = 0; i < 15; i++) {
      m.x += stepX;
      m.y += stepY;
      s.camX = m.x;
      s.camY = m.y;
      window.__meteorDraws.length = 0;
      bh.scene.draw(0, 1, false);
    }
    const before = readAngles();

    // Freeze the meteor, change zoom, shift camera, and flip player velocity.
    const z0 = s.zoom;
    s.zoom = z0 * 1.85;
    s.camX += 32;
    s.camY -= 24;
    s.playerVX = -1.5;
    s.playerVY = 1.1;
    window.__meteorDraws.length = 0;
    bh.scene.draw(0, 1, false);
    const afterZoom = readAngles();

    // Take 3 sub-HOLD micro-steps perpendicular to travel; heading must still hold.
    for (let i = 0; i < 3; i++) {
      m.x += 0.008;
      m.y -= 0.012;
      window.__meteorDraws.length = 0;
      bh.scene.draw(0, 1, false);
    }
    const afterHold = readAngles();
    s.zoom = z0;

    if (before.streak == null || before.heat == null || afterZoom.streak == null || afterZoom.heat == null || afterHold.streak == null || afterHold.heat == null) {
      return { ok: false, reason: "missing draw", before, afterZoom, afterHold };
    }
    const beforeErr = Math.max(diff(before.streak, expectedBack), diff(before.heat, expectedFwd));
    const zoomDrift = Math.max(diff(afterZoom.streak, before.streak), diff(afterZoom.heat, before.heat));
    const holdDrift = Math.max(diff(afterHold.streak, before.streak), diff(afterHold.heat, before.heat));
    return {
      ok: beforeErr < 0.08 && zoomDrift < 0.05 && holdDrift < 0.05,
      beforeErr: +beforeErr.toFixed(4),
      zoomDrift: +zoomDrift.toFixed(4),
      holdDrift: +holdDrift.toFixed(4)
    };
  });
}

async function rulesAndFallback(page) {
  return page.evaluate(async () => {
    let MeteorStreak;
    try {
      ({ MeteorStreak } = await import("/js/core/MeteorStreak.js"));
    } catch (err) {
      return { ok: false, reason: "MeteorStreak import failed: " + String(err) };
    }
    const TAU = Math.PI * 2;
    const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
    const diff = (a, b) => Math.abs(wrap(a - b));

    // 1. Hold rule: sub-HOLD step keeps last heading.
    const sHold = new MeteorStreak();
    let x = 0, y = 0;
    sHold.sample(x, y, 1, 500);
    for (let i = 0; i < 8; i++) { x += 1; sHold.sample(x, y, 1, 500); }
    const rightBack = Math.PI;
    const angBeforeHold = sHold.ang;
    sHold.sample(x, y + 0.02, 1, 500); // 0.02 < HOLD (0.06)
    const holdOk = diff(angBeforeHold, rightBack) < 0.01 && diff(sHold.ang, angBeforeHold) < 1e-6;

    // 2. Ease rule: 90-degree turn eases smoothly (FOLLOW=0.7) and wraps across +-PI.
    const sEase = new MeteorStreak();
    let ex = 0, ey = 0;
    sEase.sample(ex, ey, 1, 500);
    for (let i = 0; i < 6; i++) { ex += 1; sEase.sample(ex, ey, 1, 500); }
    // Turn straight down (+y -> trailing angle = -PI/2).
    ey += 1;
    sEase.sample(ex, ey, 1, 500);
    const firstTurnStep = diff(sEase.ang, Math.PI);
    const frac = firstTurnStep / (Math.PI / 2);
    for (let i = 0; i < 6; i++) { ey += 1; sEase.sample(ex, ey, 1, 500); }
    const settledErr = diff(sEase.ang, -Math.PI / 2);
    // Cross +-PI boundary: travel slightly up-right (+1, -0.1) then slightly down-right (+1, +0.1).
    const sWrap = new MeteorStreak();
    sWrap.sample(0, 0, 1, 500);
    sWrap.sample(1, -0.1, 1, 500); // trailing ~ +3.04 rad
    sWrap.sample(2, 0.0, 1, 500);  // trailing ~ -3.04 rad
    const wrapShortArc = diff(sWrap.ang, Math.PI) < 0.25;
    const easeOk = frac > 0.55 && frac < 0.85 && settledErr < 0.02 && wrapShortArc;

    // 3. Jump guard: step > limit must not spin ang toward teleport and must drop speed to 0.
    const sJump = new MeteorStreak();
    for (let i = 0; i < 6; i++) sJump.sample(i * 1.0, 0, 1, 500);
    const angBeforeJump = sJump.ang;
    const speedBeforeJump = sJump.speed;
    sJump.sample(5.0, 1200, 1, 500); // vertical teleport > limit 500
    const jumpOk = speedBeforeJump > 0.5 && diff(sJump.ang, angBeforeJump) < 1e-6 && sJump.speed === 0;

    // 4. hang=0 fallback bug: when tailFor returns null, drawHeat MUST still aim at ang+PI (not 0).
    const sNull = new MeteorStreak();
    const dx = -1.0, dy = 1.0; // forward = +3*PI/4 (+135 deg), trailing = -PI/4 (-45 deg)
    const wantFwd = Math.atan2(dy, dx);
    for (let i = 0; i < 8; i++) sNull.sample(i * dx, i * dy, 1, 500);

    const off = document.createElement("canvas");
    off.width = 128; off.height = 128;
    const ctx = off.getContext("2d");
    const calls = [];
    const orig = ctx.drawImage.bind(ctx);
    ctx.drawImage = function (img) {
      const m = this.getTransform();
      calls.push({ ang: Math.atan2(m.b, m.a), gco: this.globalCompositeOperation, alpha: this.globalAlpha });
      return orig.apply(this, arguments);
    };
    const streakDrawn = sNull.drawStreak(ctx, 64, 64, 12, 24, 1, "#ffaa66", 1, false, () => null);
    const heatDrawn = sNull.drawHeat(ctx, 64, 64, 12, 24, 1);
    const heatCall = calls.find(c => c.gco === "lighter");
    const hangFallbackOk = !streakDrawn && heatDrawn && !!heatCall
      && diff(heatCall.ang, wantFwd) < 0.05 && diff(heatCall.ang, 0) > 2.0;

    // 5. Un-aimed guard: fresh instance never draws at ang=0.
    const sFresh = new MeteorStreak();
    sFresh.sample(10, 10, 1, 500); // first sample only -> aimed === false
    calls.length = 0;
    const freshStreak = sFresh.drawStreak(ctx, 64, 64, 12, 24, 1, "#ffaa66", 1, false);
    const freshHeat = sFresh.drawHeat(ctx, 64, 64, 12, 24, 1);
    const unaimedOk = !freshStreak && !freshHeat && calls.length === 0;

    // 6. Reduce Motion scales heat by 0.6x while keeping heading.
    const sStill = new MeteorStreak();
    for (let i = 0; i < 8; i++) sStill.sample(i * 0.6, i * 0.2, 1, 500);
    sStill.drawStreak(ctx, 64, 64, 12, 24, 1, "#ffaa66", 0.7, false);
    const normalHeat = sStill.heat;
    sStill.drawStreak(ctx, 64, 64, 12, 24, 1, "#ffaa66", 0.7, true);
    const stillHeat = sStill.heat;
    const stillRatio = normalHeat > 0 ? stillHeat / normalHeat : 0;
    const stillOk = normalHeat > 0.5 && stillRatio > 0.58 && stillRatio < 0.62;

    return {
      ok: holdOk && easeOk && jumpOk && hangFallbackOk && unaimedOk && stillOk,
      holdOk,
      easeOk,
      easeDetail: { frac: +frac.toFixed(3), settledErr: +settledErr.toFixed(4), wrapShortArc },
      jumpOk,
      hangFallbackOk,
      hangFallbackDetail: heatCall ? { drawnDeg: +(heatCall.ang * 180 / Math.PI).toFixed(1), wantDeg: +(wantFwd * 180 / Math.PI).toFixed(1) } : null,
      unaimedOk,
      stillOk,
      stillRatio: +stillRatio.toFixed(3)
    };
  });
}

async function captureStrip(browser, page, outPath) {
  await page.evaluate(async () => {
    const entities = await import("/js/entities.js");
    const bh = window.__bh;
    const s = bh.state;
    s.paused = true;
    window.__seed(2026);
    Object.assign(bh.dev.cfg, { galaxy: 2, biome: "Comet Current", tier: 2, depth: 1, zen: false, wisp: false });
    bh.dev.enter();
    s.paused = true;
    bh.camera.updateScale(window.innerWidth, window.innerHeight, true);

    const toast = document.getElementById("hint-toast");
    if (toast) toast.classList.add("hidden");

    const wInfo = bh.worlds();
    const lm = wInfo.landmarks[0];
    s.playerX = lm.x;
    s.playerY = lm.y;
    s.camX = lm.x;
    s.camY = lm.y;

    const m = entities.createEntity(entities.typeById("meteor"), lm.x, lm.y - s.radius * 4.2, 1);
    m.radius = s.radius * 1.45;
    m.mass = Math.PI * m.radius * m.radius * m.density;
    m.hot = 1;
    m.vx = 0;
    m.vy = 0.18;
    m.baseSpeed = 0.25;
    m.depthT = 1;
    m._spawnAlpha = 1;
    s.entities.push(m);
    window.__stripMeteor = m;
  });

  const stepAndRead = async (steps) => page.evaluate(async (n) => {
    const worlds = await import("/js/worlds.js");
    const entities = await import("/js/entities.js");
    const living = await import("/js/living-world.js");
    const discoveries = await import("/js/discoveries.js");
    const bh = window.__bh;
    const s = bh.state;
    const m = window.__stripMeteor;
    let prevX = m.x, prevY = m.y;
    for (let i = 0; i < n; i++) {
      prevX = m.x; prevY = m.y;
      m.vx = 0;
      m.vy = 0.18;
      living.updateLivingWorld(s, 1, 1);
      worlds.updateWorlds(s, 1, 1);
      entities.updateEntities(s.entities, s.bounds, 1);
      bh.feeding.update(1);
      discoveries.updateDiscoveries(s, 1, () => {});
      s.camX = s.playerX;
      s.camY = s.playerY;
      window.__meteorDraws.length = 0;
      bh.scene.draw(0, 1, true);
    }
    const dpr = (bh.display && bh.display.dpr) || window.devicePixelRatio || 1;
    const z = s.zoom || 1;
    const hx = (m.x - s.camX + s.viewW / 2) * z * dpr;
    const hy = (m.y - s.camY + s.viewH / 2) * z * dpr;
    const cap = (12 * dpr) ** 2;
    let streak = null, heat = null, bS = Infinity, bH = Infinity;
    for (const d of window.__meteorDraws) {
      const dd = (d.x - hx) ** 2 + (d.y - hy) ** 2;
      if (dd > cap) continue;
      if (d.kind === "streak" && dd < bS) { bS = dd; streak = d.ang; }
      if (d.kind === "heat" && dd < bH) { bH = dd; heat = d.ang; }
    }
    const dx = m.x - prevX, dy = m.y - prevY;
    return { x: m.x, y: m.y, dx, dy, vx: m.vx, vy: m.vy, streak, heat };
  }, steps);

  // Settle 8 frames so world-step tracking and comet tails are steady.
  await stepAndRead(8);

  const frames = [];
  const samples = [];
  for (let i = 0; i < 8; i++) {
    const info = await stepAndRead(5);
    samples.push(info);
    const buf = await page.screenshot();
    const moveDeg = +(Math.atan2(info.dy, info.dx) * 180 / Math.PI).toFixed(0);
    const streakDeg = info.streak != null ? +(info.streak * 180 / Math.PI).toFixed(0) : "?";
    frames.push({ buf, label: `f${i} (${Math.round(info.x)},${Math.round(info.y)}) mv=${moveDeg}° st=${streakDeg}°` });
  }

  const dx = samples[7].x - samples[0].x;
  const dy = samples[7].y - samples[0].y;
  const moveAng = Math.atan2(dy, dx);
  const backAng = Math.atan2(-dy, -dx);
  const TAU = Math.PI * 2;
  const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  const sLast = samples[7].streak;
  const errDeg = sLast != null ? +(Math.abs(wrap(sLast - backAng)) * 180 / Math.PI).toFixed(1) : null;
  const moveDeg = +(moveAng * 180 / Math.PI).toFixed(1);
  const backDeg = +(backAng * 180 / Math.PI).toFixed(1);
  const streakDeg = sLast != null ? +(sLast * 180 / Math.PI).toFixed(1) : "?";
  const title = `Comet Current Hot Meteor (8 frames, 390x844 DPR2) | travel ${moveDeg}° (expect tail ${backDeg}°) | drawn streak ${streakDeg}° | err ${errDeg}°`;

  const cols = 4, cellW = 240, cellH = 480, pad = 10, headerH = 38, labelH = 22;
  const rows = Math.ceil(frames.length / cols);
  const totalW = cols * cellW + (cols + 1) * pad;
  const totalH = headerH + rows * (cellH + labelH) + (rows + 1) * pad;
  const mctx = await browser.newContext({ viewport: { width: Math.min(totalW, 1800), height: 900 } });
  const mpage = await mctx.newPage();
  const payload = frames.map(f => ({ b64: f.buf.toString("base64"), label: f.label }));
  const dataUrl = await mpage.evaluate(async ({ payload, cols, cellW, cellH, pad, headerH, labelH, totalW, totalH, title }) => {
    const c = document.createElement("canvas");
    c.width = totalW; c.height = totalH;
    const g = c.getContext("2d");
    g.fillStyle = "#0b0e17";
    g.fillRect(0, 0, totalW, totalH);
    g.fillStyle = "#eef2ff";
    g.font = "bold 15px system-ui, sans-serif";
    g.fillText(title, pad, 25);
    const crop = { sx: 60, sy: 260, sw: 660, sh: 1080 };
    for (let i = 0; i < payload.length; i++) {
      const img = new Image();
      img.src = "data:image/png;base64," + payload[i].b64;
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = pad + col * (cellW + pad);
      const y = headerH + pad + row * (cellH + labelH + pad);
      g.fillStyle = "#161b2e";
      g.fillRect(x - 1, y - 1, cellW + 2, cellH + labelH + 2);
      g.drawImage(img, crop.sx, crop.sy, crop.sw, crop.sh, x, y, cellW, cellH);
      g.fillStyle = "#101424";
      g.fillRect(x, y + cellH, cellW, labelH);
      g.fillStyle = "#c7d2fe";
      g.font = "11px monospace";
      g.fillText(payload[i].label, x + 5, y + cellH + 15);
    }
    return c.toDataURL("image/png");
  }, { payload, cols, cellW, cellH, pad, headerH, labelH, totalW, totalH, title });
  await mctx.close();

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, Buffer.from(dataUrl.replace(/^data:image\/png;base64,/, ""), "base64"));
  return { path: outPath, moveDeg, backDeg, streakDeg, errDeg };
}

async function main() {
  const gate = filesGate();
  const browser = await chromium.launch({
    executablePath: CHROME,
    args: ["--no-sandbox", "--disable-dev-shm-usage"]
  });
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    serviceWorkers: "block"
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", e => errs.push(String(e).slice(0, 300)));
  await boot(page);
  await waitForArt(page);
  await page.evaluate(HOOK);

  const river = await cometCurrentRiver(page);
  const zoomHold = await zoomAndPanStill(page);
  const rules = await rulesAndFallback(page);
  let strip = null;
  if (STRIP_PATH) {
    strip = await captureStrip(browser, page, STRIP_PATH);
  }

  await browser.close();
  const ok = gate.ok && river.ok && zoomHold.ok && rules.ok && errs.length === 0;
  console.log(JSON.stringify({ ok, gate, river, zoomHold, rules, strip, errs }, null, 2));
  process.exit(ok ? 0 : 1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
