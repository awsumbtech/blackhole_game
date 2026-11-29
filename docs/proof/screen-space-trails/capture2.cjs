// Proof capture only (not part of the game or CI).
//   node capture2.cjs <port> <outDir> <particles|wisp|nearfar> [frames=120] [every=3]
//   particles : the camera pans while a burst of bright sparks flies out of the hole (a new burst every 40 frames).
//   wisp      : the player stays put and the camera pans, so the companion wisp (which stays by the player) moves across the screen.
//   nearfar   : two comets fly the same way at the same speed, one close to the hole, one far from it (camera still).
// The real scene draws every frame. Saves a 390x844 DPR2 screenshot per sample plus meta.json.
const fs = require("fs"), path = require("path");
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const [port = "8765", out = "frames", obj = "particles", frames = "120", every = "3"] = process.argv.slice(2);
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: "block" });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/?dev&debug`, { waitUntil: "load", timeout: 30000 });
  await page.waitForFunction(() => window.__bh && window.__bh.feeding && window.__bh.scene, { timeout: 20000 });
  const skip = page.locator("#btn-skip-intro");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => { const sp = document.getElementById("splash"); if (sp) sp.style.display = "none"; window.__bh.display.resize(); });
  await page.evaluate(async ({ obj }) => {
    const { Theme } = await import("/js/core/Theme.js");
    const t0 = performance.now();
    while (performance.now() - t0 < 8000) { if (Theme.rocks && Theme.rocks.ready && Theme.comets && Theme.comets.ready) break; await new Promise(r => setTimeout(r, 40)); }
    let a = 2026 >>> 0;
    Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const entities = await import("/js/entities.js"), bh = window.__bh, s = bh.state;
    s.paused = true;
    Object.assign(bh.dev.cfg, { galaxy: 2, biome: "Comet Current", tier: 2, depth: 1, zen: false, wisp: obj === "wisp" });
    bh.dev.enter(); s.paused = true;
    bh.camera.updateScale(window.innerWidth, window.innerHeight, true);
    const hint = document.getElementById("hint-toast"); if (hint) hint.classList.add("hidden");
    const lm = bh.worlds().landmarks[0];
    s.entities.length = 0; s.particles.length = 0;
    s.playerX = lm.x; s.playerY = lm.y; s.camX = lm.x; s.camY = lm.y;
    const R = s.radius, W = s.viewW, H = s.viewH;
    const wisp = obj === "wisp" ? (await import("/js/wisp.js")).wisp : null;
    const comets = [];
    if (obj === "nearfar") {
      for (const dy of [H * 0.13, -H * 0.40]) {
        const m = entities.createEntity(entities.typeById("comet"), lm.x, lm.y, 1);
        m.radius = R * 1.6; m.mass = Math.PI * m.radius * m.radius * m.density; m._spawnAlpha = 1; m.depthT = 1; m.vx = 0; m.vy = 0;
        m.oy = dy; s.entities.push(m); comets.push(m);
      }
    }
    const pan = { x: 2.6, y: 0.9 };
    const burst = () => {
      const n = 22;
      for (let i = 0; i < n; i++) {
        const an = (i / n) * Math.PI * 2, sp = 3 + (i % 3) * 0.9;
        s.particles.push({ x: s.playerX, y: s.playerY, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp, size: 3.2, color: "#ffd9a0", alpha: 1, age: 0, maxAge: 45, gravity: 0 });
      }
    };
    let px = s.playerX, py = s.playerY;
    window.__drive = f => {
      if (obj === "particles") {
        px += pan.x; py += pan.y;
        if (f % 40 === 0) { s.playerX = px; s.playerY = py; burst(); }
        const drag = 0.97;
        for (const p of s.particles) { p.x += p.vx; p.y += p.vy; p.vx *= drag; p.vy *= drag; p.age++; }
        s.particles = s.particles.filter(p => p.age < p.maxAge);
        s.playerX = px; s.playerY = py; s.camX = px; s.camY = py;
        s.camVx = pan.x; s.camVy = pan.y;
      } else if (obj === "wisp") {
        // The player stays put and the camera pans, so the wisp (which stays by the player) moves across the screen.
        const cvx = pan.x * 2, cvy = pan.y * 2;
        s.camX += cvx; s.camY += cvy; s.camVx = cvx; s.camVy = cvy;
        s.playerVX = 0; s.playerVY = 0;
        wisp.update(s, 1, false);
      } else {
        const x0 = lm.x - W * 0.45, sp = 1.0 * W / 120 * 0.55;
        for (const m of comets) { m.x = x0 + sp * f; m.y = lm.y + m.oy; m.consumed = false; }
        s.camX = lm.x; s.camY = lm.y; s.playerX = lm.x; s.playerY = lm.y;
      }
      bh.scene.draw(0, 1, true);
    };
    window.__info = f => {
      const dpr = (bh.display && bh.display.dpr) || window.devicePixelRatio || 1, z = s.zoom || 1;
      const to = (x, y) => [(x - s.camX + s.viewW / 2) * z * dpr, (y - s.camY + s.viewH / 2) * z * dpr];
      const hole = to(s.playerX, s.playerY);
      // Where the wisp trail points are drawn: screen-relative (this PR) or world (main).
      let trail = [], wispAt = null;
      if (wisp && wisp.w) {
        const w = wisp.w, rel = typeof s.camVx === "number";
        wispAt = to(w.x, w.y);
        for (let i = 0; i < w.trailLen; i += 2) trail.push(rel ? [(w.trail[i] + s.viewW / 2) * z * dpr, (w.trail[i + 1] + s.viewH / 2) * z * dpr] : to(w.trail[i], w.trail[i + 1]));
      }
      return { f, hx: hole[0], hy: hole[1], sx: hole[0], sy: hole[1], heads: comets.map(m => to(m.x, m.y)), trail, wispAt, pan: [pan.x * z * dpr, pan.y * z * dpr], z, dpr };
    };
  }, { obj });
  const N = +frames, E = +every, meta = [];
  for (let f = 0; f <= N; f++) {
    await page.evaluate(f => window.__drive(f), f);
    if (f % E === 0) {
      const file = `f${String(f / E).padStart(3, "0")}.png`;
      await page.screenshot({ path: path.join(out, file) });
      meta.push({ file, ...(await page.evaluate(f => window.__info(f), f)) });
    }
  }
  fs.writeFileSync(path.join(out, "meta.json"), JSON.stringify(meta));
  await browser.close();
  console.log(`${out}: ${meta.length} frames`);
})().catch(e => { console.error(e); process.exit(1); });
