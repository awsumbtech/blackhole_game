#!/usr/bin/env node
// Pre-review gate: catches recurring Object-gate, variant-mask, procedural-art,
// manifest/SW, and repo-dirtying-test issues in <200 ms without a browser.
//
// Usage:
//   node tools/pre-review-gate.cjs [port] [--strict] [--no-fixtures]
//                                  [--root <dir>] [--baseline <file>]
//                                  [--out <file>] [--update-baseline] [file ...]
//
// Default CI behavior:
//   - Scans the repository against tools/pre-review-baseline.json.
//   - Reports all pre-existing baselined violations without failing CI.
//   - Fails (exit 1) on any NEW violation not in the baseline.
//   - Runs built-in fixture proofs in os.tmpdir() proving new violations fail.

const fs = require("fs");
const os = require("os");
const path = require("path");

class PreReviewGate {
  static REGEX_PREV_KEYWORDS = new Set([
    "return", "case", "throw", "typeof", "void", "delete",
    "in", "instanceof", "of", "new", "else", "do", "yield", "await"
  ]);

  static VARIANT_PATTERNS = [
    {
      label: "variant-bitmask",
      re: /\b(?:which|variant|kind|sprite|skin|style|look|bed|wisp|mote|hull|beam|core|nucleus|coma|tail|halo|field)\s*=\s*[^;\n]*&\s*(?:1|3|7|15|0x[0-9a-f]+)\b/i
    },
    {
      label: "variant-array-bitmask",
      re: /\b(?:ids|variants|sprites|roles|skins|beds|wisps|motes|hulls|beams|cores|names|list|pool)\s*\[\s*[^\]\n]*&\s*(?:1|3|7|15|0x[0-9a-f]+)\s*\]/i
    },
    {
      label: "seed-bitmask",
      re: /\b(?:seed|look)\s*&\s*(?:1|3|7)\b/
    },
    {
      label: "hardcoded-id-builder",
      re: /(?:["'][a-z]+(?:-[a-z]+)*-["']\s*\+\s*[^;\n]*(?:%\s*\d+|&\s*[137])|`[a-z]+(?:-[a-z]+)*-\$\{[^}]*(?:%\s*\d+|&\s*[137])[^}]*\}`)/i
    }
  ];

  static PROCEDURAL_CODE_PATTERNS = [
    ["createRadialGradient", /\bcreateRadialGradient\s*\(/],
    ["createLinearGradient", /\bcreateLinearGradient\s*\(/],
    ["ctx.filter", /\.filter\s*=/],
    ["ctx.stroke", /\.stroke\s*\(/],
    ["ctx.strokeRect", /\.strokeRect\s*\(/],
    ["ctx.fillRect", /\.fillRect\s*\(/],
    ["ctx.arc", /\.arc\s*\(/],
    ["ctx.ellipse", /\.ellipse\s*\(/]
  ];

  static PROCEDURAL_RAW_PATTERNS = [
    ["destination-in", /["'`]destination-(?:in|out)["'`]/],
    ["source-atop", /["'`]source-atop["'`]/],
    ["createElement(canvas)", /\bcreateElement\s*\(\s*["'`]canvas["'`]\s*\)/]
  ];

  static REPO_PATH_RE = /path\.(?:join|resolve)\s*\(\s*__dirname\s*,\s*["'`]\.\.["'`]|path\.(?:join|resolve)\s*\(\s*["'`](?:qa|docs|assets|js|css|tools|icons)["'`]|["'`](?:\.\/)?(?:qa|docs|assets|js|css|tools|icons)\/|["'`](?:index\.html|sw\.js|manifest\.json|README\.md|DESIGN\.md|CHANGELOG\.md)["'`]/;

  static SAFE_TMP_RE = /\bos\.tmpdir\s*\(|\btmpdir\s*\(|["'`]\/tmp\b|["'`]\/opt\/cursor\b/;

  constructor(options = {}) {
    this.root = path.resolve(options.root || path.resolve(__dirname, ".."));
    this.baselinePath = options.baselinePath
      ? path.resolve(options.baselinePath)
      : path.join(this.root, "tools", "pre-review-baseline.json");
    this.strict = !!options.strict;
  }

  /**
   * Lex JS source into two line-preserving views:
   *  - noComments: comments replaced by spaces, strings intact
   *  - code: comments, strings, template literals, and regex literals blanked
   */
  static strip(src) {
    const n = src.length;
    const noComments = [];
    const code = [];
    let i = 0;
    let prevSig = "";
    let prevWord = "";

    const pushBoth = (ch) => { noComments.push(ch); code.push(ch); };
    const pushSpace = (ch, keepInNoComments) => {
      const sp = ch === "\n" ? "\n" : " ";
      noComments.push(keepInNoComments ? ch : sp);
      code.push(sp);
    };

    const canStartRegex = () => {
      if (!prevSig) return true;
      if (/[(\[{,;:?!&|^~+\-*%<>=]/.test(prevSig)) return true;
      if (prevWord && PreReviewGate.REGEX_PREV_KEYWORDS.has(prevWord)) return true;
      return false;
    };

    while (i < n) {
      const ch = src[i];
      const next = src[i + 1];

      // Single-line comment
      if (ch === "/" && next === "/") {
        while (i < n && src[i] !== "\n") { pushSpace(src[i], false); i++; }
        continue;
      }

      // Block comment
      if (ch === "/" && next === "*") {
        pushSpace(src[i++], false);
        pushSpace(src[i++], false);
        while (i < n && !(src[i] === "*" && src[i + 1] === "/")) {
          pushSpace(src[i++], false);
        }
        if (i < n) { pushSpace(src[i++], false); pushSpace(src[i++], false); }
        continue;
      }

      // Single or double quoted string
      if (ch === "\"" || ch === "'") {
        const q = ch;
        noComments.push(ch);
        code.push("\"");
        i++;
        while (i < n && src[i] !== q) {
          if (src[i] === "\\" && i + 1 < n) {
            pushSpace(src[i++], true);
            pushSpace(src[i++], true);
          } else {
            pushSpace(src[i++], true);
          }
        }
        if (i < n) { noComments.push(src[i]); code.push("\""); i++; }
        prevSig = "\"";
        prevWord = "";
        continue;
      }

      // Template literal (including nested ${...} expressions)
      if (ch === "`") {
        noComments.push(ch);
        code.push("\"");
        i++;
        let exprDepth = 0;
        while (i < n) {
          const c = src[i];
          if (exprDepth === 0) {
            if (c === "\\" && i + 1 < n) {
              pushSpace(src[i++], true);
              pushSpace(src[i++], true);
            } else if (c === "`") {
              noComments.push(c);
              code.push("\"");
              i++;
              break;
            } else if (c === "$" && src[i + 1] === "{") {
              pushSpace(src[i++], true);
              pushSpace(src[i++], true);
              exprDepth = 1;
            } else {
              pushSpace(c, true);
              i++;
            }
          } else {
            if (c === "\"" || c === "'") {
              const sq = c;
              pushSpace(src[i++], true);
              while (i < n && src[i] !== sq) {
                if (src[i] === "\\" && i + 1 < n) { pushSpace(src[i++], true); pushSpace(src[i++], true); }
                else pushSpace(src[i++], true);
              }
              if (i < n) pushSpace(src[i++], true);
            } else if (c === "{") {
              exprDepth++;
              pushSpace(src[i++], true);
            } else if (c === "}") {
              exprDepth--;
              pushSpace(src[i++], true);
            } else {
              pushSpace(src[i++], true);
            }
          }
        }
        prevSig = "\"";
        prevWord = "";
        continue;
      }

      // Regex literal
      if (ch === "/" && canStartRegex()) {
        noComments.push(ch);
        code.push(" ");
        i++;
        let inClass = false;
        while (i < n && src[i] !== "\n") {
          const c = src[i];
          if (c === "\\" && i + 1 < n) {
            pushSpace(src[i++], true);
            pushSpace(src[i++], true);
            continue;
          }
          if (c === "[") inClass = true;
          else if (c === "]") inClass = false;
          else if (c === "/" && !inClass) {
            pushSpace(src[i++], true);
            while (i < n && /[a-z]/i.test(src[i])) pushSpace(src[i++], true);
            break;
          }
          pushSpace(src[i++], true);
        }
        prevSig = "/";
        prevWord = "";
        continue;
      }

      // Regular code character
      if (/[A-Za-z0-9_$]/.test(ch)) {
        let word = "";
        while (i < n && /[A-Za-z0-9_$]/.test(src[i])) {
          word += src[i];
          pushBoth(src[i++]);
        }
        prevSig = "id";
        prevWord = word;
        continue;
      }

      if (!/\s/.test(ch)) {
        prevSig = ch;
        prevWord = "";
      }
      pushBoth(ch);
      i++;
    }

    return { noComments: noComments.join(""), code: code.join("") };
  }

  /** Split a comma-separated declarator list at depth 0, returning [{ name, rhs }]. */
  static parseDeclarators(listStr) {
    const parts = [];
    let cur = "";
    let dBrace = 0, dParen = 0, dBrack = 0;
    for (let i = 0; i < listStr.length; i++) {
      const ch = listStr[i];
      if (ch === "{") dBrace++;
      else if (ch === "}") dBrace = Math.max(0, dBrace - 1);
      else if (ch === "(") dParen++;
      else if (ch === ")") dParen = Math.max(0, dParen - 1);
      else if (ch === "[") dBrack++;
      else if (ch === "]") dBrack = Math.max(0, dBrack - 1);
      else if (ch === "," && dBrace === 0 && dParen === 0 && dBrack === 0) {
        parts.push(cur.trim());
        cur = "";
        continue;
      } else if (ch === ";" && dBrace === 0 && dParen === 0 && dBrack === 0) {
        break;
      }
      cur += ch;
    }
    if (cur.trim()) parts.push(cur.trim());

    const out = [];
    for (const part of parts) {
      const m = part.match(/^([A-Za-z_$][\w$]*)(?:\s*=\s*([\s\S]*))?$/);
      if (m) out.push({ name: m[1], rhs: (m[2] || "").trim() });
    }
    return out;
  }

  static isFunctionRhs(rhs) {
    return /^(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/.test(rhs)
      || /^(?:async\s*)?function\b/.test(rhs);
  }

  static isMutableContainerRhs(rhs) {
    if (!rhs || /^Object\.freeze\s*\(/.test(rhs)) return false;
    return /^new\s+(?:Map|Set|WeakMap|WeakSet|(?:Int|Uint|Float|BigInt|BigUint)\d+(?:Clamped)?Array)\b/.test(rhs)
      || /^[\[{]/.test(rhs);
  }

  static walkFiles(dir, out = []) {
    if (!fs.existsSync(dir)) return out;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, ent.name);
      if (ent.isDirectory()) PreReviewGate.walkFiles(p, out);
      else out.push(p);
    }
    return out;
  }

  static relPosix(root, absPath) {
    return path.relative(root, absPath).split(path.sep).join("/");
  }

  /** Category 1, 2, 3: Object-gate, variant masks, and procedural canvas art on js/core/*.js. */
  checkCoreFile(rel) {
    const base = path.basename(rel);
    if (base === "index.js") return [];
    const abs = path.join(this.root, rel);
    if (!fs.existsSync(abs)) return [];

    const src = fs.readFileSync(abs, "utf8");
    const { noComments, code } = PreReviewGate.strip(src);
    const codeLines = code.split("\n");
    const rawLines = noComments.split("\n");
    const violations = [];
    const seenKeys = new Set();

    const add = (rule, id, line, detail) => {
      const key = `${rule}|${rel}|${id}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      violations.push({ key, rule, file: rel, line, detail });
    };

    let dBrace = 0, dParen = 0, dBrack = 0;
    const exportClasses = [];

    for (let i = 0; i < codeLines.length; i++) {
      const lineNo = i + 1;
      const t = codeLines[i].trim();
      const atTop = dBrace === 0 && dParen === 0 && dBrack === 0;

      if (atTop && t && !/^import\b/.test(t) && !/^\}\s*from\b/.test(t) && t !== "}" && t !== "};" && t !== ";") {
        let m;
        if ((m = t.match(/^export\s+class\s+([A-Za-z_$][\w$]*)/))) {
          const name = m[1];
          exportClasses.push({ name, line: lineNo });
          if (name + ".js" !== base) {
            add("core/class-name", name, lineNo, `exported class ${name} does not match filename ${base}`);
          }
        } else if ((m = t.match(/^class\s+([A-Za-z_$][\w$]*)/))) {
          add("core/extra-class", m[1], lineNo, `unexported top-level class ${m[1]}`);
        } else if ((m = t.match(/^(export\s+)?(let|var)\s+([\s\S]+)/))) {
          const isExp = !!m[1];
          const decls = PreReviewGate.parseDeclarators(m[3]);
          for (const d of decls) {
            add("core/loose-let", d.name, lineNo, `module-level ${m[2]} ${d.name}`);
            if (isExp) add("core/non-class-export", d.name, lineNo, `non-class export ${d.name}`);
          }
        } else if ((m = t.match(/^(export\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/))) {
          const isExp = !!m[1];
          add("core/loose-fn", m[2], lineNo, `loose module-level function ${m[2]}`);
          if (isExp) add("core/non-class-export", m[2], lineNo, `non-class export function ${m[2]}`);
        } else if (/^export\s+default\b/.test(t)) {
          add("core/non-class-export", "default", lineNo, "default export in js/core");
        } else if ((m = t.match(/^export\s*\{([^}]+)\}/))) {
          const specs = m[1].split(",").map(s => s.trim()).filter(Boolean);
          for (const s of specs) {
            const parts = s.split(/\s+as\s+/);
            const expName = (parts[1] || parts[0]).trim();
            if (expName) add("core/non-class-export", expName, lineNo, `non-class re-export ${expName}`);
          }
        } else if ((m = t.match(/^export\s+const\s+([\s\S]+)/))) {
          const decls = PreReviewGate.parseDeclarators(m[1]);
          for (const d of decls) {
            add("core/non-class-export", d.name, lineNo, `non-class export const ${d.name}`);
            if (PreReviewGate.isFunctionRhs(d.rhs)) {
              add("core/loose-fn", d.name, lineNo, `exported top-level arrow function ${d.name}`);
            }
          }
        } else if ((m = t.match(/^const\s+([\s\S]+)/))) {
          const decls = PreReviewGate.parseDeclarators(m[1]);
          for (const d of decls) {
            if (PreReviewGate.isFunctionRhs(d.rhs)) {
              add("core/loose-fn", d.name, lineNo, `loose module-level arrow function ${d.name}`);
            } else if (PreReviewGate.isMutableContainerRhs(d.rhs)) {
              add("core/loose-mutable", d.name, lineNo, `module-level mutable container const ${d.name} (move onto class static)`);
            } else {
              add("core/loose-const", d.name, lineNo, `loose module-level const ${d.name} (move onto class static)`);
            }
          }
        }
      }

      for (const ch of codeLines[i]) {
        if (ch === "{") dBrace++;
        else if (ch === "}") dBrace = Math.max(0, dBrace - 1);
        else if (ch === "(") dParen++;
        else if (ch === ")") dParen = Math.max(0, dParen - 1);
        else if (ch === "[") dBrack++;
        else if (ch === "]") dBrack = Math.max(0, dBrack - 1);
      }
    }

    if (exportClasses.length !== 1) {
      add(
        "core/class-count",
        `count=${exportClasses.length}`,
        1,
        `expected exactly 1 export class in ${base}, found ${exportClasses.length}`
      );
    }

    // Category 2: Hard-coded variant masks / sprite-ID modulo builders
    for (let i = 0; i < rawLines.length; i++) {
      const rawLine = rawLines[i];
      for (const { label, re } of PreReviewGate.VARIANT_PATTERNS) {
        const m = rawLine.match(re);
        if (m) {
          const norm = m[0].replace(/\s+/g, " ").trim();
          add("core/variant-mask", `${label}:${norm}`, i + 1, `hard-coded variant mask (${label}): ${norm}`);
        }
      }
    }

    // Category 3: Procedural canvas draw primitives in js/core/*.js
    for (const [kind, re] of PreReviewGate.PROCEDURAL_CODE_PATTERNS) {
      for (let i = 0; i < codeLines.length; i++) {
        if (re.test(codeLines[i])) {
          add("core/procedural-canvas", kind, i + 1, `procedural canvas primitive ${kind} in js/core`);
          break;
        }
      }
    }
    for (const [kind, re] of PreReviewGate.PROCEDURAL_RAW_PATTERNS) {
      for (let i = 0; i < rawLines.length; i++) {
        if (re.test(rawLines[i])) {
          add("core/procedural-canvas", kind, i + 1, `procedural canvas primitive ${kind} in js/core`);
          break;
        }
      }
    }

    return violations;
  }

  /** Category 4: Detect tools/*.cjs scripts that unconditionally write into the repo. */
  checkToolFile(rel) {
    const abs = path.join(this.root, rel);
    if (!fs.existsSync(abs)) return [];
    const src = fs.readFileSync(abs, "utf8");
    const { noComments, code } = PreReviewGate.strip(src);
    const rawLines = noComments.split("\n");
    const codeLines = code.split("\n");

    // 1. Collect CLI-flag identifiers (matching LHS on stripped code, RHS on noComments)
    const cliFlags = new Set();
    for (let i = 0; i < codeLines.length; i++) {
      const cl = codeLines[i];
      const rl = rawLines[i];
      const lhs = cl.match(/^\s*(?:(?:const|let|var|static)\s+|this\.)([A-Za-z_$][\w$]*)\s*=/);
      if (!lhs) continue;
      if (/(?:process\.argv|argv|args)\s*\.\s*includes\s*\(\s*["'`]--/.test(rl)) {
        cliFlags.add(lhs[1]);
      } else if (/["'`]--[a-z0-9-]+["'`]/i.test(rl) && /\b(includes|has|indexOf|match|test|flag|opt|arg)\b/i.test(rl)) {
        cliFlags.add(lhs[1]);
      }
    }

    // 2. Collect variables holding repo-internal paths (with transitive propagation)
    const repoVars = new Set();
    const assignments = [];
    for (let i = 0; i < codeLines.length; i++) {
      const cl = codeLines[i];
      const lhs = cl.match(/^\s*(?:(?:const|let|var|static)\s+|this\.)([A-Za-z_$][\w$]*)\s*=/);
      if (!lhs) continue;
      // Combine up to 3 lines for multi-line ternary/fallback initializers
      let expr = rawLines[i].slice(lhs[0].length);
      if (!/[;}\]]\s*$/.test(cl.trim()) && i + 1 < rawLines.length) {
        expr += " " + rawLines[i + 1];
        if (!/[;}\]]\s*$/.test(codeLines[i + 1].trim()) && i + 2 < rawLines.length) {
          expr += " " + rawLines[i + 2];
        }
      }
      const semi = expr.indexOf(";");
      assignments.push({ name: lhs[1], rhs: semi >= 0 ? expr.slice(0, semi) : expr });
    }
    let changed = true;
    while (changed) {
      changed = false;
      for (const { name, rhs } of assignments) {
        if (repoVars.has(name)) continue;
        if (PreReviewGate.SAFE_TMP_RE.test(rhs)) continue;
        if (PreReviewGate.REPO_PATH_RE.test(rhs)) {
          repoVars.add(name);
          changed = true;
          continue;
        }
        for (const rv of repoVars) {
          const refRe = new RegExp(`(?:path\\.(?:join|resolve)\\s*\\(\\s*${rv}\\b|\\$\\{\\s*${rv}\\s*\\}|^\\s*${rv}\\s*\\+)`);
          if (refRe.test(rhs)) {
            repoVars.add(name);
            changed = true;
            break;
          }
        }
      }
    }

    // 3. Collect thin wrapper functions that write to their parameter (e.g. function mkdir(p) { fs.mkdirSync(p, ...); })
    const writeWrappers = new Set();
    for (let i = 0; i < codeLines.length; i++) {
      const cl = codeLines[i];
      const m = cl.match(/^\s*function\s+([A-Za-z_$][\w$]*)\s*\(\s*([A-Za-z_$][\w$]*)[,)]/);
      if (m && new RegExp(`fs\\.(?:mkdirSync|writeFileSync|appendFileSync|writeFile)\\s*\\(\\s*${m[2]}\\b`).test(cl)) {
        writeWrappers.add(m[1]);
      }
    }

    const condHasCliGuard = (cond) => {
      if (/(?:process\.argv|argv|args)\s*\.\s*includes\s*\(\s*["'`]--/.test(cond)) return true;
      if (/\b(?:options|opts)\.(?:write|shots|golden|updateBaseline|out|outPath)\b/.test(cond)) return true;
      for (const flag of cliFlags) {
        if (new RegExp(`\\b${flag}\\b`).test(cond)) return true;
      }
      return false;
    };

    // 4. First pass: track function/method boundaries & guarded blocks to see which functions are only called under a CLI flag
    const functions = []; // { name, startLine, endLine, calls }
    const blockStack = []; // { braceDepth, cliGuarded, fnIndex }
    let depth = 0;
    const lineGuarded = new Array(rawLines.length).fill(false);
    const lineFn = new Array(rawLines.length).fill(-1);

    for (let i = 0; i < rawLines.length; i++) {
      const raw = rawLines[i];
      const cl = codeLines[i];
      const ct = cl.trim();

      const currentlyGuarded = blockStack.some(b => b.cliGuarded);
      const currentFn = (() => {
        for (let k = blockStack.length - 1; k >= 0; k--) {
          if (blockStack[k].fnIndex >= 0) return blockStack[k].fnIndex;
        }
        return -1;
      })();

      // Check inline single-line `if (FLAG) ...` (both braced on same line and unbraced)
      let inlineGuard = false;
      const ifMatch = ct.match(/^if\s*\(([^)]+)\)\s*(.*)$/);
      const rawIfMatch = raw.trim().match(/^if\s*\(([^)]+)\)\s*(.*)$/);
      const ifCond = rawIfMatch ? rawIfMatch[1] : (ifMatch ? ifMatch[1] : "");
      if (ifMatch && condHasCliGuard(ifCond)) {
        const rest = ifMatch[2].trim();
        if (rest && rest !== "{") inlineGuard = true;
      }

      lineGuarded[i] = currentlyGuarded || inlineGuard;
      lineFn[i] = currentFn;

      // Track opening of function/method or CLI-guarded if-block on this line
      let opensGuard = false;
      if (ifMatch && condHasCliGuard(ifCond) && cl.includes("{")) {
        opensGuard = true;
      }
      let openedFn = -1;
      const fnMatch = cl.match(/^\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/)
        || cl.match(/^\s*(?:static\s+)?(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/);
      if (fnMatch && !["if", "for", "while", "switch", "catch", "constructor"].includes(fnMatch[1]) && cl.includes("{")) {
        openedFn = functions.length;
        functions.push({ name: fnMatch[1], startLine: i + 1, endLine: rawLines.length, calls: [] });
      }

      for (const ch of cl) {
        if (ch === "{") {
          depth++;
          blockStack.push({
            braceDepth: depth,
            cliGuarded: opensGuard,
            fnIndex: openedFn
          });
          opensGuard = false;
          openedFn = -1;
        } else if (ch === "}") {
          while (blockStack.length && blockStack[blockStack.length - 1].braceDepth >= depth) {
            const popped = blockStack.pop();
            if (popped.fnIndex >= 0) functions[popped.fnIndex].endLine = i + 1;
          }
          depth = Math.max(0, depth - 1);
        }
      }
    }

    // Record call sites for each discovered function/method (pre-compile regexes once)
    const fnCallRes = functions.map(fn => new RegExp(`(?:\\bthis\\.|\\b[A-Za-z_$][\\w$]*\\.|(?<![A-Za-z0-9_$.]))${fn.name}\\s*\\(`));
    for (let i = 0; i < codeLines.length; i++) {
      const cl = codeLines[i];
      if (!cl.includes("(")) continue;
      for (let fi = 0; fi < functions.length; fi++) {
        if (i + 1 === functions[fi].startLine) continue;
        if (fnCallRes[fi].test(cl)) {
          functions[fi].calls.push({ line: i + 1, guarded: lineGuarded[i], callerFn: lineFn[i] });
        }
      }
    }

    const isFnGuarded = (fi, seen = new Set()) => {
      if (fi < 0 || seen.has(fi)) return false;
      const nextSeen = new Set(seen);
      nextSeen.add(fi);
      const fn = functions[fi];
      if (!fn || fn.calls.length === 0) return false;
      return fn.calls.every(c => c.guarded || isFnGuarded(c.callerFn, nextSeen));
    };

    const targetIsRepoPath = (argExpr) => {
      if (!argExpr || PreReviewGate.SAFE_TMP_RE.test(argExpr)) return false;
      if (PreReviewGate.REPO_PATH_RE.test(argExpr)) return true;
      for (const rv of repoVars) {
        if (new RegExp(`\\b${rv}\\b`).test(argExpr)) return true;
      }
      return false;
    };

    // 5. Inspect every real filesystem write call (matching in codeLines so string literals are ignored)
    const violations = [];
    const seenKeys = new Set();
    const add = (op, target, line) => {
      const normTarget = target.replace(/\s+/g, " ").trim();
      const key = `tools/repo-write|${rel}|${op}:${normTarget}`;
      if (seenKeys.has(key)) return;
      seenKeys.add(key);
      violations.push({
        key,
        rule: "tools/repo-write",
        file: rel,
        line,
        detail: `unconditional ${op}(${normTarget}) writes into repository without a CLI flag`
      });
    };

    const fsWriteRe = /\bfs(?:\.promises)?\.(writeFileSync|appendFileSync|writeFile|mkdirSync|mkdir|copyFileSync|renameSync|rmSync|unlinkSync|createWriteStream)\s*\(/g;
    const shotRe = /\.screenshot\s*\(\s*\{[^}]*\bpath\s*:/g;

    for (let i = 0; i < codeLines.length; i++) {
      const cl = codeLines[i];
      const rl = rawLines[i];
      const guarded = lineGuarded[i] || isFnGuarded(lineFn[i]);
      if (guarded) continue;

      fsWriteRe.lastIndex = 0;
      let m;
      while ((m = fsWriteRe.exec(cl))) {
        const op = m[1];
        const argSlice = rl.slice(m.index + m[0].length);
        const args = PreReviewGate.splitArgs(argSlice);
        const target = (op === "copyFileSync" || op === "renameSync") ? (args[1] || "") : (args[0] || "");
        if (targetIsRepoPath(target)) add(op, target, i + 1);
      }

      shotRe.lastIndex = 0;
      while ((m = shotRe.exec(cl))) {
        const valSlice = rl.slice(m.index + m[0].length);
        const target = (PreReviewGate.splitArgs(valSlice)[0] || "").replace(/\}\s*$/, "").trim();
        if (targetIsRepoPath(target)) add("screenshot", target, i + 1);
      }

      for (const w of writeWrappers) {
        const wRe = new RegExp(`(?<!function\\s+)\\b${w}\\s*\\(`, "g");
        while ((m = wRe.exec(cl))) {
          const argSlice = rl.slice(m.index + m[0].length);
          const target = (PreReviewGate.splitArgs(argSlice)[0] || "").trim();
          if (targetIsRepoPath(target)) add(w, target, i + 1);
        }
      }
    }

    return violations;
  }

  static splitArgs(str) {
    const out = [];
    let cur = "", dp = 0, db = 0, dk = 0;
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      if (ch === "(") dp++;
      else if (ch === ")") { if (dp === 0) break; dp--; }
      else if (ch === "{") db++;
      else if (ch === "}") db = Math.max(0, db - 1);
      else if (ch === "[") dk++;
      else if (ch === "]") dk = Math.max(0, dk - 1);
      else if (ch === "," && dp === 0 && db === 0 && dk === 0) {
        out.push(cur.trim());
        cur = "";
        continue;
      }
      cur += ch;
    }
    if (cur.trim()) out.push(cur.trim());
    return out;
  }

  /** Category 5: Release version & sw.js ASSETS integrity. */
  checkVersionAndSw() {
    const violations = [];
    const gamePath = path.join(this.root, "js", "game.js");
    const swPath = path.join(this.root, "sw.js");
    if (!fs.existsSync(gamePath) || !fs.existsSync(swPath)) return violations;

    const game = fs.readFileSync(gamePath, "utf8");
    const sw = fs.readFileSync(swPath, "utf8");
    const ver = (game.match(/const\s+VERSION\s*=\s*"([^"]+)"/) || [])[1] || "";
    const cache = (sw.match(/const\s+CACHE_NAME\s*=\s*"([^"]+)"/) || [])[1] || "";

    if (!ver || cache !== `blackhole-v${ver}`) {
      violations.push({
        key: "sw/version-mismatch|sw.js|CACHE_NAME",
        rule: "sw/version-mismatch",
        file: "sw.js",
        line: 5,
        detail: `js/game.js VERSION (${ver}) does not match sw.js CACHE_NAME (${cache})`
      });
    }

    const designPath = path.join(this.root, "DESIGN.md");
    if (fs.existsSync(designPath)) {
      const design = fs.readFileSync(designPath, "utf8");
      const header = design.slice(0, design.indexOf("## 1.") > 0 ? design.indexOf("## 1.") : 900);
      const dVer = (header.match(/Current version:\s+\*\*v([0-9.]+)\*\*/) || [])[1] || "";
      const dCache = (header.match(/CACHE_NAME = "(blackhole-v[^"]+)"/) || [])[1] || "";
      if (ver && (dVer !== ver || dCache !== `blackhole-v${ver}`)) {
        violations.push({
          key: "sw/version-mismatch|DESIGN.md|header",
          rule: "sw/version-mismatch",
          file: "DESIGN.md",
          line: 33,
          detail: `DESIGN.md header (${dVer} / ${dCache}) does not match VERSION (${ver})`
        });
      }
    }

    const readmePath = path.join(this.root, "README.md");
    if (fs.existsSync(readmePath)) {
      const readmeTop = fs.readFileSync(readmePath, "utf8").slice(0, 400);
      const rVer = (readmeTop.match(/\*\*v([0-9.]+)\*\*/) || [])[1] || "";
      if (ver && rVer !== ver) {
        violations.push({
          key: "sw/version-mismatch|README.md|header",
          rule: "sw/version-mismatch",
          file: "README.md",
          line: 3,
          detail: `README.md version (${rVer}) does not match VERSION (${ver})`
        });
      }
    }

    const block = (sw.match(/const\s+ASSETS\s*=\s*\[([\s\S]*?)\];/) || [])[1] || "";
    const listed = [...block.matchAll(/"([^"]+)"/g)].map(m => m[1]);
    const listedSet = new Set(listed);

    for (const entry of listed) {
      const rel = entry.replace(/^\.\//, "") || "index.html";
      if (!fs.existsSync(path.join(this.root, rel))) {
        violations.push({
          key: `sw/missing-asset|sw.js|${entry}`,
          rule: "sw/missing-asset",
          file: "sw.js",
          line: 6,
          detail: `sw.js ASSETS entry missing on disk: ${entry}`
        });
      }
    }

    const jsDir = path.join(this.root, "js");
    if (fs.existsSync(jsDir)) {
      for (const abs of PreReviewGate.walkFiles(jsDir).filter(f => f.endsWith(".js")).sort()) {
        const rel = "./" + PreReviewGate.relPosix(this.root, abs);
        if (!listedSet.has(rel)) {
          violations.push({
            key: `sw/unlisted-js|sw.js|${rel}`,
            rule: "sw/unlisted-js",
            file: "sw.js",
            line: 6,
            detail: `JS file on disk is missing from sw.js ASSETS: ${rel}`
          });
        }
      }
    }

    return violations;
  }

  /** Category 6: Asset manifest & index JSON integrity. */
  checkManifests() {
    const violations = [];
    const assetsDir = path.join(this.root, "assets");
    if (!fs.existsSync(assetsDir)) return violations;

    const manifests = PreReviewGate.walkFiles(assetsDir)
      .filter(f => /(?:index|manifest)\.json$/.test(path.basename(f)))
      .sort();

    for (const abs of manifests) {
      const rel = PreReviewGate.relPosix(this.root, abs);
      const dir = path.dirname(abs);
      let data;
      try {
        data = JSON.parse(fs.readFileSync(abs, "utf8"));
      } catch (e) {
        violations.push({
          key: `manifest/invalid-json|${rel}|parse`,
          rule: "manifest/invalid-json",
          file: rel,
          line: 1,
          detail: `invalid JSON: ${e.message}`
        });
        continue;
      }

      for (const s of (data.sprites || [])) {
        if (s.file && !fs.existsSync(path.join(dir, s.file))) {
          violations.push({
            key: `manifest/missing-file|${rel}|${s.file}`,
            rule: "manifest/missing-file",
            file: rel,
            line: 1,
            detail: `missing sprite file: ${s.file}`
          });
        }
      }
      for (const l of (data.layers || [])) {
        if (l.file && !fs.existsSync(path.join(dir, l.file))) {
          violations.push({
            key: `manifest/missing-file|${rel}|${l.file}`,
            rule: "manifest/missing-file",
            file: rel,
            line: 1,
            detail: `missing layer file: ${l.file}`
          });
        }
      }
      for (const t of (data.types || [])) {
        if (t.manifest && !fs.existsSync(path.join(dir, t.manifest))) {
          violations.push({
            key: `manifest/missing-file|${rel}|${t.manifest}`,
            rule: "manifest/missing-file",
            file: rel,
            line: 1,
            detail: `missing nested manifest: ${t.manifest}`
          });
        }
      }
      for (const c of (data.classes || [])) {
        if (!c.class) continue;
        for (const ext of [".webp", ".json"]) {
          const fname = c.class + ext;
          if (!fs.existsSync(path.join(dir, fname))) {
            violations.push({
              key: `manifest/missing-file|${rel}|${fname}`,
              rule: "manifest/missing-file",
              file: rel,
              line: 1,
              detail: `missing ship class asset: ${fname}`
            });
          }
        }
      }
    }

    return violations;
  }

  loadBaseline() {
    if (!fs.existsSync(this.baselinePath)) return new Set();
    const raw = JSON.parse(fs.readFileSync(this.baselinePath, "utf8"));
    return new Set(Array.isArray(raw.violations) ? raw.violations : []);
  }

  /** Run all checks (or targeted files) and split results into baselined vs new. */
  scan(targets = []) {
    const t0 = Date.now();
    const coreDir = path.join(this.root, "js", "core");
    const toolsDir = path.join(this.root, "tools");

    const coreFiles = targets.length
      ? targets.filter(f => f.startsWith("js/core/") && f.endsWith(".js"))
      : (fs.existsSync(coreDir)
        ? fs.readdirSync(coreDir).filter(f => f.endsWith(".js")).sort().map(f => "js/core/" + f)
        : []);

    const toolFiles = targets.length
      ? targets.filter(f => f.startsWith("tools/") && /\.[cm]?js$/.test(f))
      : (fs.existsSync(toolsDir)
        ? PreReviewGate.walkFiles(toolsDir)
          .filter(f => /\.[cm]?js$/.test(f))
          .map(f => PreReviewGate.relPosix(this.root, f))
          .sort()
        : []);

    const allViolations = [
      ...coreFiles.flatMap(f => this.checkCoreFile(f)),
      ...toolFiles.flatMap(f => this.checkToolFile(f)),
      ...(targets.length ? [] : this.checkVersionAndSw()),
      ...(targets.length ? [] : this.checkManifests())
    ];

    const baseline = this.loadBaseline();
    const baselined = [];
    const newViolations = [];
    const foundKeys = new Set();

    for (const v of allViolations) {
      foundKeys.add(v.key);
      if (baseline.has(v.key)) baselined.push(v);
      else newViolations.push(v);
    }

    const resolvedFromBaseline = targets.length
      ? []
      : [...baseline].filter(k => !foundKeys.has(k)).sort();

    const failing = this.strict ? allViolations : newViolations;
    const countsByRule = {};
    for (const v of allViolations) {
      countsByRule[v.rule] = (countsByRule[v.rule] || 0) + 1;
    }

    return {
      ok: failing.length === 0,
      strict: this.strict,
      elapsedMs: Date.now() - t0,
      checked: {
        coreFiles: coreFiles.length,
        toolFiles: toolFiles.length
      },
      summary: {
        totalViolations: allViolations.length,
        baselinedCount: baselined.length,
        newCount: newViolations.length,
        resolvedFromBaselineCount: resolvedFromBaseline.length,
        countsByRule
      },
      newViolations,
      baselined,
      resolvedFromBaseline
    };
  }

  /** Build a minimal clean synthetic repo in tmpDir for fixture proofs. */
  static makeFixtureRepo(tmpDir, files, baselineKeys = []) {
    const write = (rel, text) => {
      const tmpFile = path.join(tmpDir, rel);
      fs.mkdirSync(path.dirname(tmpFile), { recursive: true });
      fs.writeFileSync(tmpFile, text);
    };
    const coreAssets = Object.keys(files)
      .filter(f => f.startsWith("js/") && f.endsWith(".js"))
      .map(f => `  "./${f}",`)
      .join("\n");

    write("index.html", "<!doctype html><title>fixture</title>\n");
    write("js/game.js", 'const VERSION = "9.16.17";\n');
    write("sw.js", `const CACHE_NAME = "blackhole-v9.16.17";\nconst ASSETS = [\n  "./index.html",\n  "./js/game.js",\n${coreAssets}\n];\n`);
    write("README.md", "# Fixture\n\n**v9.16.17** · test fixture\n");
    write("DESIGN.md", 'Current version: **v9.16.17** (`CACHE_NAME = "blackhole-v9.16.17"`)\n## 1. Purpose\n');
    write("assets/rocks/pebble-1.png", "PNG");
    write("assets/rocks/index.json", JSON.stringify({
      kind: "rocks",
      version: 1,
      sprites: [{ id: "pebble-1", role: "pebble", file: "pebble-1.png", w: 64, h: 64 }]
    }, null, 2));
    write("tools/pre-review-baseline.json", JSON.stringify({
      version: 1,
      violations: baselineKeys
    }, null, 2));

    for (const [rel, text] of Object.entries(files)) {
      write(rel, text);
    }
  }

  /** Prove with isolated temp fixtures that pre-existing baselined violations pass while new ones fail. */
  static runFixtures() {
    const t0 = Date.now();
    const cases = [
      {
        name: "clean-core-and-guarded-tool-pass",
        expectOk: true,
        expectRules: [],
        expectBaselined: 0,
        baseline: [],
        files: {
          "js/core/CleanOwner.js": [
            "export class CleanOwner {",
            "  static SPEED = 1.5;",
            "  static pick(ids, i) { return ids[i % ids.length]; }",
            "  constructor(state) { this.state = state; }",
            "}"
          ].join("\n"),
          "tools/clean-tool.cjs": [
            'const fs = require("fs");',
            'const path = require("path");',
            'const WRITE = process.argv.includes("--write");',
            'const OUT = path.join(__dirname, "..", "qa", "v9.7", "out.json");',
            'if (WRITE) { fs.writeFileSync(OUT, "{}"); }'
          ].join("\n")
        }
      },
      {
        name: "baselined-violation-reported-without-failing",
        expectOk: true,
        expectRules: [],
        expectBaselined: 1,
        baseline: ["core/loose-let|js/core/LegacyOwner.js|oldLeak"],
        files: {
          "js/core/LegacyOwner.js": [
            "let oldLeak = 0;",
            "export class LegacyOwner { tick() { oldLeak++; } }"
          ].join("\n")
        }
      },
      {
        name: "new-trailing-let-after-class-fails",
        expectOk: false,
        expectRules: ["core/loose-let"],
        baseline: [],
        files: {
          "js/core/TrailingLeak.js": [
            "export class TrailingLeak { constructor() {} }",
            "let sneakyAfterClass = 1;"
          ].join("\n")
        }
      },
      {
        name: "new-loose-function-and-arrow-fail",
        expectOk: false,
        expectRules: ["core/loose-fn"],
        baseline: [],
        files: {
          "js/core/LooseHelpers.js": [
            "function helper(x) { return x + 1; }",
            "const scale = x => x * 2;",
            "export class LooseHelpers { run(x) { return helper(scale(x)); } }"
          ].join("\n")
        }
      },
      {
        name: "wrong-class-count-and-name-fail",
        expectOk: false,
        expectRules: ["core/class-count", "core/class-name"],
        baseline: [],
        files: {
          "js/core/ExpectedName.js": [
            "export class WrongName {}",
            "export class ExtraClass {}"
          ].join("\n")
        }
      },
      {
        name: "new-hardcoded-variant-mask-fails",
        expectOk: false,
        expectRules: ["core/variant-mask"],
        baseline: [],
        files: {
          "js/core/HardcodedVariant.js": [
            "export class HardcodedVariant {",
            "  pick(m, i, seed) {",
            "    m.which = i & 1;",
            '    return "pebble-" + (1 + (seed % 4));',
            "  }",
            "}"
          ].join("\n")
        }
      },
      {
        name: "new-procedural-canvas-fails",
        expectOk: false,
        expectRules: ["core/procedural-canvas"],
        baseline: [],
        files: {
          "js/core/FakePaint.js": [
            "export class FakePaint {",
            "  draw(ctx) {",
            '    const c = document.createElement("canvas");',
            "    ctx.createRadialGradient(0, 0, 1, 0, 0, 10);",
            "    return c;",
            "  }",
            "}"
          ].join("\n")
        }
      },
      {
        name: "new-unconditional-repo-write-test-fails",
        expectOk: false,
        expectRules: ["tools/repo-write"],
        baseline: [],
        files: {
          "tools/dirty-test.cjs": [
            'const fs = require("fs");',
            'const path = require("path");',
            'const OUT_DIR = path.join(__dirname, "..", "qa", "v9.7");',
            'const OUT = path.join(OUT_DIR, "dirty.json");',
            "fs.mkdirSync(OUT_DIR, { recursive: true });",
            'fs.writeFileSync(OUT, "{}");'
          ].join("\n")
        }
      },
      {
        name: "new-violation-inside-baselined-file-still-fails",
        expectOk: false,
        expectRules: ["core/loose-let"],
        expectBaselined: 1,
        baseline: ["core/loose-let|js/core/LegacyOwner.js|oldLeak"],
        files: {
          "js/core/LegacyOwner.js": [
            "let oldLeak = 0;",
            "let newlyAddedLeak = 2;",
            "export class LegacyOwner { tick() { return oldLeak + newlyAddedLeak; } }"
          ].join("\n")
        }
      }
    ];

    const rootTmp = fs.mkdtempSync(path.join(os.tmpdir(), "vast-pre-review-gate-"));
    const results = [];
    try {
      for (const tc of cases) {
        const dir = path.join(rootTmp, tc.name);
        PreReviewGate.makeFixtureRepo(dir, tc.files, tc.baseline);
        const gate = new PreReviewGate({ root: dir });
        const rep = gate.scan();
        const foundNewRules = [...new Set(rep.newViolations.map(v => v.rule))].sort();
        const rulesOk = tc.expectRules.every(r => foundNewRules.includes(r));
        const baseOk = tc.expectBaselined === undefined
          ? true
          : rep.summary.baselinedCount === tc.expectBaselined;
        const ok = rep.ok === tc.expectOk && rulesOk && baseOk;
        results.push({
          name: tc.name,
          ok,
          expectOk: tc.expectOk,
          actualOk: rep.ok,
          baselinedCount: rep.summary.baselinedCount,
          newCount: rep.summary.newCount,
          newRules: foundNewRules
        });
      }
    } finally {
      fs.rmSync(rootTmp, { recursive: true, force: true });
    }

    return {
      ok: results.every(r => r.ok),
      elapsedMs: Date.now() - t0,
      passed: results.filter(r => r.ok).length,
      total: results.length,
      cases: results
    };
  }

  static parseCli(argv) {
    const opts = {
      strict: false,
      runFixtures: true,
      updateBaseline: false,
      root: null,
      baselinePath: null,
      outPath: null,
      targets: []
    };
    for (let i = 0; i < argv.length; i++) {
      const a = argv[i];
      if (a === "--strict") opts.strict = true;
      else if (a === "--no-fixtures") opts.runFixtures = false;
      else if (a === "--update-baseline") opts.updateBaseline = true;
      else if (a === "--root" && argv[i + 1]) opts.root = argv[++i];
      else if (a === "--baseline" && argv[i + 1]) opts.baselinePath = argv[++i];
      else if (a === "--out" && argv[i + 1]) opts.outPath = argv[++i];
      else if (/^\d+$/.test(a)) continue; // ignore optional CI server port arg
      else if (!a.startsWith("--")) opts.targets.push(a);
    }
    if (opts.targets.length) opts.runFixtures = false;
    return opts;
  }

  static main(argv = process.argv.slice(2)) {
    const opts = PreReviewGate.parseCli(argv);
    const gate = new PreReviewGate({
      root: opts.root,
      baselinePath: opts.baselinePath,
      strict: opts.strict
    });

    const repo = gate.scan(opts.targets);

    if (opts.updateBaseline) {
      const keys = [...repo.baselined, ...repo.newViolations].map(v => v.key).sort();
      const payload = {
        version: 1,
        note: "Frozen pre-existing violations on main. Shrink only — never add new entries for new code.",
        violations: keys
      };
      fs.writeFileSync(gate.baselinePath, JSON.stringify(payload, null, 2) + "\n");
      console.log(JSON.stringify({ updatedBaseline: gate.baselinePath, count: keys.length }, null, 2));
      return 0;
    }

    const fixtures = opts.runFixtures ? PreReviewGate.runFixtures() : null;
    const ok = repo.ok && (!fixtures || fixtures.ok);
    const output = {
      ok,
      elapsedMs: repo.elapsedMs + (fixtures ? fixtures.elapsedMs : 0),
      checked: repo.checked,
      summary: repo.summary,
      newViolations: repo.newViolations,
      baselined: repo.baselined.map(v => `${v.file}:${v.line} [${v.rule}] ${v.detail}`),
      resolvedFromBaseline: repo.resolvedFromBaseline,
      fixtures
    };

    const text = JSON.stringify(output, null, 2);
    if (opts.outPath) {
      fs.mkdirSync(path.dirname(path.resolve(opts.outPath)), { recursive: true });
      fs.writeFileSync(opts.outPath, text + "\n");
    }
    console.log(text);
    return ok ? 0 : 1;
  }
}

if (require.main === module) {
  process.exit(PreReviewGate.main());
}

module.exports = { PreReviewGate };
