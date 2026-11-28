// fix-hint-arrow-tdz: regression test for the TDZ ReferenceError in js/worlds.js
// drawWorldsOverlay (const px/py shadowing module-scope px/py helpers).
//
// Forces W.hint.a > 0.02 with an off-screen landmark (and also checks an on-screen
// landmark), asserts zero pageerrors, verifies the painted EdgeCue mote and landmark
// name draw on screen, and verifies the Radar still renders after drawWorldsOverlay.
//
//   node tools/fix-hint-arrow-tdz.cjs [port] [--shot <png-path>]
// Exit 0 when every check passes. Gate viewport 390x844 DPR 2.

const fs = require("fs");
const path = require("path");
const { Browser } = require("./lib/browser.cjs");
const { releaseAgrees } = require("./lib/release.cjs");
const { chromium } = Browser.playwrightCore();

const argv = process.argv.slice(2);
let PORT = "8765";
let SHOT_PATH = null;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--shot" && argv[i + 1]) {
    SHOT_PATH = argv[++i];
  } else if (!argv[i].startsWith("--")) {
    PORT = argv[i];
  }
}

const CHROME = Browser.chromePath(chromium);
const ORIGIN = `http://127.0.0.1:${PORT}`;

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function ownerGate(rel) {
  if (!fs.existsSync(rel)) {
    return { file: rel, exists: false, ok: false };
  }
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
  const procedural = /fillRect|strokeRect|beginPath|createLinearGradient|createRadialGradient|\.arc\s*\(|\.stroke\s*\(|createElement\(\s*["']canvas["']\)/.test(stripped);
  const ok = classes.length === 1 && !looseFn && !looseState && !looseOther && !procedural;
  return { file: rel, exists: true, ok, classes: classes.length, looseFn, looseState, looseOther, procedural };
}

function filesGate() {
  const owner = ownerGate("js/core/WorldOverlay.js");
  const sw = fs.readFileSync("sw.js", "utf8");
  const worlds = fs.readFileSync("js/worlds.js", "utf8");
  const swHasOwner = sw.includes("./js/core/WorldOverlay.js");
  const overlaySlice = worlds.slice(worlds.indexOf("export function drawWorldsOverlay"), worlds.indexOf("export function drawWorldsMinimap"));
  const delegates = overlaySlice.includes("WorldOverlay.draw(");
  const noShadowPx = !/\bconst\s+px\s*=/.test(overlaySlice);
  const release = releaseAgrees("9.16.2");
  return {
    ok: owner.ok && swHasOwner && delegates && noShadowPx && release.ok,
    owner,
    swHasOwner,
    delegates,
    noShadowPx,
    release
  };
}

function installCanvasHook() {
  const proto = CanvasRenderingContext2D.prototype;
  const origText = proto.fillText;
  const origDraw = proto.drawImage;
  const probe = { texts: [], motes: 0, radarBezel: 0 };
  window.__hintProbe = probe;
  window.__clearHintProbe = () => {
    probe.texts.length = 0;
    probe.motes = 0;
    probe.radarBezel = 0;
  };
  proto.fillText = function (text, x, y) {
    probe.texts.push({
      text: String(text),
      x: Number(x),
      y: Number(y),
      alpha: Number(this.globalAlpha)
    });
    return origText.apply(this, arguments);
  };
  proto.drawImage = function (img) {
    if (img && typeof img === "object") {
      const src = img.currentSrc || img.src || "";
      if (src.includes("current-mote")) probe.motes++;
      if (src.includes("radar-bezel")) probe.radarBezel++;
    }
    return origDraw.apply(this, arguments);
  };
}

async function runBrowserCheck() {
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
  await page.addInitScript(installCanvasHook);

  const pageErrors = [];
  page.on("pageerror", err => {
    pageErrors.push(String(err && err.stack ? err.stack.split("\n")[0] : err));
  });

  try {
    await page.goto(`${ORIGIN}/?dev&debug`, { waitUntil: "load", timeout: 30000 });
    await page.waitForFunction(() => window.__bh && window.__bh.state && window.__bh.scene, { timeout: 20000 });
    const skip = page.locator("#btn-skip-intro");
    if (await skip.isVisible().catch(() => false)) await skip.click();

    await page.evaluate(() => {
      const splash = document.getElementById("splash");
      if (splash) splash.style.display = "none";
      const badge = document.getElementById("dev-badge");
      if (badge) badge.classList.add("hidden");
      const toast = document.getElementById("hint-toast");
      if (toast) toast.classList.add("hidden");
      window.__bh.display.resize();
    });

    // Enter Debris Reef tier 1 where landmarks sit off-screen around the player.
    const setup = await page.evaluate(async () => {
      const worlds = await import("/js/worlds.js");
      const bh = window.__bh;
      const s = bh.state;
      Object.assign(bh.dev.cfg, { galaxy: 1, biome: "Debris Reef", tier: 1, depth: 0, zen: false, wisp: false });
      bh.dev.enter();
      s.paused = false;
      s.birth = 0;
      s.drift = null;
      s.mode = "ascension";
      s.screen = "play";
      s.transitioning = false;
      bh.camera.updateScale(bh.display.w, bh.display.h, true);

      // Wait a couple of frames for catalogs/render state.
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

      const w = bh.display.w;
      const h = bh.display.h;
      const z = s.zoom;
      const info = bh.worlds();
      const lms = (info && info.landmarks) || [];

      // Pick the nearest landmark outside lm.r * 0.9; ensure it is strictly off-screen.
      let target = null;
      let bestD = Infinity;
      for (const lm of lms) {
        const d = Math.hypot(lm.x - s.playerX, lm.y - s.playerY);
        if (d > lm.r * 0.9 && d < bestD) {
          bestD = d;
          target = lm;
        }
      }
      if (target) {
        const sx0 = (target.x - s.camX) * z + w / 2;
        const sy0 = (target.y - s.camY) * z + h / 2;
        if (sx0 > 0 && sx0 < w && sy0 > 0 && sy0 < h) {
          // Shift player away along the line from target so target is strictly off-screen.
          const ang = Math.atan2(s.playerY - target.y, s.playerX - target.x);
          const dist = Math.max(s.viewW, s.viewH) * 0.85;
          s.playerX = target.x + Math.cos(ang) * dist;
          s.playerY = target.y + Math.sin(ang) * dist;
          s.camX = s.playerX;
          s.camY = s.playerY;
        }
      }

      // Clear all nearby edible food so W.hint.thin increments to >= 2 and W.hint.a rises > 0.02.
      const reach = Math.max(s.viewW, s.viewH) * 1.5;
      for (let i = s.entities.length - 1; i >= 0; i--) {
        const e = s.entities[i];
        const edible = s.radius > e.radius * s.eatRatio;
        if (!e.powerup && edible && Math.abs(e.x - s.playerX) < reach && Math.abs(e.y - s.playerY) < reach) {
          s.entities.splice(i, 1);
        }
      }
      s.densityK = 0;

      // Hide any transient hint toast before drawing/screenshotting.
      const toast = document.getElementById("hint-toast");
      if (toast) toast.classList.add("hidden");

      // Advance updateWorlds twice by 30 frames (thin: 0 -> 1 -> 2, hint.lm set, hint.a -> ~0.9).
      worlds.updateWorlds(s, 30, 30);
      worlds.updateWorlds(s, 30, 30);

      const finalInfo = bh.worlds();
      const chosen = finalInfo.landmarks
        .filter(lm => Math.hypot(lm.x - s.playerX, lm.y - s.playerY) > lm.r * 0.9)
        .sort((a, b) => Math.hypot(a.x - s.playerX, a.y - s.playerY) - Math.hypot(b.x - s.playerX, b.y - s.playerY))[0] || null;
      const sx = chosen ? (chosen.x - s.camX) * s.zoom + w / 2 : null;
      const sy = chosen ? (chosen.y - s.camY) * s.zoom + h / 2 : null;
      const offScreen = chosen ? (sx <= 0 || sx >= w || sy <= 0 || sy >= h) : false;

      window.__clearHintProbe();
      return { w, h, zoom: s.zoom, landmarkCount: finalInfo.landmarks.length, chosen, sx, sy, offScreen };
    });

    // Let 12 live RAF frames run so Scene.draw -> drawWorldsOverlay -> drawMinimap runs naturally.
    await page.evaluate(() => new Promise(resolve => {
      let left = 12;
      const tick = () => {
        if (--left <= 0) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }));

    const offScreenProbe = await page.evaluate(() => {
      const p = window.__hintProbe;
      return {
        motes: p.motes,
        radarBezel: p.radarBezel,
        texts: p.texts.slice(-40)
      };
    });

    if (SHOT_PATH) {
      fs.mkdirSync(path.dirname(SHOT_PATH), { recursive: true });
      await page.screenshot({ path: SHOT_PATH, type: "png" });
    }

    const offScreenErrors = pageErrors.slice();

    // Check #2: move the chosen landmark on-screen while still keeping W.hint.a > 0.02
    // (distance = lm.r * 1.15 > lm.r * 0.9, inside the viewport) and verify early-return works cleanly.
    const onScreenResult = await page.evaluate(async () => {
      const worlds = await import("/js/worlds.js");
      const bh = window.__bh;
      const s = bh.state;
      const w = bh.display.w;
      const h = bh.display.h;
      const info = bh.worlds();
      const lm = info.landmarks[0];
      if (!lm) return { ok: false, reason: "no landmark" };

      // Place player just outside lm.r * 0.9 vertically (portrait h/2 > w/2) so lm projects inside [0, w] x [0, h].
      const safeD = Math.min(lm.r * 1.05, s.viewH * 0.4);
      const distY = Math.max(lm.r * 0.95, safeD);
      s.playerX = lm.x;
      s.playerY = lm.y + distY;
      s.camX = s.playerX;
      s.camY = s.playerY;
      const sx = (lm.x - s.camX) * s.zoom + w / 2;
      const sy = (lm.y - s.camY) * s.zoom + h / 2;
      const isOnScreen = sx > 0 && sx < w && sy > 0 && sy < h;

      // Keep food thin so W.hint.a stays > 0.02.
      s.entities = [];
      s.densityK = 0;
      worlds.updateWorlds(s, 30, 30);
      worlds.updateWorlds(s, 30, 30);

      window.__clearHintProbe();
      await new Promise(resolve => {
        let left = 6;
        const tick = () => {
          if (--left <= 0) resolve();
          else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      const p = window.__hintProbe;
      return {
        isOnScreen,
        lmName: lm.name,
        sx,
        sy,
        radarBezel: p.radarBezel,
        labelDrawn: p.texts.some(t => t.text === lm.name && t.alpha > 0.01)
      };
    });

    const chosenName = setup.chosen ? setup.chosen.name : null;
    const labelHit = chosenName
      ? offScreenProbe.texts.find(t =>
          t.text === chosenName &&
          t.x >= 50 && t.x <= setup.w - 50 &&
          t.y >= 70 && t.y <= setup.h - 130 &&
          t.alpha > 0.05
        ) || null
      : null;

    return {
      viewport: { w: setup.w, h: setup.h },
      setup: {
        landmarkCount: setup.landmarkCount,
        chosenName,
        offScreen: setup.offScreen,
        sx: setup.sx && Math.round(setup.sx),
        sy: setup.sy && Math.round(setup.sy)
      },
      offScreenCheck: {
        ok: offScreenErrors.length === 0 && setup.offScreen && !!labelHit && offScreenProbe.motes > 0 && offScreenProbe.radarBezel > 0,
        errorCount: offScreenErrors.length,
        sampleError: offScreenErrors[0] || null,
        labelHit,
        motes: offScreenProbe.motes,
        radarBezel: offScreenProbe.radarBezel
      },
      onScreenCheck: {
        ok: pageErrors.length === 0 && onScreenResult.isOnScreen && !onScreenResult.labelDrawn && onScreenResult.radarBezel > 0,
        ...onScreenResult
      },
      totalPageErrors: pageErrors.length,
      sampleErrors: pageErrors.slice(0, 5),
      shot: SHOT_PATH
    };
  } finally {
    await browser.close();
  }
}

async function main() {
  const gate = filesGate();
  let browserOut = null;
  const fail = [];
  try {
    browserOut = await runBrowserCheck();
    if (!gate.ok) fail.push({ reason: "files or owner gate", gate });
    if (!browserOut.offScreenCheck.ok) fail.push({ reason: "off-screen hint overlay check", offScreenCheck: browserOut.offScreenCheck });
    if (!browserOut.onScreenCheck.ok) fail.push({ reason: "on-screen hint early-return check", onScreenCheck: browserOut.onScreenCheck });
    if (browserOut.totalPageErrors > 0) fail.push({ reason: "pageerror", errs: browserOut.sampleErrors });
  } catch (err) {
    fail.push({ reason: "threw", err: String(err && err.stack || err).slice(0, 800) });
  }
  const ok = fail.length === 0;
  console.log(JSON.stringify({ ok, gate, browser: browserOut, fail }, null, 2));
  process.exit(ok ? 0 : 1);
}

main();
