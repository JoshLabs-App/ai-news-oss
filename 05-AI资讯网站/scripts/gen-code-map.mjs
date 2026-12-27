#!/usr/bin/env node
/**
 * 自动生成 docs/CODE_MAP.md（《小莫聊AI》`05-AI资讯网站` 零盲搜全局代码导航地图）
 * 用法：
 *   npm run map        # 扫描当前源码刷新 docs/CODE_MAP.md
 *   npm run map:check  # 校验 docs/CODE_MAP.md 是否与最新代码 100% 同步
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

function readLines(rel) {
  const full = path.join(root, rel);
  return fs.existsSync(full) ? fs.readFileSync(full, "utf8").split("\n") : [];
}

function scanModuleExportsAndAnchors(rel) {
  const lines = readLines(rel);
  const exports = [];
  for (let i = 0; i < lines.length; i++) {
    const fnMatch = lines[i].match(/^export\s+(?:async\s+)?function\s+([A-Za-z0-9_]+)\s*\(/);
    if (fnMatch) {
      exports.push(`\`${fnMatch[1]}()\`(L${i + 1})`);
      continue;
    }
    const constMatch = lines[i].match(/^export\s+const\s+([A-Za-z0-9_]+)\b/);
    if (constMatch) {
      exports.push(`\`${constMatch[1]}\`(L${i + 1})`);
    }
    const localFnMatch = lines[i].match(/^  function\s+([A-Za-z0-9_]+)\s*\(/);
    if (localFnMatch) {
      exports.push(`\`${localFnMatch[1]}()\`(L${i + 1})`);
    }
  }
  return { total: lines.length, exports };
}

function listDirFiles(relDir, extRe) {
  const full = path.join(root, relDir);
  if (!fs.existsSync(full)) return [];
  return fs
    .readdirSync(full)
    .filter((f) => extRe.test(f) && !f.startsWith("."))
    .sort()
    .map((f) => `${relDir}/${f}`);
}

function scanUiNavAnchors() {
  const files = [
    ...listDirFiles("src/builder", /\.mjs$/),
    ...listDirFiles("src/client", /\.js$/)
  ];
  const navIds = [];
  const srcProbes = [];

  for (const rel of files) {
    const lines = readLines(rel);
    lines.forEach((line, idx) => {
      for (const m of line.matchAll(/data-cx-nav-id="([^"]+)"/g)) {
        if (!m[1].includes("${")) navIds.push(`\`${m[1]}\` → \`${rel}\`(L${idx + 1})`);
        else navIds.push(`\`${m[1].replace(/\$\{[^}]+\}/g, "<n>")}\` → \`${rel}\`(L${idx + 1})`);
      }
      for (const m of line.matchAll(/data-cx-src="([^"]+)"/g)) {
        srcProbes.push(`\`${m[1]}\` → \`${rel}\`(L${idx + 1})`);
      }
    });
  }
  return { navIds, srcProbes };
}

const config = JSON.parse(fs.readFileSync(path.join(root, "site.config.json"), "utf8"));
const categoryRows = Object.entries(config.categories || {}).map(
  ([, meta]) => `| \`/${meta.slugPrefix}/\` | \`../${meta.dir}/*.md\` | \`${meta.badge}\` | \`src/builder/page-templates.mjs\` (\`buildCategoryPageHtml\`) |`
);

const trackedModules = [
  "build.mjs",
  "src/build.mjs",
  "preview-server.mjs",
  "src/theme-palette.mjs",
  ...listDirFiles("src/builder", /\.mjs$/),
  ...listDirFiles("src/client", /\.js$/),
  ...listDirFiles("src/styles", /\.css$/),
  ...listDirFiles("scripts", /\.mjs$/)
];

const moduleTableRows = trackedModules.map((rel) => {
  const info = scanModuleExportsAndAnchors(rel);
  const summary = info.exports.length > 0 ? info.exports.join(" · ") : "样式表 / 脚本入口";
  return `| \`${rel}\` | ${info.total} | ${summary} |`;
});

const uiAnchors = scanUiNavAnchors();

const md = `# 小莫聊AI (\`05-AI资讯网站\`) 全局代码导航地图（自动生成）

> 由 \`scripts/gen-code-map.mjs\` 自动扫描生成（运行 \`npm run map\` 秒级刷新，\`npm run map:check\` 门禁校验）。
> **AI 使用铁律**：先查本表定位文件与精确行号，按需直达对应分片，严禁盲目全仓搜索或违反 \`docs/ARCHITECTURE.md\` 单向依赖契约。

---

## 1. 业务域直达路由表（改什么功能直接去哪）

| 业务域 | 唯一真源模块 | 关联样式 / 客户端脚本 | 验证门禁 |
| :--- | :--- | :--- | :--- |
| **系统配色与深浅色令牌** | \`src/theme-palette.mjs\` → 自动生成 \`src/tokens.css\` | \`src/client/01-core-search.js\` (\`applyTheme\`) | \`npm run sync:theme:check\` · \`npm run check:colors\` |
| **Markdown 编译 & 一键抄作业卡** | \`src/builder/markdown.mjs\` (\`compileMarkdownDocument\`) · \`src/builder/prompt-card.mjs\` | \`src/styles/03a-article-prompt.css\` · \`src/client/01-core-search.js\` | \`npm test\` |
| **只读内容源扫描、作废过滤 & 视频联动** | \`src/builder/content-loader.mjs\` (\`loadAllArticles\` / \`discoverEpisodeVideoMeta\`) | \`site.config.json\` | \`npm run build\` |
| **顶栏 / 底栏标配 & YouTube 导流卡** | \`src/builder/components.mjs\` (\`renderLayout\` / \`renderYoutubeCompanionCard\`) | \`src/styles/01-base-header.css\` · \`src/styles/04-footer.css\` | \`npm test\` |
| **首页 / 栏目页 / 详情页 / SOP 抄作业库** | \`src/builder/page-templates.mjs\` | \`src/styles/02-home-cards.css\` · \`src/styles/03b-prose-sidebar.css\` | \`npm test\` |
| **SEO / GEO / Sitemap / RSS / 版本清单** | \`src/builder/seo-assets.mjs\` · \`src/builder/search-index.mjs\` | \`dist/sitemap.xml\` · \`dist/rss.xml\` · \`dist/llms.txt\` · \`dist/web-version.json\` | \`npm test\` |
| **静默热更新（仅新版上线后显示刷新提示，不显示版本号）** | \`src/client/02-silent-update.js\` | \`src/styles/04-footer.css\` | \`npm test\` |
| **外置缓存软链与垃圾清理** | \`scripts/clean-temp.mjs\` · \`build.mjs\` (\`prepareCleanDistDir\`) | \`../../TEMP/AI资讯-TEMP/web-cache/\` | \`npm run check\` |

---

## 2. 全量模块行数与导出符号精确索引

| 文件路径 | 行数 | 关键函数 / 导出常量（含精确行号） |
| :--- | :---: | :--- |
${moduleTableRows.join("\n")}

---

## 3. 静态路由与只读 Markdown 内容源映射（\`site.config.json\`）

| 站点访问路径 | 上游只读内容源 | 栏目标签 | 渲染入口 |
| :--- | :--- | :--- | :--- |
| \`/\` | 聚合全站最新工作流 + 核心抄作业模板 | 🏠 工作流总览 | \`src/builder/page-templates.mjs\` (\`buildHomePageHtml\`) |
${categoryRows.join("\n")}
| \`/prompts/\` | 自动抽取全站 \`text/prompt\` 抄作业模板块 | 📋 SOP 抄作业库 | \`src/builder/page-templates.mjs\` (\`buildPromptsHubHtml\`) |
| \`/web-version.json\` | 构建哈希与时间戳元信息 | 🔄 静默版本自检 | \`src/builder/seo-assets.mjs\` (\`buildWebVersionJson\`) |

---

## 4. UI 导航锚点（\`data-cx-nav-id\`）与模板源定位（\`data-cx-src\`）

- **\`data-cx-nav-id\` 交互控件真源**：${uiAnchors.navIds.join(" · ")}
- **\`data-cx-src\` 模板源埋点**：${uiAnchors.srcProbes.join(" · ")}

---

## 5. 高频防踩坑铁律对照表

| 场景 | ✅ 正确改法 | ❌ 严禁踩坑 |
| :--- | :--- | :--- |
| **新增或调整任何颜色** | 先改 \`src/theme-palette.mjs\`（浅色+深色成对补齐）并运行 \`npm run sync:theme\` | 严禁在 \`src/styles/*.css\` 或 \`src/builder/*.mjs\` 手写 \`#hex\` / \`rgb()\` / \`hsl()\` |
| **重新构建 \`dist/\`** | 走 \`build.mjs\` 的 \`prepareCleanDistDir\` 仅清空软链目录内子项 | 严禁对 \`dist\` 执行 \`fs.rmSync(DIST_DIR)\` 删除相对软链本体 |
| **底栏版本号 / 定位探针 / 1:1 手机模型** | 2026-11-29 已全部去掉（仅 Cabinet-X 保留），热更新只在新版上线后显示刷新提示 | 严禁重新加回这三样 |
`;

const outPath = path.join(root, "docs", "CODE_MAP.md");
if (process.argv.includes("--check")) {
  const cur = fs.existsSync(outPath) ? fs.readFileSync(outPath, "utf8") : "";
  if (cur !== md) {
    console.error("❌ docs/CODE_MAP.md 已过期，与当前代码不一致，请运行 `npm run map` 刷新！");
    process.exit(1);
  }
  console.log(`✅ docs/CODE_MAP.md 与最新代码 100% 同步（${md.split("\n").length} 行）`);
} else {
  fs.mkdirSync(path.join(root, "docs"), { recursive: true });
  fs.writeFileSync(outPath, md, "utf8");
  console.log(`✅ 已更新 docs/CODE_MAP.md（${md.split("\n").length} 行）`);
}
