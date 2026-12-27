#!/usr/bin/env node
/**
 * 全站单一系统色彩总表 · 业务层零野生色值硬门禁
 *
 * 规则：
 * 1. 全站系统配色唯一真源：src/theme-palette.mjs → src/tokens.css
 * 2. 业务模板、脚本与业务 CSS 严禁私自硬编码 #hex / rgb() / rgba() / hsl() / hsla()，统一引用 var(--...) 或 theme-palette.mjs。
 * 3. 新项目 0 遗留（scripts/legacy-color-budgets.json 为 {}），任何野生色值立即退出码 1。
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const budgetPath = path.join(root, "scripts", "legacy-color-budgets.json");

const EXEMPT_REL_SET = new Set(["src/theme-palette.mjs", "src/tokens.css"]);
const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|\brgba?\([^)\n]+\)|\bhsla?\([^)\n]+\)/g;

function collectScanFiles() {
  const out = [];
  for (const topFile of ["build.mjs", "preview-server.mjs"]) {
    const abs = path.join(root, topFile);
    if (fs.existsSync(abs)) out.push(abs);
  }
  function walk(dir) {
    if (!fs.existsSync(dir)) return;
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(?:css|js|mjs)$/.test(ent.name) && !/\.(?:test|spec)\./.test(ent.name)) {
        out.push(full);
      }
    }
  }
  walk(path.join(root, "src"));
  return out;
}

function findWildColors(filePath) {
  const src = fs.readFileSync(filePath, "utf8");
  const hits = [];
  const lines = src.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed || trimmed.startsWith("//") || trimmed.startsWith("*") || trimmed.startsWith("/*")) continue;
    const stripped = trimmed
      .replace(/\/\*.*?\*\//g, "")
      .replace(/\/\/.*$/, "")
      // Exclude URL hash fragments like href="#prompt-1" or `#${anchor}`
      .replace(/(?:href=|url\(|['"`])#[A-Za-z_][A-Za-z0-9_-]*/g, "");
    const matches = stripped.match(COLOR_RE);
    if (matches) {
      for (const m of matches) hits.push(`L${i + 1}(${m})`);
    }
  }
  return hits;
}

const t0 = performance.now();
const files = collectScanFiles();
const counts = {};
const details = {};
let scanned = 0;

for (const abs of files) {
  const rel = path.relative(root, abs).replaceAll("\\", "/");
  if (EXEMPT_REL_SET.has(rel)) continue;
  scanned += 1;
  const hits = findWildColors(abs);
  if (hits.length > 0) {
    counts[rel] = hits.length;
    details[rel] = hits;
  }
}

const budgets = fs.existsSync(budgetPath) ? JSON.parse(fs.readFileSync(budgetPath, "utf8")) : {};
const violations = [];

for (const [rel, n] of Object.entries(counts)) {
  const max = budgets[rel] ?? 0;
  if (n > max) {
    violations.push(
      `  - [禁止野生色值] ${rel} 含 ${n} 处硬编码色值 [${details[rel].join(", ")}]，请收编入 src/theme-palette.mjs → src/tokens.css`
    );
  }
}

if (violations.length > 0) {
  console.error("❌ 业务层零野生色值门禁未通过：\n" + violations.join("\n"));
  process.exit(1);
}

const ms = (performance.now() - t0).toFixed(1);
const legacyCount = Object.keys(budgets).length;
const totalViolations = Object.values(counts).reduce((a, b) => a + b, 0);
console.log(
  `✅ 业务层零野生色值门禁通过（扫描 ${scanned} 个业务文件 · 遗留配额 ${legacyCount} · 野生色值 ${totalViolations} 处，耗时 ${ms}ms）`
);
