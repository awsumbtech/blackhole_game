// v9.17.0 gentle camera look-ahead.
//   node tools/v9170-look-ahead.cjs [port] [--proof]
// Checks: one owner class, tuning lives in js/data/camera.js, the same offset
// after 1s at 30fps and 120fps, reduced motion (setting and prefers-reduced-motion)
// holds the offset at zero, the clamp holds, the lead is added to the follow
// target without touching zoom, and touch/mouse aim at the world point under
// the pointer. --proof writes a phone strip, a webm, and a reduced-motion strip.
// Exit 0 when every check passed.

const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFileSync } = require("child_process");
const { Browser } = require("./lib/browser.cjs");
const { releaseAgrees } = require("./lib/release.cjs");
const { chromium } = Browser.playwrightCore();

const args = process.argv.slice(2);
const PROOF = args.includes("--proof");
const PORT = args.find(a => /^\d+$/.test(a)) || "8765";
const CHROME = Browser.chromePath(chromium);
const ORIGIN = `http://127.0.0.1:${PORT}`;
const ART = fs.existsSync("/opt/cursor/artifacts")
  ? "/opt/cursor/artifacts"
  : path.join(os.tmpdir(), "v9170-look-ahead");

function strip(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function ownerGate(rel) {
  const src = fs.readFileSync(rel, "utf8");
  const stripped = strip(src);
  const classes = stripped.match(/export class /g) || [];
  const head = stripped.replace(/export class [\s\S]*$/, "");
  return {
    file: rel,
    classes: classes.length,
    looseFn: /^\s*(export\s+)?(async\s+)?function\s+/m.test(head),
    looseState: /^\s*(export\s+)?(const|let|var)\s+/m.test(head),
    procedural: /fillRect|strokeRect|beginPath|createLinearGradient|createRadialGradient|\.arc\s*\(|\.stroke\s*\(|createElement\(\s*["']canvas["']\)/.test(stripped)
  };
}

function filesGate() {
  const look = ownerGate("js/core/CameraLookAhead.js");
  const camera = ownerGate("js/core/Camera.js");
  const data = fs.readFileSync("js/data/camera.js", "utf8");
  const dataCode = strip(data);
  const dataFn = /^\s*(export\s+)?(async\s+)?function\s+/m.test(dataCode);
  const keys = ["leadSeconds", "framesPerSecond", "smooth", "maxScreenFraction", "deadZone", "revealScale"];
  const dataKeys = keys.every(k => data.includes(k + ":"));
  const lookSrc = strip(fs.readFileSync("js/core/CameraLookAhead.js", "utf8"));
  const magic = /0\.3\b|0\.04\b|0\.16\b|0\.05\b/.test(lookSrc);
  const player = fs.readFileSync("js/core/Player.js", "utf8");
  const loop = fs.readFileSync("js/core/GameLoop.js", "utf8");
  const sw = fs.readFileSync("sw.js", "utf8");
  const radar = fs.readFileSync("js/core/RadarInstrument.js", "utf8");
  const overlay = fs.readFileSync("js/core/WorldOverlay.js", "utf8");
  const release = releaseAgrees("9.17.0");
  const changelog = fs.readFileSync("CHANGELOG.md", "utf8").includes("## v9.17.0");
  const wired = loop.includes("game.camera.follow(dt)")
    && !/camX\s*\+=/.test(player)
    && !/camY\s*\+=/.test(player)
    && sw.includes("./js/core/CameraLookAhead.js")
    && sw.includes("./js/data/camera.js")
    && !/\bcamX\b/.test(radar)
    && radar.includes("playerX")
    && overlay.includes("state.camX")
    && overlay.includes("state.playerX");
  const ownersOk = look.classes === 1 && !look.looseFn && !look.looseState && !look.procedural
    && camera.classes === 1 && !camera.looseFn && !camera.looseState && !camera.procedural;
  return {
    ok: ownersOk && !dataFn && dataKeys && !magic && wired && release.ok && changelog,
    look, camera, dataFn, dataKeys, magic, wired, release, changelog
  };
}

async function launch() {
  return chromium.launch({
    executablePath: CHROME,
    args: ["--no-sandbox", "--disable-dev-shm-usage"]
  });
}

async function newPage(browser, reducedMotion) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    reducedMotion: reducedMotion || "no-preference",
    serviceWorkers: "block"
  });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", e => errs.push(String(e)));
  page._errs = errs;
  return page;
}

async function boot(page) {
  await page.goto(`${ORIGIN}/?dev&debug`, { waitUntil: "load", timeout: 30000 });
  await page.waitForFunction(() => window.__bh && window.__bh.camera && window.__bh.camera.look && window.__bh.player, { timeout: 20000 });
  const skip = page.locator("#btn-skip-intro");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => {
    const splash = document.getElementById("splash");
    if (splash) splash.style.display = "none";
    window.__bh.display.resize();
    window.__bh.input.setEnabled(true);
  });
}

async function logic(page) {
  return page.evaluate(async () => {
    const bh = window.__bh;
    const s = bh.state;
    const data = await import("/js/data/camera.js");
    const tune = data.lookAhead;
    const fail = [];
    const expect = (ok, name, extra) => { if (!ok) fail.push(Object.assign({ name }, extra || {})); };

    s.paused = true;
    s.screen = "play";
    s.reveal = null;
    s.easeBack = null;
    s.settings.reduceMotion = false;
    s.playerVX = 0;
    s.playerVY = 0;
    bh.display.resize();
    bh.camera.updateScale(bh.display.w, bh.display.h, true);
    const w = bh.display.w;
    const h = bh.display.h;
    // The phone viewport is 390x844. The canvas sits under the controls bar, so it is shorter.
    const sizeOk = window.innerWidth === 390 && window.innerHeight === 844 && w === 390 && h > 700;

    const valuesOk = tune.leadSeconds === 0.3
      && tune.framesPerSecond === 60
      && tune.smooth === 0.04
      && tune.maxScreenFraction === 0.16
      && tune.deadZone === 0.05
      && tune.revealScale === 0;

    function runOffset(dt, steps, vx, vy) {
      s.reveal = null;
      s.settings.reduceMotion = false;
      s.playerVX = vx;
      s.playerVY = vy;
      bh.camera.look.reset();
      for (let i = 0; i < steps; i++) bh.camera.look.update(dt);
      return { x: bh.camera.look.ox, y: bh.camera.look.oy };
    }

    const slow = runOffset(2, 30, 0.8, 0.25);
    const fast = runOffset(0.5, 120, 0.8, 0.25);
    const mid = runOffset(1, 60, 0.8, 0.25);
    const lead = 0.8 * tune.leadSeconds * tune.framesPerSecond;
    const leadY = 0.25 * tune.leadSeconds * tune.framesPerSecond;
    const closedX = lead * (1 - Math.exp(-tune.smooth * 60));
    const closedY = leadY * (1 - Math.exp(-tune.smooth * 60));
    const fpsDx = Math.abs(slow.x - fast.x);
    const fpsDy = Math.abs(slow.y - fast.y);
    const fpsOk = fpsDx < 1e-6 && fpsDy < 1e-6
      && Math.abs(mid.x - closedX) < 1e-6
      && Math.abs(mid.y - closedY) < 1e-6
      && Math.abs(slow.x - closedX) < 1e-6;

    bh.camera.look.reset();
    s.playerVX = 0.8;
    s.playerVY = 0;
    bh.camera.look.update(1);
    const one = 1 - Math.exp(-tune.smooth);
    const stepOk = Math.abs(bh.camera.look.ox - lead * one) < 1e-9 && Math.abs(bh.camera.look.oy) < 1e-9;

    const cap = tune.maxScreenFraction * Math.min(s.viewW, s.viewH);
    const huge = runOffset(1, 300, 80, 80);
    const hugeMag = Math.hypot(huge.x, huge.y);
    const clampOk = hugeMag <= cap + 1e-6 && hugeMag > cap * 0.98 && huge.x > 0 && Math.abs(huge.x - huge.y) < 1e-4;

    const crept = runOffset(1, 120, tune.deadZone * 0.5, 0);
    const deadOk = Math.hypot(crept.x, crept.y) < 1e-6;

    bh.camera.look.reset();
    bh.camera.look.ox = 8;
    s.playerVX = 0;
    s.playerVY = 0;
    s.reveal = null;
    for (let i = 0; i < 60; i++) bh.camera.look.update(1);
    const decayed = bh.camera.look.ox;
    const expectDecay = 8 * Math.exp(-tune.smooth * 60);
    const decayOk = Math.abs(decayed - expectDecay) < 1e-6 && decayed > 0.4 && decayed < 1.2;

    bh.camera.look.ox = 10;
    bh.camera.look.oy = -3;
    s.reveal = { from: 8, to: 20, p: 0.2, dur: 160 };
    s.playerVX = 2;
    s.playerVY = 0;
    const zoomBefore = s.zoom;
    const anchorBefore = s.anchorSmooth;
    bh.camera.look.update(1);
    const revealEase = bh.camera.look.ox < 9.7 && bh.camera.look.ox > 9 && Math.abs(bh.camera.look.oy + 3 * (bh.camera.look.ox / 10)) < 0.05;
    const revealUntouched = s.reveal && s.reveal.p === 0.2 && s.zoom === zoomBefore && s.anchorSmooth === anchorBefore;
    s.reveal = null;

    const ease = { p: 0.4, dur: 72, pull: 0.15, rest: s.zoom };
    s.easeBack = ease;
    const z0 = s.zoom;
    s.playerX = 10;
    s.playerY = -4;
    s.camX = 10;
    s.camY = -4;
    s.playerVX = 1.2;
    s.playerVY = 0;
    bh.camera.look.reset();
    bh.camera.follow(1);
    const zoomHeld = s.zoom === z0 && s.easeBack === ease && !s.reveal;
    s.easeBack = null;

    function settle(dt, steps, v) {
      s.reveal = null;
      s.settings.reduceMotion = false;
      s.playerVX = v;
      s.playerVY = 0;
      s.playerX = 0;
      s.playerY = 0;
      s.camX = 0;
      s.camY = 0;
      bh.camera.look.reset();
      for (let i = 0; i < steps; i++) {
        s.playerX += v * dt;
        bh.camera.follow(dt);
      }
      return s.camX - s.playerX;
    }
    const ahead = settle(1, 240, 1.2);
    const capNow = tune.maxScreenFraction * Math.min(s.viewW, s.viewH);
    const target = Math.min(1.2 * tune.leadSeconds * tune.framesPerSecond, capNow);
    const followLag = 1.2 * (1 - 0.08) / 0.08;
    const net = target - followLag;
    const aheadOk = Math.abs(ahead - net) / Math.abs(net) < 0.02
      && ahead > 0
      && (ahead * s.zoom) > 5
      && (ahead * s.zoom) < 40;

    bh.camera.look.ox = 6;
    bh.camera.look.oy = 2;
    s.settings.reduceMotion = true;
    s.playerVX = 2;
    s.playerVY = -1;
    bh.camera.look.update(1);
    const reducedOk = bh.camera.look.ox === 0 && bh.camera.look.oy === 0;
    s.settings.reduceMotion = false;

    const canvas = document.getElementById("game");
    const rect = canvas.getBoundingClientRect();
    s.playerX = 0;
    s.playerY = 0;
    s.camX = 36;
    s.camY = -12;
    s.playerVX = 0;
    s.playerVY = 0;
    const z = s.zoom;
    const hx = (s.playerX - s.camX) * z + w / 2;
    const hy = (s.playerY - s.camY) * z + h / 2;
    function angDiff(a, b) {
      let d = a - b;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      return Math.abs(d);
    }
    function pointer(type, x, y) {
      canvas.dispatchEvent(new PointerEvent(type, {
        pointerId: 7,
        pointerType: "touch",
        bubbles: true,
        cancelable: true,
        clientX: rect.left + x,
        clientY: rect.top + y
      }));
    }
    bh.input.setTouchMode("follow");
    pointer("pointerdown", hx, hy);
    const onHole = bh.input.getMovement(hx, hy, w, h);
    const fx = hx + 100;
    const fy = hy - 36;
    pointer("pointermove", fx, fy);
    const aimed = bh.input.getMovement(hx, hy, w, h);
    const wx = s.camX + (fx - w / 2) / z;
    const wy = s.camY + (fy - h / 2) / z;
    const worldAng = Math.atan2(wy - s.playerY, wx - s.playerX);
    const steerAng = Math.atan2(aimed.my, aimed.mx);
    const aimErr = angDiff(worldAng, steerAng);
    pointer("pointermove", w / 2, h / 2);
    const center = bh.input.getMovement(hx, hy, w, h);
    pointer("pointerup", w / 2, h / 2);
    const followOk = onHole.magnitude === 0
      && aimed.magnitude > 0.3
      && aimErr < 0.02
      && center.mx > 0.2;

    canvas.dispatchEvent(new MouseEvent("mousemove", {
      bubbles: true,
      clientX: rect.left + fx,
      clientY: rect.top + fy
    }));
    const mouse = bh.input.getMovement(hx, hy, w, h);
    const mouseErr = angDiff(Math.atan2(mouse.my, mouse.mx), worldAng);
    canvas.dispatchEvent(new MouseEvent("mouseleave", { bubbles: true }));
    const mouseOk = mouse.magnitude > 0.3 && mouseErr < 0.02;

    bh.input.setTouchMode("joystick");
    const jx = w * 0.4;
    const jy = h * 0.7;
    pointer("pointerdown", jx, jy);
    pointer("pointermove", jx + 56, jy);
    const joy = bh.input.getMovement(hx, hy, w, h);
    pointer("pointerup", jx + 56, jy);
    const joyOk = joy.mx > 0.95 && Math.abs(joy.my) < 0.05;

    expect(sizeOk, "viewport", { w, h });
    expect(valuesOk, "tuning", tune);
    expect(fpsOk, "fps", { slow, fast, mid, closedX, closedY, fpsDx, fpsDy });
    expect(stepOk, "one step", { ox: bh.camera.look.ox });
    expect(clampOk, "clamp", { huge, hugeMag, cap });
    expect(deadOk, "dead zone", crept);
    expect(decayOk, "stop decay", { decayed, expectDecay });
    expect(revealEase && revealUntouched, "reveal eases offset only", { ox: bh.camera.look.ox, zoom: s.zoom, reveal: s.reveal });
    expect(zoomHeld, "zoom held", { zoom: s.zoom, ease: s.easeBack });
    expect(aheadOk, "sits ahead", { ahead, net, screen: ahead * s.zoom, capNow });
    expect(reducedOk, "setting off");
    expect(followOk, "follow aims at finger", { onHole, aimed, aimErr, center, hx, hy });
    expect(mouseOk, "mouse aims at pointer", { mouse, mouseErr });
    expect(joyOk, "joystick ignores lead", joy);

    return {
      ok: fail.length === 0,
      fail,
      w, h,
      screenLead: ahead * s.zoom,
      cap,
      tune
    };
  });
}

async function prefersReduced(page) {
  return page.evaluate(() => {
    const bh = window.__bh;
    const s = bh.state;
    s.paused = true;
    s.settings.reduceMotion = false;
    s.reveal = null;
    s.playerVX = 2;
    s.playerVY = 1;
    bh.camera.updateScale(bh.display.w, bh.display.h, true);
    bh.camera.look.ox = 5;
    bh.camera.look.oy = 5;
    for (let i = 0; i < 30; i++) bh.camera.look.update(1);
    return {
      ox: bh.camera.look.ox,
      oy: bh.camera.look.oy,
      setting: !!s.settings.reduceMotion,
      media: window.matchMedia("(prefers-reduced-motion: reduce)").matches
    };
  });
}

function hasFfmpeg() {
  try { execFileSync("ffmpeg", ["-version"], { stdio: "pipe" }); return true; } catch { return false; }
}

async function proof(page) {
  fs.mkdirSync(ART, { recursive: true });
  await page.evaluate(() => {
    const bh = window.__bh;
    const s = bh.state;
    Object.assign(bh.dev.cfg, { galaxy: 1, biome: "Debris Reef", tier: 2, depth: 0, zen: false, wisp: false });
    bh.dev.enter();
    s.paused = true;
    s.settings.reduceMotion = false;
    const toast = document.getElementById("hint-toast");
    if (toast) toast.classList.add("hidden");
    bh.input.setTouchMode("joystick");
    bh.input.setEnabled(true);
    bh.camera.updateScale(bh.display.w, bh.display.h, true);
    const canvas = document.getElementById("game");
    const rect = canvas.getBoundingClientRect();
    const w = bh.display.w;
    const h = bh.display.h;
    const bx = w * 0.42;
    const by = h * 0.78;
    const home = { x: s.playerX, y: s.playerY };
    const ev = (type, x, y) => canvas.dispatchEvent(new PointerEvent(type, {
      pointerId: 7,
      pointerType: "touch",
      bubbles: true,
      cancelable: true,
      clientX: rect.left + x,
      clientY: rect.top + y
    }));
    window.__proof = {
      home, w, h, bx, by,
      arm() {
        bh.input.reset();
        ev("pointerdown", bx, by);
      },
      frame(phase) {
        const dx = phase === "right" ? 56 : 0;
        const dy = phase === "up" ? -56 : 0;
        ev("pointermove", bx + dx, by + dy);
        bh.player.update(1);
        bh.camera.updateAnchor(1);
        bh.camera.updateScale(w, h, false);
        bh.camera.follow(1);
        bh.scene.draw(performance.now(), 1, true);
        const z = s.zoom;
        return {
          hx: (s.playerX - s.camX) * z + w / 2,
          hy: (s.playerY - s.camY) * z + h / 2,
          ox: bh.camera.look.ox,
          oy: bh.camera.look.oy,
          vx: s.playerVX,
          vy: s.playerVY,
          zoom: z
        };
      },
      reset(reduced) {
        s.playerX = home.x;
        s.playerY = home.y;
        s.playerVX = 0;
        s.playerVY = 0;
        s.camX = home.x;
        s.camY = home.y;
        s.settings.reduceMotion = !!reduced;
        bh.camera.look.reset();
        bh.input.reset();
      }
    };
  });

  async function run(name, reduced) {
    await page.evaluate(flag => window.__proof.reset(flag), reduced);
    await page.evaluate(() => window.__proof.arm());
    for (let i = 0; i < 140; i++) await page.evaluate(() => window.__proof.frame("right"));
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bh-look-"));
    const metas = [];
    const frames = 96;
    const turnAt = 16;
    for (let i = 0; i < frames; i++) {
      const phase = i < turnAt ? "right" : "up";
      const info = await page.evaluate(p => window.__proof.frame(p), phase);
      const file = path.join(dir, "frame-" + String(i).padStart(2, "0") + ".png");
      await page.locator("#game").screenshot({ path: file, type: "png" });
      metas.push(info);
    }
    return { name, dir, metas, turnAt };
  }

  const motion = await run("motion", false);
  const reduced = await run("reduced", true);
  const cruise = motion.metas[motion.turnAt - 1];
  const cruiseR = reduced.metas[reduced.turnAt - 1];
  const turned = motion.metas[motion.metas.length - 1];
  const w = 390;
  const h = 844;
  const motionLead = cruise.hx < w / 2 - 6;
  const reducedLag = cruiseR.hx > w / 2 + 6;
  const turnedDown = turned.hy > cruise.hy + 4;
  const samples = [4, 12, 15, 32, 48, 64, 80, 95];

  const centerLine = "drawbox=x=(iw/2-1):y=(ih*0.22):w=2:h=(ih*0.56):color=0xD6E2FF@0.9";

  function annotate(src, dest) {
    execFileSync("ffmpeg", ["-y", "-i", src, "-vf", centerLine, dest], { stdio: "pipe" });
  }

  function magnify(src, dest) {
    execFileSync("ffmpeg", [
      "-y", "-i", src,
      "-vf", centerLine + ",crop=200:200:(iw-200)/2:(ih-200)/2,scale=600:600:flags=lanczos",
      dest
    ], { stdio: "pipe" });
  }

  function stripOf(shot, filename) {
    const picks = samples.map(i => {
      const src = path.join(shot.dir, "frame-" + String(i).padStart(2, "0") + ".png");
      const dest = path.join(shot.dir, "line-" + String(i).padStart(2, "0") + ".png");
      annotate(src, dest);
      return dest;
    });
    const strip = path.join(ART, filename);
    execFileSync("ffmpeg", [
      "-y", ...picks.flatMap(f => ["-i", f]),
      "-filter_complex", "hstack=inputs=8",
      strip
    ], { stdio: "pipe" });
    return strip;
  }

  function cropOf(shot, filename) {
    const picks = samples.map(i => {
      const src = path.join(shot.dir, "frame-" + String(i).padStart(2, "0") + ".png");
      const dest = path.join(shot.dir, "crop-" + String(i).padStart(2, "0") + ".png");
      magnify(src, dest);
      return dest;
    });
    const strip = path.join(ART, filename);
    execFileSync("ffmpeg", [
      "-y", ...picks.flatMap(f => ["-i", f]),
      "-filter_complex", "hstack=inputs=8",
      strip
    ], { stdio: "pipe" });
    return strip;
  }

  const strip = stripOf(motion, "look_ahead_straight_then_turn_strip.png");
  const reducedStrip = stripOf(reduced, "look_ahead_reduced_motion_strip.png");
  const crop = cropOf(motion, "look_ahead_hole_crop_strip.png");
  const reducedCrop = cropOf(reduced, "look_ahead_reduced_motion_hole_crop_strip.png");
  const webm = path.join(ART, "look_ahead_straight_then_turn.webm");
  const lined = path.join(motion.dir, "lined-%02d.png");
  for (let i = 0; i < motion.metas.length; i++) {
    annotate(
      path.join(motion.dir, "frame-" + String(i).padStart(2, "0") + ".png"),
      path.join(motion.dir, "lined-" + String(i).padStart(2, "0") + ".png")
    );
  }
  execFileSync("ffmpeg", [
    "-y", "-framerate", "16", "-i", lined,
    "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "22", "-deadline", "good", "-cpu-used", "2",
    "-pix_fmt", "yuv420p", "-an", webm
  ], { stdio: "pipe" });

  return {
    ok: motionLead && reducedLag && turnedDown,
    strip, reducedStrip, crop, reducedCrop, webm,
    w, h,
    cruise: { hx: cruise.hx, hy: cruise.hy, vx: cruise.vx, ox: cruise.ox },
    cruiseReduced: { hx: cruiseR.hx, hy: cruiseR.hy, vx: cruiseR.vx, ox: cruiseR.ox },
    turned: { hx: turned.hx, hy: turned.hy, vy: turned.vy },
    center: w / 2,
    motionLead, reducedLag, turnedDown
  };
}

async function main() {
  const gate = filesGate();
  const browser = await launch();
  const page = await newPage(browser, "no-preference");
  const reducedPage = await newPage(browser, "reduce");
  let out = null;
  let media = null;
  let shot = null;
  const fail = [];
  try {
    await boot(page);
    out = await logic(page);
    if (!gate.ok) fail.push({ reason: "owner or release gate", gate });
    if (!out.ok) fail.push({ reason: "play checks", fail: out.fail });
    if (page._errs.length) fail.push({ reason: "pageerror", errs: page._errs.slice(0, 5) });
    await boot(reducedPage);
    media = await prefersReduced(reducedPage);
    const mediaOk = media.ox === 0 && media.oy === 0 && media.setting === false && media.media === true;
    if (!mediaOk) fail.push({ reason: "prefers-reduced-motion", media });
    if (reducedPage._errs.length) fail.push({ reason: "reduced pageerror", errs: reducedPage._errs.slice(0, 5) });
    if (fail.length === 0 && PROOF) {
      if (!hasFfmpeg()) fail.push({ reason: "ffmpeg missing" });
      else shot = await proof(page);
      if (shot && !shot.ok) fail.push({ reason: "proof pixels", shot });
    }
  } catch (err) {
    fail.push({ reason: "threw", err: String(err && err.stack || err).slice(0, 1200) });
  } finally {
    await browser.close();
  }
  const ok = fail.length === 0;
  console.log(JSON.stringify({
    ok,
    gate: { ok: gate.ok, release: gate.release, wired: gate.wired, magic: gate.magic },
    screenLead: out && out.screenLead,
    media,
    shot,
    fail
  }, null, 2));
  process.exit(ok ? 0 : 1);
}

main();
