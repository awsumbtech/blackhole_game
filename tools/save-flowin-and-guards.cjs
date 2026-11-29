// v9.16.15 save flow-in and storage guards (F-20 + save.js parts of F-28).
// Verifies:
//   1. save() preserves mid-galaxy `run` during transitionPhase === "flowin"
//      (both via direct GalaxyFlow transition and across a real page reload),
//      while "flowout" / galaxyCredited still clears `run`.
//   2. exportCode() never throws on localStorage SecurityError / QuotaExceededError
//      and falls back to serializing live state in memory without overwriting
//      the stored journey during Zen mode or dev suspension.
//   3. writeBackup() never throws on QuotaExceededError / SecurityError and
//      returns { ok: true } on success or { ok: false, err } on error/suspended.
//   4. load() and parseCode() reject array JSON ("[]", "[1,2]") instead of
//      hydrating a bogus v1 save, while valid v1 and v9 saves still work.
//   5. Release metadata agrees for >= 9.16.15.
//
// Usage:
//   node tools/save-flowin-and-guards.cjs [port] [--out <path.json>]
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

function releaseGate() {
  const release = releaseAgrees("9.16.15");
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
  await page.waitForFunction(() => Boolean(window.__bh && window.__bh.state && window.__bh.galaxyFlow), null, { timeout: 15000 });
}

