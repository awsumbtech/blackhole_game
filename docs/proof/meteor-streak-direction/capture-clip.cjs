// Proof capture only (not part of the game or CI).
// node capture-clip.cjs <port> <outDir> [totalFrames=600] [every=10] [pin=1] [startDx=-14]
// pin=1 holds the player (and so the camera) still: screen motion equals world motion.
// pin=0 lets the river carry the player and camera, as in play.
// Serve the tree to test on <port> (a static server in the repo root). Steps one hot meteor through
// the Comet Current river and saves a 390x844 DPR2 screenshot every <every> frames, plus the meteor's
// world and screen position and the angle of the streak art actually drawn. compose-clip.py then adds
// the trail and the travel arrow on top of these screenshots (overlay on the proof only).
const fs = require("fs"), path = require("path");
const { chromium } = require(process.env.PLAYWRIGHT_CORE || "playwright-core");
const [port = "8765", out = "frames", total = "600", every = "10", pin = "1", startDx = "-14"] = process.argv.slice(2);
const PIN = pin === "1", DX = +startDx;
const TOTAL = +total, EVERY = +every;
const CHROME = process.env.CHROME_PATH;
(async () => {
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch({ executablePath: CHROME, args: ["--no-sandbox", "--disable-dev-shm-usage"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: "block" });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/?dev&debug`, { waitUntil: "load", timeout: 30000 });
  await page.waitForFunction(() => window.__bh && window.__bh.feeding && window.__bh.scene, { timeout: 20000 });
  const skip = page.locator("#btn-skip-intro");
  if (await skip.isVisible().catch(() => false)) await skip.click();
  await page.evaluate(() => { const sp = document.getElementById("splash"); if (sp) sp.style.display = "none"; window.__bh.display.resize(); });
  await page.evaluate(async (DXR) => {
    const { Theme } = await import("/js/core/Theme.js");
    const t0 = performance.now();
    while (performance.now() - t0 < 8000) { if (Theme.rocks && Theme.rocks.ready && Theme.comets && Theme.comets.ready) break; await new Promise(r => setTimeout(r, 40)); }
    const proto = CanvasRenderingContext2D.prototype, orig = proto.drawImage, bag = [];
    proto.drawImage = function (img) {
      if (img instanceof HTMLCanvasElement && img.width > 0 && img.height > 0) {
        const m = this.getTransform();
        if (img.width / img.height > 4) bag.push({ kind: "streak", ang: Math.atan2(m.b, m.a), x: m.e, y: m.f });
        else if (img.width === img.height && this.globalCompositeOperation === "lighter") bag.push({ kind: "heat", ang: Math.atan2(m.b, m.a), x: m.e, y: m.f });
      }
      return orig.apply(this, arguments);
    };
    window.__meteorDraws = bag;
    let a = 2026 >>> 0;
    Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const entities = await import("/js/entities.js"), bh = window.__bh, s = bh.state;
    s.paused = true;
    Object.assign(bh.dev.cfg, { galaxy: 2, biome: "Comet Current", tier: 2, depth: 1, zen: false, wisp: false });
    bh.dev.enter(); s.paused = true;
    bh.camera.updateScale(window.innerWidth, window.innerHeight, true);
    const t = document.getElementById("hint-toast"); if (t) t.classList.add("hidden");
    const lm = bh.worlds().landmarks[0];
    window.__lm = { x: lm.x, y: lm.y };
    s.playerX = lm.x; s.playerY = lm.y; s.camX = lm.x; s.camY = lm.y;
    const m = entities.createEntity(entities.typeById("meteor"), lm.x + s.radius * DXR, lm.y + s.radius * 3.4, 1);
    m.radius = s.radius * 1.45; m.mass = Math.PI * m.radius * m.radius * m.density;
    m.hot = 1; m.vx = 0; m.vy = 0.18; m.baseSpeed = 0.25; m.depthT = 1; m._spawnAlpha = 1;
    s.entities.push(m); window.__m = m;
  }, DX);
  const step = n => page.evaluate(async ([n, PIN]) => {
    const worlds = await import("/js/worlds.js"), entities = await import("/js/entities.js"), living = await import("/js/living-world.js"), disc = await import("/js/discoveries.js");
    const bh = window.__bh, s = bh.state, m = window.__m;
    for (let i = 0; i < n; i++) {
      m.vx = 0; m.vy = 0.18;
      living.updateLivingWorld(s, 1, 1); worlds.updateWorlds(s, 1, 1);
      entities.updateEntities(s.entities, s.bounds, 1); bh.feeding.update(1); disc.updateDiscoveries(s, 1, () => {});
      if (PIN) { s.playerX = window.__lm.x; s.playerY = window.__lm.y; }
      s.camX = s.playerX; s.camY = s.playerY;
      window.__meteorDraws.length = 0; bh.scene.draw(0, 1, true);
    }
    const dpr = (bh.display && bh.display.dpr) || window.devicePixelRatio || 1, z = s.zoom || 1;
    const hx = (m.x - s.camX + s.viewW / 2) * z * dpr, hy = (m.y - s.camY + s.viewH / 2) * z * dpr;
    let streak = null, bs = Infinity;
    for (const d of window.__meteorDraws) { if (d.kind !== "streak") continue; const dd = (d.x - hx) ** 2 + (d.y - hy) ** 2; if (dd < bs && dd < (14 * dpr) ** 2) { bs = dd; streak = d.ang; } }
    return { wx: m.x, wy: m.y, sx: hx, sy: hy, streak, consumed: !!(m.consumed || m.consuming) };
  }, [n, PIN]);
  await step(8);
  const meta = [];
  for (let f = 0; f * EVERY <= TOTAL; f++) {
    const info = await step(f === 0 ? 0 : EVERY);
    const file = `f${String(f).padStart(3, "0")}.png`;
    await page.screenshot({ path: path.join(out, file) });
    meta.push({ file, ...info });
    if (info.consumed) break;
  }
  fs.writeFileSync(path.join(out, "meta.json"), JSON.stringify(meta));
  await browser.close();
  console.log(`${out}: ${meta.length} frames`);
})().catch(e => { console.error(e); process.exit(1); });
