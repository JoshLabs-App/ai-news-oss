#!/usr/bin/env node
/**
 * 文件行数水位线硬门禁 (check-file-sizes.mjs)
 * - build.mjs 薄入口 <= 220 行
 * - docs/ARCHITECTURE.md <= 60 行
 * - src/** 与 scripts/** 下所有 .mjs / .js / .css 单文件 <= 450 行
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const violations = [];
let checked = 0;

function checkFile(relPath, maxLines) {
  const abs = path.join(root, relPath);
  if (!fs.existsSync(abs)) return;
  checked += 1;
  const lines = fs.readFileSync(abs, "utf8").split("\n").length;
  if (lines > maxLines) {
    violations.push(`  - ${relPath}: ${lines} 行 > 上限 ${maxLines} 行`);
  }
}

checkFile("build.mjs", 220);
checkFile("preview-server.mjs", 220);
checkFile("docs/ARCHITECTURE.md", 60);

function walk(relDir, maxLines) {
  const absDir = path.join(root, relDir);
  if (!fs.existsSync(absDir)) return;
  for (const ent of fs.readdirSync(absDir, { withFileTypes: true })) {
    const childRel = `${relDir}/${ent.name}`;
    if (ent.isDirectory()) walk(childRel, maxLines);
    else if (/\.(?:mjs|js|css)$/.test(ent.name)) checkFile(childRel, maxLines);
  }
}

walk("src", 450);
walk("scripts", 450);

if (violations.length > 0) {
  console.error("❌ 文件行数门禁未通过：\n" + violations.join("\n"));
  process.exit(1);
}

console.log(`✅ 文件行数门禁通过（共检查 ${checked} 个文件：build.mjs ≤220行 · ARCHITECTURE.md ≤60行 · 模块 ≤450行）`);
