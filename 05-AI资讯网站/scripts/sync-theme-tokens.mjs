#!/usr/bin/env node
/**
 * 将唯一配色真源 `src/theme-palette.mjs` 自动同步至 `src/tokens.css`。
 * - `node scripts/sync-theme-tokens.mjs`         : 原地同步更新 tokens.css
 * - `node scripts/sync-theme-tokens.mjs --check` : 校验是否 100% 对齐，漂移则退出码 1
 */
import fs from "node:fs";
import path from "node:path";
import { DARK_THEME_TOKENS, LIGHT_THEME_TOKENS, renderTokensCss } from "../src/theme-palette.mjs";

const root = path.resolve(import.meta.dirname, "..");
const tokensPath = path.join(root, "src", "tokens.css");
const expected = renderTokensCss();
const current = fs.existsSync(tokensPath) ? fs.readFileSync(tokensPath, "utf8") : "";
const checkOnly = process.argv.includes("--check");

const lightCount = Object.keys(LIGHT_THEME_TOKENS).length;
const darkCount = Object.keys(DARK_THEME_TOKENS).length;

if (current !== expected) {
  if (checkOnly) {
    console.error("❌ src/tokens.css 与唯一配色真源 src/theme-palette.mjs 不同步，请运行 `npm run sync:theme`！");
    process.exit(1);
  }
  fs.writeFileSync(tokensPath, expected, "utf8");
  console.log(`✅ 已同步 ${lightCount} 项浅色 + ${darkCount} 项深色系统配色到 src/tokens.css`);
} else {
  console.log(`✅ 系统配色真源同步通过（浅色 ${lightCount} 项 + 深色 ${darkCount} 项）`);
}
