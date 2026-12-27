#!/usr/bin/env node
/**
 * 小莫聊AI（XIAOMO TALKS）· 薄入口静态编译总控 (build.mjs ≤ 220 行)
 * ---------------------------------------------------------------------------
 * 负责串联单向构建流水线（零外部 npm 依赖，保留外置 dist 相对软链不丢失）：
 *   1) 同步系统色彩令牌 (theme-palette.mjs -> src/tokens.css) + 合并 src/styles/*.css
 *   2) 合并零依赖前端运行时 src/client/*.js -> dist/assets/client.js
 *   3) 只读扫描 ../01–04 Markdown 源文与成片封面（剥离 YAML Frontmatter 并过滤 deprecated: true）
 *   4) 生成详情页/栏目页/首页/SOP抄作业库 + 搜索索引 + SEO/GEO/RSS 清单 + web-version.json
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadAllArticles } from "./src/builder/content-loader.mjs";
import {
  buildArticlePageHtml,
  buildCategoryPageHtml,
  buildHomePageHtml,
  buildPromptsHubHtml
} from "./src/builder/page-templates.mjs";
import { buildSearchIndex, serializeSearchBundle } from "./src/builder/search-index.mjs";
import {
  buildFaviconSvg,
  buildHeadersFile,
  buildLlmsFullTxt,
  buildLlmsTxt,
  buildOgCoverSvg,
  buildRobotsTxt,
  buildRssXml,
  buildSitemapXml,
  buildWebVersionJson
} from "./src/builder/seo-assets.mjs";
import { computeBuildMeta } from "./src/builder/utils.mjs";
import { renderTokensCss } from "./src/theme-palette.mjs";

const SITE_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(SITE_DIR, "..");
const DIST_DIR = path.join(SITE_DIR, "dist");

function prepareCleanDistDir(distPath) {
  let lstat = null;
  try {
    lstat = fs.lstatSync(distPath);
  } catch {
    // dist does not exist yet (e.g. fresh CI checkout)
  }

  if (lstat && lstat.isSymbolicLink()) {
    const linkTarget = fs.readlinkSync(distPath);
    const resolvedTarget = path.resolve(path.dirname(distPath), linkTarget);
    fs.mkdirSync(resolvedTarget, { recursive: true });
  } else {
    fs.mkdirSync(distPath, { recursive: true });
  }

  for (const entry of fs.readdirSync(distPath)) {
    fs.rmSync(path.join(distPath, entry), { recursive: true, force: true });
  }
}

function readConcatDir(dirPath, ext) {
  return fs
    .readdirSync(dirPath)
    .filter((f) => f.endsWith(ext) && !f.startsWith("."))
    .sort()
    .map((f) => fs.readFileSync(path.join(dirPath, f), "utf8"))
    .join("\n\n");
}

function writeOut(relPath, content) {
  const full = path.join(DIST_DIR, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, "utf8");
}

function copyOut(srcAbsPath, relPath) {
  const full = path.join(DIST_DIR, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.copyFileSync(srcAbsPath, full);
}

function main() {
  const t0 = performance.now();
  const pkg = JSON.parse(fs.readFileSync(path.join(SITE_DIR, "package.json"), "utf8"));
  const config = JSON.parse(fs.readFileSync(path.join(SITE_DIR, "site.config.json"), "utf8"));
  const siteUrl = String(config.siteUrl || "https://ai.joshlabs.app").replace(/\/+$/, "");

  const tokensPath = path.join(SITE_DIR, "src", "tokens.css");
  const tokensCss = renderTokensCss();
  if (!fs.existsSync(tokensPath) || fs.readFileSync(tokensPath, "utf8") !== tokensCss) {
    fs.writeFileSync(tokensPath, tokensCss, "utf8");
  }

  const cssBundle = `${tokensCss}\n\n${readConcatDir(path.join(SITE_DIR, "src", "styles"), ".css")}`;
  const jsBundle = readConcatDir(path.join(SITE_DIR, "src", "client"), ".js");

  const allArticles = loadAllArticles(PROJECT_ROOT, config, siteUrl);
  const allPrompts = allArticles.flatMap((a) => a.prompts);
  const buildMeta = computeBuildMeta(pkg.version, config, cssBundle, jsBundle, allArticles);
  const inlineCss = cssBundle.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").replace(/\s*([{:;,}])\s*/g, "$1").trim();
  const ctx = { config, siteUrl, buildMeta: { ...buildMeta, inlineCss } };

  prepareCleanDistDir(DIST_DIR);

  writeOut("assets/styles.css", cssBundle);
  writeOut("assets/client.js", jsBundle);
  writeOut("favicon.svg", buildFaviconSvg());
  writeOut("assets/og-cover.svg", buildOgCoverSvg(config));

  let syncedCovers = 0;
  for (const article of allArticles) {
    if (article.videoMeta && article.videoMeta.coverRelFromRoot && article.videoMeta.coverPublicUrl) {
      const srcCover = path.join(PROJECT_ROOT, article.videoMeta.coverRelFromRoot);
      if (fs.existsSync(srcCover)) {
        copyOut(srcCover, article.videoMeta.coverPublicUrl.replace(/^\/+/, ""));
        syncedCovers += 1;
      }
    }
    const outHtmlPath = path.join(article.urlPath.replace(/^\/+|\/+$/g, ""), "index.html");
    writeOut(outHtmlPath, buildArticlePageHtml(article, allArticles, ctx));
  }

  writeOut("index.html", buildHomePageHtml(allArticles, allPrompts, ctx));
  for (const [catKey, catMeta] of Object.entries(config.categories)) {
    writeOut(path.join(catMeta.slugPrefix, "index.html"), buildCategoryPageHtml(catKey, catMeta, allArticles, ctx));
  }
  writeOut("prompts/index.html", buildPromptsHubHtml(allPrompts, ctx));

  const searchItems = buildSearchIndex(allArticles, allPrompts);
  const searchBundle = serializeSearchBundle(searchItems, buildMeta.builtAt);
  writeOut("search-index.json", searchBundle.jsonFile);
  writeOut("assets/search-data.js", searchBundle.jsFile);

  writeOut("web-version.json", buildWebVersionJson(buildMeta, allArticles.length, allPrompts.length));
  writeOut("sitemap.xml", buildSitemapXml(allArticles, siteUrl));
  writeOut("rss.xml", buildRssXml(allArticles, config, siteUrl));
  writeOut("robots.txt", buildRobotsTxt(config, siteUrl));
  writeOut("llms.txt", buildLlmsTxt(allArticles, allPrompts, config, siteUrl));
  writeOut("llms-full.txt", buildLlmsFullTxt(allArticles, PROJECT_ROOT, config));
  writeOut("_headers", buildHeadersFile());

  const elapsedMs = (performance.now() - t0).toFixed(1);
  console.log(
    `✅ [${config.shortName}] 静态站编译完成 (${elapsedMs} ms · ${buildMeta.displayLabel}) -> ${DIST_DIR}\n` +
      `   - 收录有效实战工作流/雷达: ${allArticles.length} 篇 | 一键抄作业模板: ${allPrompts.length} 份 | 同步成片封面: ${syncedCovers} 张 | 搜索条目: ${searchItems.length} 条\n` +
      `   - SEO/GEO & 版本清单: sitemap.xml, rss.xml, robots.txt, llms.txt, llms-full.txt, web-version.json`
  );
}

main();
