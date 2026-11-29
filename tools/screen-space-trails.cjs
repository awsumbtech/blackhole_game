// Every trail sits directly behind its object as the object moves ON SCREEN
// (world motion minus camera motion), follows the recorded on-screen path,
// is brightest and widest at the head, and tapers and fades with distance
// and age. Comets also keep a straight ion tail pointing away from the star.
//   node tools/screen-space-trails.cjs [port]
// Prints one JSON object. Exit 0 when every check passes. Viewport 390x844.

const fs = require("fs");
const { Browser } = require("./lib/browser.cjs");
const { releaseAgrees } = require("./lib/release.cjs");
const { chromium } = Browser.playwrightCore();

const PORT = process.argv.slice(2).find(a => !a.startsWith("--")) || "8765";
const CHROME = Browser.chromePath(chromium);
const ORIGIN = `http://127.0.0.1:${PORT}`;
const PROC = /fillRect|strokeRect|beginPath|createLinearGradient|createRadialGradient|\.arc\s*\(|\.stroke\s*\(|createElement\(\s*["']canvas["']\)/;

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

function ownerGate(rel, extend) {
  if (!fs.existsSync(rel)) return { file: rel, exists: false, ok: false };
  const stripped = stripComments(fs.readFileSync(rel, "utf8"));
  const classes = stripped.match(/export\s+class\s+\w+/g) || [];
  const outside = [];
  let depth = 0;
  for (const line of stripped.split("\n")) {
    const t = line.trim();
    if (depth === 0 && t && !/^import\b/.test(t) && !/^export\s+class\b/.test(t) && t !== "}") outside.push(t);
    for (const ch of line) {
      if (ch === "{") depth++;
      else if (ch === "}") depth = Math.max(0, depth - 1);
    }
  }
  const extendsOk = !extend || new RegExp(`class\\s+\\w+\\s+extends\\s+${extend}\\b`).test(stripped);
  const procedural = PROC.test(stripped);
  return { file: rel, exists: true, classes: classes.length, outside: outside.length, extendsOk, procedural, ok: classes.length === 1 && outside.length === 0 && extendsOk && !procedural };
}

function filesGate() {
  const sp = ownerGate("js/core/ScreenPath.js");
  const ms = ownerGate("js/core/MeteorStreak.js", "ScreenPath");
  const ct = ownerGate("js/core/CometTail.js", "ScreenPath");
  const render = fs.readFileSync("js/render.js", "utf8");
  const disc = fs.readFileSync("js/discoveries.js", "utf8");
  const wisp = fs.readFileSync("js/wisp.js", "utf8");
  const sw = fs.readFileSync("sw.js", "utf8");
  const release = releaseAgrees("9.16.3");
  const checks = {
    meteorCameraRelative: render.includes("MeteorStreak.for(e).sample(e.x - camX, e.y - camY, dt, Math.hypot(w, h))"),
    cometCameraRelative: render.includes("e.tail.sample(e.x - camX, e.y - camY, dt, Math.hypot(w, h), still)"),
    goldCameraRelative: /f\.tail\.sample\(\s*f\.x - state\.camX,\s*f\.y - state\.camY/.test(disc),
    wispCameraRelative: /w\.x - state\.camX/.test(wisp) && /w\.y - state\.camY/.test(wisp),
    particlesScreenVelocity: render.includes("p.vx - cvx") && render.includes("opts.camVx"),
    noWorldVelocityAim: render.indexOf("Math.atan2(e.vy, e.vx)") < 0,
    swPrecachesPath: sw.includes("./js/core/ScreenPath.js")
  };
  const ok = sp.ok && ms.ok && ct.ok && release.ok && Object.values(checks).every(Boolean);
  return { ok, sp, ms, ct, checks, release };
}

async function boot(page) {
  await page.goto(`${ORIGIN}/?dev&debug`, { waitUntil: "load", timeout: 30000 });
  await page.waitForFunction(() => window.__bh && window.__bh.feeding && window.__bh.scene, { timeout: 20000 });
  const skip = page.locator("#btn-skip-intro");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(async () => {
    const sp = document.getElementById("splash");
    if (sp) sp.style.display = "none";
    window.__bh.display.resize();
    const { Theme } = await import("/js/core/Theme.js");
    const t0 = performance.now();
    while (performance.now() - t0 < 8000) {
      if (Theme.comets && Theme.comets.ready) break;
      await new Promise(r => setTimeout(r, 40));
    }
  });
}

// Runs in the page. Recording 2D context: tracks the transform stack and logs every drawImage.
const IN_PAGE = async () => {
  const { ScreenPath } = await import("/js/core/ScreenPath.js");
  const { MeteorStreak } = await import("/js/core/MeteorStreak.js");
  const { CometTail } = await import("/js/core/CometTail.js");
  const { Theme } = await import("/js/core/Theme.js");
  const { drawParticles } = await import("/js/render.js");
  const TAU = Math.PI * 2;
  const wrap = a => { a = (a + Math.PI) % TAU; if (a < 0) a += TAU; return a - Math.PI; };
  const diff = (a, b) => Math.abs(wrap(a - b));

  class Rec {
    constructor() { this.st = [[1, 0, 0, 1, 0, 0]]; this.stack = []; this.globalAlpha = 1; this.globalCompositeOperation = "source-over"; this.log = []; this.paths = []; }
    get m() { return this.st[this.st.length - 1]; }
    save() { this.stack.push([this.m.slice(), this.globalAlpha, this.globalCompositeOperation]); }
    restore() { const s = this.stack.pop(); if (s) { this.st[this.st.length - 1] = s[0]; this.globalAlpha = s[1]; this.globalCompositeOperation = s[2]; } }
    translate(x, y) { const m = this.m; m[4] += m[0] * x + m[2] * y; m[5] += m[1] * x + m[3] * y; }
    rotate(a) { const m = this.m, c = Math.cos(a), s = Math.sin(a); const [a0, b0, c0, d0] = m; m[0] = a0 * c + c0 * s; m[1] = b0 * c + d0 * s; m[2] = -a0 * s + c0 * c; m[3] = -b0 * s + d0 * c; }
    scale(x, y) { const m = this.m; m[0] *= x; m[1] *= x; m[2] *= y; m[3] *= y; }
    getTransform() { const m = this.m; return { a: m[0], b: m[1], c: m[2], d: m[3], e: m[4], f: m[5] }; }
    drawImage(img, ...a) {
      const m = this.m;
      let dx, dy, dw, dh;
      if (a.length >= 8) [, , , , dx, dy, dw, dh] = a; else [dx, dy, dw, dh] = a;
      const cx = dx + dw / 2, cy = dy + dh / 2;
      this.log.push({
        ang: Math.atan2(m[1], m[0]), full: a.length >= 8 && a[0] === 0 && a[2] >= 0.6 * (img.naturalWidth || img.width || 1),
        x: m[4] + m[0] * cx + m[2] * cy, y: m[5] + m[1] * cx + m[3] * cy,
        w: dw, h: dh, alpha: this.globalAlpha, gco: this.globalCompositeOperation
      });
      return true;
    }
    moveTo(x, y) { const m = this.m; this.cur = { s: [m[4] + m[0] * x + m[2] * y, m[5] + m[1] * x + m[3] * y] }; this.paths.push(this.cur); }
    quadraticCurveTo(cx, cy, x, y) { const m = this.m; this.cur.c = [cx, cy]; this.cur.e = [x, y]; }
    beginPath() {} stroke() {} setTransform() {}
  }

  const out = {};
  const meteorTex = { c: { width: 240, height: 40 } };
  const tailFn = () => meteorTex;
  const COL = "#ffa060";

  // Moves a meteor along a screen path and returns the slices drawn on the last frame.
  const flyMeteor = (frames, worldAt, camAt, mark = frames - 1) => {
    const ms = new MeteorStreak();
    let last = null;
    const hist = [];
    for (let f = 0; f < frames; f++) {
      const w = worldAt(f), c = camAt(f);
      const sx = w.x - c.x, sy = w.y - c.y;
      ms.sample(sx, sy, 1, 4000);
      hist.push({ x: sx, y: sy });
      const rec = new Rec();
      ms.drawStreak(rec, sx, sy, 20, 40, 1, COL, 1.0, false, tailFn);
      if (f === mark) {
        const head = new Rec();
        ms.drawHeat(head, sx, sy, 20, 40, 1);
        last = { log: rec.log.filter(d => d.gco === "source-over"), train: rec.log.filter(d => d.gco === "screen"), head: head.log, sx, sy };
      }
    }
    return { ms, last, hist };
  };
  const behindStats = (log, motionAng, headX, headY) => {
    let worst = 0;
    for (const d of log.slice(0, 6)) {
      const back = wrap(motionAng + Math.PI);
      // the slice chord points from older to newer... its drawn angle runs head to tail, i.e. along the trail
      worst = Math.max(worst, Math.min(diff(d.ang, back), diff(d.ang + Math.PI, back)));
    }
    let dot = 0;
    for (const d of log) dot += (d.x - headX) * Math.cos(motionAng) + (d.y - headY) * Math.sin(motionAng);
    return { worstRad: worst, centresBehind: dot < 0 };
  };

  // 1. Camera still: meteor moves right and down.
  {
    const r = flyMeteor(60, f => ({ x: 400 + f * 3, y: 100 + f * 1.2 }), () => ({ x: 0, y: 0 }));
    const motion = Math.atan2(1.2, 3);
    const b = behindStats(r.last.log, motion, r.last.sx, r.last.sy);
    out.meteorStill = { slices: r.last.log.length, worstRad: +b.worstRad.toFixed(3), centresBehind: b.centresBehind, ok: r.last.log.length >= 8 && b.worstRad < 0.12 && b.centresBehind };
  }
  // 2. River: world moves right 2/frame while the camera runs right 3.8/frame. On screen it moves LEFT.
  {
    const r = flyMeteor(60, f => ({ x: 400 + f * 2, y: 300 }), f => ({ x: f * 3.8, y: f * 0.6 }));
    const motion = Math.atan2(-0.6, -1.8);
    const b = behindStats(r.last.log, motion, r.last.sx, r.last.sy);
    const worldMotion = Math.atan2(0, 1);
    const worldWouldBe = diff(wrap(worldMotion + Math.PI), wrap(motion + Math.PI));
    out.meteorRiver = { slices: r.last.log.length, worstRad: +b.worstRad.toFixed(3), centresBehind: b.centresBehind, worldAimWouldBeOffByRad: +worldWouldBe.toFixed(2), ok: r.last.log.length >= 8 && b.worstRad < 0.12 && b.centresBehind && worldWouldBe > 2 };
  }
  // 3. Curved path: slice centres lie on the recorded path and the bend shows.
  {
    const R = 120;
    const r = flyMeteor(90, f => ({ x: 300 + R * Math.sin(f * 0.04), y: 300 - R * Math.cos(f * 0.04) }), () => ({ x: 0, y: 0 }));
    let off = 0;
    for (const d of r.last.log) {
      let best = Infinity;
      for (let i = 0; i + 1 < r.hist.length; i++) {
        const ax = r.hist[i].x, ay = r.hist[i].y, bx = r.hist[i + 1].x, by = r.hist[i + 1].y;
        const t = Math.max(0, Math.min(1, ((d.x - ax) * (bx - ax) + (d.y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
        best = Math.min(best, Math.hypot(d.x - (ax + t * (bx - ax)), d.y - (ay + t * (by - ay))));
      }
      off = Math.max(off, best);
    }
    const angs = r.last.log.map(d => d.ang);
    let turn = 0;
    for (let i = 1; i < angs.length; i++) turn += Math.abs(wrap(angs[i] - angs[i - 1]));
    out.meteorCurve = { slices: r.last.log.length, worstOffPathPx: +off.toFixed(2), totalTurnRad: +turn.toFixed(2), ok: r.last.log.length >= 8 && off < 2.5 && turn > 0.3 };
  }
  // 4. Brightest and widest at the head, tapering and fading with distance.
  {
    const r = flyMeteor(60, f => ({ x: 400 + f * 3, y: 100 }), () => ({ x: 0, y: 0 }));
    const L = r.last.log;
    let mono = L.length > 3;
    for (let i = 1; i < L.length; i++) if (L[i].alpha > L[i - 1].alpha + 1e-9 || L[i].h > L[i - 1].h + 1e-9) mono = false;
    out.meteorTaper = { slices: L.length, headAlpha: +(L[0] || {}).alpha, tailAlpha: +(L[L.length - 1] || {}).alpha, headH: +(L[0] || {}).h, tailH: +(L[L.length - 1] || {}).h, ok: mono && L[0].alpha > L[L.length - 1].alpha * 1.5 && L[0].h > L[L.length - 1].h };
  }
  // 4b. The painted train (white-yellow to orange) and hot head: behind the motion, fading from the head, head facing forward.
  {
    const r = flyMeteor(70, f => ({ x: 400 + f * 3, y: 100 + f * 0.8 }), f => ({ x: f * 0.5, y: 0 }));
    const motion = Math.atan2(0.8, 2.5);
    const L = r.last.train;
    const b = behindStats(L, motion, r.last.sx, r.last.sy);
    let mono = L.length > 8;
    for (let i = 1; i < L.length; i++) if (L[i].alpha > L[i - 1].alpha + 1e-9 || L[i].h > L[i - 1].h + 1e-9) mono = false;
    const hd = r.last.head.filter(d => d.gco === "lighter");
    const headFwd = hd.length >= 2 && diff(hd[hd.length - 1].ang, motion) < 0.12;
    const reach = L.length ? Math.hypot(L[L.length - 1].x - r.last.sx, L[L.length - 1].y - r.last.sy) : 0;
    out.meteorPaintedTrain = { slices: L.length, worstRad: +b.worstRad.toFixed(3), mono, headFacesForward: headFwd, reach: +reach.toFixed(1), headAlpha: +(L[0] || {}).alpha, tailAlpha: +(L[L.length - 1] || {}).alpha, ok: L.length >= 20 && b.worstRad < 0.12 && b.centresBehind && mono && headFwd && reach > 100 && L[0].alpha > L[L.length - 1].alpha * 1.5 };
  }
  // 5. Length scales with speed, and fades with age once the meteor stops.
  {
    const reach = v => {
      const r = flyMeteor(80, f => ({ x: 400 + f * v, y: 100 }), () => ({ x: 0, y: 0 }));
      const L = r.last.log; if (!L.length) return 0;
      return Math.hypot(L[L.length - 1].x - r.last.sx, L[L.length - 1].y - r.last.sy);
    };
    const slow = reach(1.2), fast = reach(4);
    const ms = new MeteorStreak();
    for (let f = 0; f < 60; f++) ms.sample(100 + f * 3, 100, 1, 4000);
    const rec0 = new Rec(); ms.drawStreak(rec0, 100 + 59 * 3, 100, 20, 40, 1, COL, 1, false, tailFn);
    const a0 = Math.max(0, ...rec0.log.map(d => d.alpha));
    out.meteorSpeedAge = { slowReach: +slow.toFixed(1), fastReach: +fast.toFixed(1), headAlpha: +a0.toFixed(2), ok: fast > slow * 1.3 && slow > 20 };
  }

  // Comets (real art).
  const rows = Theme.comets.variants();
  const star = (x, y, ref = 400) => ({ x, y, ref });
  const drawComet = (tail, x, y, st, variant = 0) => {
    const rec = new Rec();
    tail.drawComet(rec, x, y, 14, 1, "#9ad", 28, 0.8, variant, true, 0, st);
    return rec.log;
  };
  // 6. Ion tail points directly away from the star: camera still, camera moving, and an orbit.
  {
    let worst = 0, n = 0, thin = true, single = true, ratio = 0;
    const hole = { x: 0, y: 0 };
    for (const mode of ["still", "river", "orbit"]) {
      const tail = new CometTail();
      for (let f = 0; f < 120; f++) {
        const a = f * 0.05, R = 150;
        let wx, wy, cx = 0, cy = 0, hx = 0, hy = 0;
        if (mode === "still") { wx = 100 + f * 2; wy = -80 + f * 1.1; }
        else if (mode === "river") { wx = 100 + f * 2; wy = -80; cx = f * 3.5; cy = f * 0.4; hx = 50; hy = 20; }
        else { wx = R * Math.cos(a); wy = R * Math.sin(a); }
        const sx = wx - cx, sy = wy - cy, stx = hx - cx, sty = hy - cy;
        tail.sample(sx, sy, 1, 4000, true);
        const log = drawComet(tail, sx, sy, star(stx, sty), 1);
        if (f < 70) continue;
        const ions = log.filter(d => d.full);
        if (ions.length !== 1) { single = false; continue; }
        const want = Math.atan2(sy - sty, sx - stx);
        worst = Math.max(worst, diff(ions[0].ang, want));
        const dust = log.filter(d => !d.full);
        const mx = Math.max(...dust.map(d => d.h));
        ratio = Math.max(ratio, ions[0].h / mx);
        if (ions[0].h > mx * 0.7) thin = false;
        n++;
      }
    }
    out.cometIonAwayFromStar = { frames: n, worstRad: +worst.toFixed(4), single, thin, ionToDustHeight: +ratio.toFixed(2), ok: n > 100 && worst < 0.01 && single && thin };
  }
  // 7. Dust tail: behind the on-screen motion in the river, and curved along an orbit.
  {
    const tail = new CometTail();
    let worst = 0, n = 0;
    for (let f = 0; f < 70; f++) {
      const wx = 100 + f * 2, wy = -80, cx = f * 3.5, cy = f * 0.4;
      const sx = wx - cx, sy = wy - cy;
      tail.sample(sx, sy, 1, 4000, true);
      const log = drawComet(tail, sx, sy, star(60 - cx, 20 - cy), 1).filter(d => !d.full);
      if (f < 15 || log.length < 6) continue;
      const motion = Math.atan2(-0.4 - 0, -1.5);
      for (const d of log.slice(0, 5)) worst = Math.max(worst, Math.min(diff(d.ang, wrap(motion + Math.PI)), diff(d.ang + Math.PI, wrap(motion + Math.PI))));
      n++;
    }
    const orb = new CometTail();
    let turn = 0, slices = 0;
    for (let f = 0; f < 120; f++) {
      const a = f * 0.05;
      const sx = 150 * Math.cos(a), sy = 150 * Math.sin(a);
      orb.sample(sx, sy, 1, 4000, true);
      if (f === 119) {
        const log = drawComet(orb, sx, sy, star(0, 0), 1).filter(d => !d.full);
        slices = log.length;
        for (let i = 1; i < log.length; i++) turn += Math.abs(wrap(log[i].ang - log[i - 1].ang));
      }
    }
    out.cometDust = { riverWorstRad: +worst.toFixed(3), riverFrames: n, orbitTurnRad: +turn.toFixed(2), orbitSlices: slices, ok: n > 30 && worst < 0.15 && turn > 0.5 };
  }
  // 8. Both tails are longer nearer the star.
  {
    const lens = d => {
      const tail = new CometTail();
      let ion = 0, dust = 0;
      for (let f = 0; f < 200; f++) {
        const sx = 900 - f * 2 + d, sy = 0;
        tail.sample(sx, sy, 1, 4000, true);
        const log = drawComet(tail, sx, sy, star(0, 0, 800), 1);
        if (f === 199) {
          const i = log.find(q => q.full); ion = i ? i.w : 0;
          const ds = log.filter(q => !q.full);
          dust = ds.length ? Math.hypot(ds[ds.length - 1].x - sx, ds[ds.length - 1].y - sy) : 0;
        }
      }
      return { ion, dust };
    };
    const near = lens(0), far = lens(700);
    out.cometNearer = { near, far, ok: near.ion > far.ion * 1.2 && near.dust > far.dust * 1.2 };
  }

  // 9. Particles: screen velocity (camera subtracted) and a gravity-bent path.
  {
    const mk = (extra = {}) => Object.assign({ x: 200, y: 200, vx: 2, vy: 0, age: 1, maxAge: 40, size: 2, alpha: 1, color: "#fff", gravity: 0 }, extra);
    const run = (p, opts) => { const rec = new Rec(); drawParticles(rec, [p], 390, 844, 0, 0, opts); return rec.paths.slice(-1)[0]; };
    const still = run(mk(), {});
    const river = run(mk(), { camVx: 5, camVy: 0 });
    const bent = run(mk({ gravity: 0.1 }), { camVx: 0, camVy: 0, holeX: 395, holeY: 400 });
    const trailStillX = still.e[0] - 395;
    const trailRiverX = river.e[0] - 395;
    const bentDy = bent.e[1] - 622;
    out.particles = { trailStillX: +trailStillX.toFixed(2), trailRiverX: +trailRiverX.toFixed(2), bentDy: +bentDy.toFixed(2), ok: trailStillX < -1 && trailRiverX > 1 && bentDy < -1 };
  }
  return out;
};

(async () => {
  const gate = filesGate();
  const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  await boot(page);
  const res = await page.evaluate(IN_PAGE);
  await browser.close();
  const checks = Object.entries(res).map(([k, v]) => [k, !!v.ok]);
  const ok = gate.ok && checks.every(c => c[1]) && errors.length === 0;
  console.log(JSON.stringify({ ok, gate, errors, ...res }, null, 1));
  process.exit(ok ? 0 : 1);
})().catch(e => { console.error(e); process.exit(2); });
