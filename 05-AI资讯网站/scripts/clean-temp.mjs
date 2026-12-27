#!/usr/bin/env node
/**
 * 构建后轻量临时文件自动清理脚本（外置目录：../../TEMP/AI资讯-TEMP/web-cache/）
 *
 * 原则：不破坏 dist / preview 相对软链，只清过期垃圾与临时日志，保留最新构建与预览资产：
 * - 保留：dist（软链及最新构建）、preview（软链及最新实机截图）、node_modules、.cache、.wrangler
 * - 清理：*.log、*.tmp、tmp-*、coverage/、test-results/ 以及 web-cache 内超过 N 天的旧快照目录
 *
 * 用法：
 *   node scripts/clean-temp.mjs            # 默认清理超过 7 天的过期项与日志
 *   node scripts/clean-temp.mjs --days=3   # 自定义过期天数
 *   node scripts/clean-temp.mjs --dry-run  # 仅预览不删除
 */
import fs from "node:fs";
import path from "node:path";

const SITE_ROOT = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const daysArg = args.find((a) => a.startsWith("--days="));
const parsedDays = daysArg ? Number(daysArg.slice("--days=".length)) : 7;
const MAX_AGE_DAYS = Number.isFinite(parsedDays) && parsedDays >= 0 ? parsedDays : 7;
const CUTOFF_MS = Date.now() - MAX_AGE_DAYS * 24 * 60 * 60 * 1000;

const removed = [];

function safeRealpath(target) {
  try {
    return fs.realpathSync(target);
  } catch {
    return null;
  }
}

function removeTarget(targetPath, label) {
  if (dryRun) {
    removed.push(`[dry-run] ${label}`);
    return;
  }
  try {
    fs.rmSync(targetPath, { recursive: true, force: true });
    removed.push(label);
  } catch {
    // 清理脚本永不阻断正常构建
  }
}

const scanDirs = new Set([SITE_ROOT]);
for (const linkName of ["dist", "preview", "node_modules"]) {
  const real = safeRealpath(path.join(SITE_ROOT, linkName));
  if (real) {
    const parent = path.dirname(real);
    if (parent !== SITE_ROOT && parent.includes("AI资讯-TEMP")) {
      scanDirs.add(parent);
    }
  }
}

const TEMP_FILE_RE = /^(?:npm-debug\.log.*|yarn-error\.log.*|pnpm-debug\.log.*|tmp-.*|.*\.(?:log|tmp))$/i;
const KEEP_NAMES = new Set([
  "dist",
  "preview",
  "node_modules",
  ".cache",
  ".wrangler",
  "verify_site.py",
  "verify_governance_trio.py"
]);

for (const dir of scanDirs) {
  if (!fs.existsSync(dir)) continue;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (KEEP_NAMES.has(ent.name)) continue;
    const full = path.join(dir, ent.name);
    const label = path.relative(SITE_ROOT, full) || ent.name;

    if (ent.name === "coverage" || ent.name === "test-results") {
      removeTarget(full, label);
      continue;
    }

    if (TEMP_FILE_RE.test(ent.name)) {
      removeTarget(full, label);
      continue;
    }

    if (dir !== SITE_ROOT && /^(?:old-|bak-|snapshot-)/i.test(ent.name)) {
      try {
        if (fs.lstatSync(full).mtimeMs < CUTOFF_MS) {
          removeTarget(full, label);
        }
      } catch {
        // ignore
      }
    }
  }
}

if (removed.length > 0) {
  console.log(`🧹 clean-temp: cleaned ${removed.length} item(s): ${removed.join(", ")}`);
} else {
  console.log(`🧹 clean-temp: clean (0 expired items, threshold ${MAX_AGE_DAYS}d)`);
}