(async () => {
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ["--no-sandbox", "--disable-gpu"]
  });

  const errs = [];
  let context = null;
  try {
    // ── Check 1: Flow-in preserves run (live GalaxyFlow + real page reload) ──
    context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    let page = await context.newPage();
    page.on("pageerror", e => errs.push(`flowin:${e.message}`));
    await page.goto(URL, { waitUntil: "domcontentloaded" });
    await waitForBh(page);

    const flowin = await page.evaluate(async () => {
      const mod = await import("/js/save.js");
      const bh = window.__bh;
      const s = bh.state;

      // Enter play on Galaxy 1 cleanly and freeze the loop so flow phases don't tick past us.
      bh.screens.endIntro();
      bh.dev.frozen = true;
      s.mode = "ascension";
      s.galaxy = 1;
      s.galaxyCredited = false;
      s.transitioning = false;
      s.transitionPhase = "";

      // Step 1: GalaxyFlow.complete() enters "flowout" with galaxyCredited = true -> run must be null, galaxy = 2.
      bh.galaxyFlow.complete();
      const rawFlowout = JSON.parse(localStorage.getItem(mod.SAVE_STORAGE_KEY) || "null");

      // Step 2: Advance past FLOW_OUT (90) -> GalaxyFlow enters Galaxy 2 with transitionPhase = "flowin" and calls save().
      bh.galaxyFlow.update(95);
      const phaseAfterAdvance = s.transitionPhase;
      const transitioningAfterAdvance = s.transitioning;
      const creditedAfterAdvance = s.galaxyCredited;
      const rawImmediateFlowin = JSON.parse(localStorage.getItem(mod.SAVE_STORAGE_KEY) || "null");

      // Step 3: Accumulate real mid-flowin progress and call save() again while still in "flowin".
      const expectedMass = Math.round(s.mass + 275);
      s.mass = expectedMass;
      s.run.eaten = 11;
      s.run.time = 2.4;
      s.goalCount = 3;
      mod.save(s);
      const rawMidFlowin = JSON.parse(localStorage.getItem(mod.SAVE_STORAGE_KEY) || "null");

      return {
        flowoutGalaxy: rawFlowout && rawFlowout.galaxy,
        flowoutRunIsNull: rawFlowout ? rawFlowout.run === null : false,
        phaseAfterAdvance,
        transitioningAfterAdvance,
        creditedAfterAdvance,
        immediateFlowinHasRun: Boolean(rawImmediateFlowin && rawImmediateFlowin.run && rawImmediateFlowin.run.galaxy === 2),
        midFlowinRun: rawMidFlowin ? rawMidFlowin.run : null,
        expectedMass
      };
    });

    // Reload the real page and confirm Lifecycle.restore() resumes the flow-in run!
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitForBh(page);
    const afterReload = await page.evaluate(() => {
      const s = window.__bh.state;
      return {
        galaxy: s.galaxy,
        mass: s.mass,
        eaten: s.run ? s.run.eaten : null,
        time: s.run ? s.run.time : null,
        goalCount: s.goalCount
      };
    });

    const flowinOk = flowin.flowoutGalaxy === 2
      && flowin.flowoutRunIsNull === true
      && flowin.phaseAfterAdvance === "flowin"
      && flowin.transitioningAfterAdvance === true
      && flowin.creditedAfterAdvance === false
      && flowin.immediateFlowinHasRun === true
      && Boolean(flowin.midFlowinRun)
      && flowin.midFlowinRun.galaxy === 2
      && flowin.midFlowinRun.mass === flowin.expectedMass
      && flowin.midFlowinRun.eaten === 11
      && flowin.midFlowinRun.time === 2.4
      && flowin.midFlowinRun.goalCount === 3
      && afterReload.galaxy === 2
      && afterReload.mass >= flowin.expectedMass
      && afterReload.eaten >= 11
      && afterReload.time >= 2.4
      && afterReload.goalCount >= 3;

    // ── Check 2: Storage error guards for exportCode() and writeBackup() ──
    const storage = await page.evaluate(async () => {
      const mod = await import("/js/save.js");
      const s = window.__bh.state;
      s.mode = "ascension";
      s.galaxy = 4;
      s.bestGalaxy = 4;
      s.floorMass = 900;
      s.mass = 1234;
      s.transitioning = false;
      s.transitionPhase = "";
      s.galaxyCredited = false;
      if (!s.run) s.run = { time: 12, eaten: 9, bestCombo: 4, bigFish: 1, powerups: 0, bumps: 0, startBestCombo: 0 };
      else { s.run.eaten = 9; s.run.time = 12; }

      const origGet = Storage.prototype.getItem;
      const origSet = Storage.prototype.setItem;

      // 2a: getItem throws SecurityError -> exportCode (and state.exportSave) still returns a valid BHSAVE1 code with live state
      let getBlockedThrew = false, getBlockedParsed = null, stateExportOk = false;
      try {
        Storage.prototype.getItem = function () { throw new DOMException("Blocked", "SecurityError"); };
        const code = mod.exportCode(s);
        getBlockedParsed = mod.parseCode(code);
        const uiCode = s.exportSave();
        const uiParsed = mod.parseCode(uiCode);
        stateExportOk = Boolean(uiParsed && uiParsed.ok && uiParsed.data.galaxy === 4);
      } catch (e) {
        getBlockedThrew = e.name + ": " + e.message;
      } finally {
        Storage.prototype.getItem = origGet;
      }

      // 2b: setItem throws QuotaExceededError while storage has stale galaxy 1 -> exportCode returns live galaxy 4
      localStorage.setItem(mod.SAVE_STORAGE_KEY, JSON.stringify({ version: 9, galaxy: 1, bestGalaxy: 1 }));
      let setQuotaThrew = false, setQuotaParsed = null;
      try {
        Storage.prototype.setItem = function () { throw new DOMException("Quota exceeded", "QuotaExceededError"); };
        const code = mod.exportCode(s);
        setQuotaParsed = mod.parseCode(code);
      } catch (e) {
        setQuotaThrew = e.name + ": " + e.message;
      } finally {
        Storage.prototype.setItem = origSet;
      }

      // 2c: Both setItem and getItem throw SecurityError -> exportCode still succeeds from live state
      let bothBlockedThrew = false, bothBlockedParsed = null;
      try {
        Storage.prototype.getItem = function () { throw new DOMException("Blocked", "SecurityError"); };
        Storage.prototype.setItem = function () { throw new DOMException("Blocked", "SecurityError"); };
        const code = mod.exportCode(s);
        bothBlockedParsed = mod.parseCode(code);
      } catch (e) {
        bothBlockedThrew = e.name + ": " + e.message;
      } finally {
        Storage.prototype.getItem = origGet;
        Storage.prototype.setItem = origSet;
      }

      // 2d: Zen mode preserves pre-Zen Ascension save when storage works, and doesn't throw when getItem fails
      localStorage.setItem(mod.SAVE_STORAGE_KEY, JSON.stringify({ version: 9, galaxy: 6, bestGalaxy: 6, floorMass: 500 }));
      s.mode = "zen";
      s.galaxy = 1;
      const zenNormalCode = mod.exportCode(s);
      const zenNormalParsed = mod.parseCode(zenNormalCode);
      let zenBlockedThrew = false, zenBlockedCode = null;
      try {
        Storage.prototype.getItem = function () { throw new DOMException("Blocked", "SecurityError"); };
        zenBlockedCode = mod.exportCode(s);
      } catch (e) {
        zenBlockedThrew = e.name + ": " + e.message;
      } finally {
        Storage.prototype.getItem = origGet;
        s.mode = "ascension";
        s.galaxy = 4;
      }

      // 2e: writeBackup catches QuotaExceededError and returns { ok: false, err }
      const validJson = JSON.stringify({ version: 9, galaxy: 5, bestGalaxy: 5, floorMass: 700 });
      let writeQuotaThrew = false, writeQuotaRes = null;
      try {
        Storage.prototype.setItem = function () { throw new DOMException("Quota exceeded", "QuotaExceededError"); };
        writeQuotaRes = mod.writeBackup(validJson);
      } catch (e) {
        writeQuotaThrew = e.name + ": " + e.message;
      } finally {
        Storage.prototype.setItem = origSet;
      }

      // 2f: writeBackup catches SecurityError and returns { ok: false, err }
      let writeSecThrew = false, writeSecRes = null;
      try {
        Storage.prototype.setItem = function () { throw new DOMException("Blocked", "SecurityError"); };
        writeSecRes = mod.writeBackup(validJson);
      } catch (e) {
        writeSecThrew = e.name + ": " + e.message;
      } finally {
        Storage.prototype.setItem = origSet;
      }

      // 2g: writeBackup while suspended does not overwrite storage and returns { ok: false, err }
      localStorage.setItem(mod.SAVE_STORAGE_KEY, JSON.stringify({ version: 9, galaxy: 2, bestGalaxy: 2 }));
      mod.setSaveSuspended(true);
      const writeSuspRes = mod.writeBackup(validJson);
      const storedAfterSusp = JSON.parse(localStorage.getItem(mod.SAVE_STORAGE_KEY) || "null");
      mod.setSaveSuspended(false);

      // 2h: writeBackup succeeds on healthy storage and returns { ok: true }
      const writeOkRes = mod.writeBackup(validJson);
      const loadedAfterWrite = mod.load();

      return {
        getBlockedThrew,
        getBlockedOk: Boolean(getBlockedParsed && getBlockedParsed.ok && getBlockedParsed.data.galaxy === 4 && getBlockedParsed.data.run && getBlockedParsed.data.run.mass === 1234),
        stateExportOk,
        setQuotaThrew,
        setQuotaOk: Boolean(setQuotaParsed && setQuotaParsed.ok && setQuotaParsed.data.galaxy === 4 && setQuotaParsed.data.floorMass === 900),
        bothBlockedThrew,
        bothBlockedOk: Boolean(bothBlockedParsed && bothBlockedParsed.ok && bothBlockedParsed.data.galaxy === 4),
        zenNormalOk: Boolean(zenNormalParsed && zenNormalParsed.ok && zenNormalParsed.data.galaxy === 6),
        zenBlockedThrew,
        zenBlockedPrefix: typeof zenBlockedCode === "string" && zenBlockedCode.startsWith("BHSAVE1."),
        writeQuotaThrew,
        writeQuotaRes,
        writeSecThrew,
        writeSecRes,
        writeSuspRes,
        suspPreservedGalaxy: storedAfterSusp && storedAfterSusp.galaxy,
        writeOkRes,
        loadedAfterWriteGalaxy: loadedAfterWrite && loadedAfterWrite.galaxy
      };
    });

    const storageOk = storage.getBlockedThrew === false
      && storage.getBlockedOk === true
      && storage.stateExportOk === true
      && storage.setQuotaThrew === false
      && storage.setQuotaOk === true
      && storage.bothBlockedThrew === false
      && storage.bothBlockedOk === true
      && storage.zenNormalOk === true
      && storage.zenBlockedThrew === false
      && storage.zenBlockedPrefix === true
      && storage.writeQuotaThrew === false
      && Boolean(storage.writeQuotaRes && storage.writeQuotaRes.ok === false && typeof storage.writeQuotaRes.err === "string" && storage.writeQuotaRes.err.length > 0)
      && storage.writeSecThrew === false
      && Boolean(storage.writeSecRes && storage.writeSecRes.ok === false && typeof storage.writeSecRes.err === "string" && storage.writeSecRes.err.length > 0)
      && Boolean(storage.writeSuspRes && storage.writeSuspRes.ok === false)
      && storage.suspPreservedGalaxy === 2
      && Boolean(storage.writeOkRes && storage.writeOkRes.ok === true)
      && storage.loadedAfterWriteGalaxy === 5;

    await context.close();

    // ── Check 3: Array JSON rejected as a save (fresh boot + direct load/parseCode + valid migrations) ──
    context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await context.addInitScript(() => {
      if (!sessionStorage.getItem("__seeded_array_save")) {
        localStorage.setItem("blackhole_galaxy_v3", "[]");
        sessionStorage.setItem("__seeded_array_save", "1");
      }
    });
    page = await context.newPage();
    page.on("pageerror", e => errs.push(`array:${e.message}`));
    await page.goto(URL, { waitUntil: "domcontentloaded" });
    await waitForBh(page);

    const arraySave = await page.evaluate(async () => {
      const mod = await import("/js/save.js");
      const s = window.__bh.state;
      const bootScreen = s.screen;
      const bootV7Welcome = Boolean(s.v7Welcome);

      // Direct load() checks on array JSON and primitive JSON
      localStorage.setItem(mod.SAVE_STORAGE_KEY, "[]");
      const loadEmptyArr = mod.load();
      localStorage.setItem(mod.SAVE_STORAGE_KEY, "[1,2,3]");
      const loadNumArr = mod.load();
      localStorage.setItem(mod.SAVE_STORAGE_KEY, '[{"galaxy":3}]');
      const loadObjArr = mod.load();

      // Crafted backup code encoding "[]" with valid FNV checksum must be rejected by parseCode
      const fnv = str => {
        let h = 0x811c9dc5;
        for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
        return (h >>> 0).toString(16).padStart(8, "0");
      };
      const arrCode = "BHSAVE1." + btoa("[]") + "." + fnv("[]");
      const parseArr = mod.parseCode(arrCode);

      // Regression check: valid v1 object save still migrates cleanly
      localStorage.setItem(mod.SAVE_STORAGE_KEY, JSON.stringify({ galaxy: 3, stats: { galaxiesCleared: 2 }, stardust: 50 }));
      const loadV1 = mod.load();

      // Regression check: valid v9 object save still round-trips cleanly
      localStorage.setItem(mod.SAVE_STORAGE_KEY, JSON.stringify({ version: 9, galaxy: 4, bestGalaxy: 5, floorMass: 800, asc: { dm: 12, dmTotal: 12, collapses: 1, perks: { aw: true }, run: { cleared: 3, peakTier: 2, time: 90 } } }));
      const loadV9 = mod.load();

      return {
        bootScreen,
        bootV7Welcome,
        loadEmptyArrIsNull: loadEmptyArr === null,
        loadNumArrIsNull: loadNumArr === null,
        loadObjArrIsNull: loadObjArr === null,
        parseArrOk: parseArr.ok,
        v1Migrated: Boolean(loadV1 && loadV1.version === 9 && loadV1.galaxy === 3 && loadV1.v7Welcome === true && loadV1.asc && loadV1.asc.dm > 0),
        v9Loaded: Boolean(loadV9 && loadV9.version === 9 && loadV9.galaxy === 4 && loadV9.bestGalaxy === 5 && loadV9.asc && loadV9.asc.dm === 12)
      };
    });

    const arrayOk = arraySave.bootScreen === "intro"
      && arraySave.bootV7Welcome === false
      && arraySave.loadEmptyArrIsNull === true
      && arraySave.loadNumArrIsNull === true
      && arraySave.loadObjArrIsNull === true
      && arraySave.parseArrOk === false
      && arraySave.v1Migrated === true
      && arraySave.v9Loaded === true;

    const release = releaseGate();
    const ok = flowinOk && storageOk && arrayOk && release.ok && errs.length === 0;
    const report = {
      ok,
      flowin: { ok: flowinOk, ...flowin, afterReload },
      storage: { ok: storageOk, ...storage },
      arraySave: { ok: arrayOk, ...arraySave },
      release,
      errs
    };

    const jsonOut = JSON.stringify(report, null, 2);
    if (OUT_PATH) {
      fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
      fs.writeFileSync(OUT_PATH, jsonOut + "\n", "utf8");
    }
    console.log(jsonOut);
    process.exitCode = ok ? 0 : 1;
  } finally {
    if (context) await context.close().catch(() => {});
    await browser.close().catch(() => {});
  }
})();
