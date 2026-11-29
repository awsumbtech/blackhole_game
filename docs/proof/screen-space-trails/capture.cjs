// Proof capture only (not part of the game or CI).
//   node capture.cjs <port> <outDir> <object> <motion> [frames=300] [every=4]
// object: meteor | comet | gold   motion: still | river | curve | orbit
//   gold  : the Golden Comet find. It sits still in the world, so only the camera (river / curve) moves it on screen.
//   still : camera held; the object drifts across the view.
//   river : the river carries the player and camera (1.9x) faster than the object, so its on-screen motion differs from its world motion.
//   curve : camera held; the object flies a circular arc (the trail must bend with it).
//   orbit : (comet) the object circles the black hole (the star) at constant distance.
// The object is driven kinematically (world position set every frame) and the real scene draws it, so the pictures are what the game draws.
// Saves a 390x844 DPR2 screenshot per sample plus meta.json (head, hole and velocities in device px).
const fs = require("fs"), path = require("path");
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const [port = "8765", out = "frames", obj = "meteor", motion = "still", frames = "300", every = "4"] = process.argv.slice(2);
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
  await page.evaluate(async ({ obj, motion }) => {
    const { Theme } = await import("/js/core/Theme.js");
    const t0 = performance.now();
    while (performance.now() - t0 < 8000) { if (Theme.rocks && Theme.rocks.ready && Theme.comets && Theme.comets.ready) break; await new Promise(r => setTimeout(r, 40)); }
    let a = 2026 >>> 0;
    Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const entities = await import("/js/entities.js"), bh = window.__bh, s = bh.state;
    s.paused = true;
    Object.assign(bh.dev.cfg, { galaxy: 2, biome: "Comet Current", tier: 2, depth: 1, zen: false, wisp: false });
    bh.dev.enter(); s.paused = true;
    bh.camera.updateScale(window.innerWidth, window.innerHeight, true);
    const t = document.getElementById("hint-toast"); if (t) t.classList.add("hidden");
    const lm = bh.worlds().landmarks[0];
    s.entities.length = 0;
    s.playerX = lm.x; s.playerY = lm.y; s.camX = lm.x; s.camY = lm.y;
    const R = s.radius, W = s.viewW, H = s.viewH;
    const make = type => {
      const m = entities.createEntity(entities.typeById(type), lm.x, lm.y, 1);
      m.radius = R * (type === "meteor" ? 1.45 : 1.6); m.mass = Math.PI * m.radius * m.radius * m.density;
      m._spawnAlpha = 1; m.depthT = 1; m.vx = 0; m.vy = 0;
      if (type === "meteor") { m.hot = 1; m.baseSpeed = 0.25; }
      s.entities.push(m); return m;
    };
    let m, gf = null;
    if (obj === "gold") {
      const { ALL_DISCOVERIES } = await import("/js/discoveries.js");
      const def = ALL_DISCOVERIES.find(d => d.id === "goldcomet");
      gf = { def, at: 0, planted: true, found: false, x: lm.x + W * 0.25, y: lm.y + H * 0.06, cue: 1, age: 400, radius: R * 0.6 };
      s.finds = [gf]; m = gf;
    } else m = make(obj === "meteor" ? "meteor" : "comet");
    // path in world coordinates as a function of frame f; camera path likewise
    const sp = 0.7 * W / 300;
    const P = {
      still: f => ({ x: lm.x - W * 0.34 + sp * f, y: lm.y + H * 0.10 - sp * 0.35 * f, cx: lm.x, cy: lm.y }),
      river: f => ({ x: lm.x + W * 0.35 + sp * f, y: lm.y + H * 0.10 - sp * 0.35 * f, cx: lm.x + sp * 1.9 * f, cy: lm.y + sp * 0.6 * f }),
      curve: f => { const th = -2.4 + f * 0.0105, rad = W * 0.28; return { x: lm.x + Math.cos(th) * rad, y: lm.y + H * 0.06 + Math.sin(th) * rad, cx: lm.x, cy: lm.y }; },
      orbit: f => { const th = -2.9 + f * 0.0135, rad = W * 0.30; return { x: lm.x + Math.cos(th) * rad, y: lm.y + Math.sin(th) * rad * 0.9, cx: lm.x, cy: lm.y }; }
    }[motion];
    window.__drive = f => {
      const p = P(f);
      if (gf && motion === "river") { p.cx = lm.x + sp * 0.5 * f; p.cy = lm.y + sp * 0.3 * f; }
      if (gf) { const th = -2.4 + f * 0.0105, rad = W * 0.28; const c = motion === "curve" ? { x: lm.x + Math.cos(th) * rad, y: lm.y + Math.sin(th) * rad } : { x: p.cx, y: p.cy }; p.cx = c.x; p.cy = c.y; }
      else { m.x = p.x; m.y = p.y; m.consumed = false; }
      s.camX = p.cx; s.camY = p.cy; s.playerX = p.cx; s.playerY = p.cy;
       bh.scene.draw(0, 1, true);
    };
    window.__m = m;
    window.__info = f => {
      const dpr = (bh.display && bh.display.dpr) || window.devicePixelRatio || 1, z = s.zoom || 1;
      const to = (x, y) => [(x - s.camX + s.viewW / 2) * z * dpr, (y - s.camY + s.viewH / 2) * z * dpr];
      const h = to(m.x, m.y), hole = to(s.playerX, s.playerY);
      return { f, sx: h[0], sy: h[1], hx: hole[0], hy: hole[1], wx: m.x, wy: m.y, cx: s.camX, cy: s.camY, z, dpr };
    };
  }, { obj, motion });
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
