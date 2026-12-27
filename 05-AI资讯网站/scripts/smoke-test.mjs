#!/usr/bin/env node
/**
 * 《小莫聊AI（XIAOMO TALKS）· AI资讯网》静态构建产物、V5.0 品牌一致性、
 * 零旧品牌词与零大小写不敏感真名（joshlabs.app 除外）、YAML 作废与内部备存过滤、
 * EP001–EP009 对齐门禁、成片封面同步、内链完整性、缓存头与静默热更新冒烟门禁
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { discoverEpisodeVideoMeta, loadAllArticles } from "../src/builder/content-loader.mjs";

const root = path.resolve(import.meta.dirname, "..");
const projectRoot = path.resolve(root, "..");
const distDir = path.join(root, "dist");
const config = JSON.parse(fs.readFileSync(path.join(root, "site.config.json"), "utf8"));

const FORBIDDEN_TERMS = [
  "小莫AI研究所",
  "XIAOMO AI LAB",
  "慢慢讲清楚",
  "小莫说AI",
  "AI实战派",
  "AI 内参实验室",
  "AI内参实验室",
  "AI Insider Lab",
  "几岁小孩",
  "小纸条",
  "翻绘本",
  "描红本",
  "黑屋子",
  "写作业",
  "纯虚拟AI人",
  "11月这3招直接抄"
];

function containsForbiddenPersonalName(rawText) {
  const scrubbed = String(rawText || "").replace(/joshlabs\.app/gi, "");
  return /\bjosh(?:ua)?\b/i.test(scrubbed);
}

assert.equal(containsForbiddenPersonalName("https://ai.joshlabs.app/courses/"), false);
assert.equal(containsForbiddenPersonalName("JOSHUA 实测"), true);
assert.equal(containsForbiddenPersonalName("joshua"), true);
assert.equal(containsForbiddenPersonalName("https://ai.joshlabs.app + JOSHUA"), true);

function mustExist(relPath) {
  const full = path.join(distDir, relPath);
  assert.ok(fs.existsSync(full), `Missing build artifact: dist/${relPath}`);
  return fs.readFileSync(full, "utf8");
}

function mustExistBinary(relPath, minBytes = 1024) {
  const full = path.join(distDir, relPath);
  assert.ok(fs.existsSync(full), `Missing binary artifact: dist/${relPath}`);
  const st = fs.statSync(full);
  assert.ok(st.size >= minBytes, `Artifact dist/${relPath} too small (${st.size} B < ${minBytes} B)`);
  return st.size;
}

function collectDistTextFiles(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) collectDistTextFiles(full, acc);
    else if (/\.(?:html|json|js|xml|txt|svg)$/i.test(ent.name)) acc.push(full);
  }
  return acc;
}

// 1. Local environment symlink integrity check
const externalTempRoot = path.resolve(root, "../../TEMP/AI资讯-TEMP/web-cache");
if (fs.existsSync(externalTempRoot)) {
  for (const linkName of ["dist", "preview"]) {
    const linkPath = path.join(root, linkName);
    assert.ok(fs.existsSync(linkPath), `Expected ${linkName} to exist`);
    const st = fs.lstatSync(linkPath);
    assert.ok(st.isSymbolicLink(), `Expected 05-AI资讯网站/${linkName} to be a relative symlink`);
    const target = fs.readlinkSync(linkPath);
    assert.ok(!path.isAbsolute(target), `Expected ${linkName} symlink to be relative, got: ${target}`);
    assert.ok(target.includes("TEMP/AI资讯-TEMP/web-cache"), `Unexpected ${linkName} target: ${target}`);
  }
}

// 2. Workshop directory matching, cover discovery & internal/archive exclusion check
for (const epId of ["EP009", "EP008", "EP007", "EP006", "EP005", "EP004", "EP003", "EP002", "EP001"]) {
  const epMeta = discoverEpisodeVideoMeta(projectRoot, config, epId);
  const expectedDir = config.episodes?.[epId]?.workshopSubdir;
  assert.ok(expectedDir, `site.config.json must configure episodes.${epId}.workshopSubdir`);
  assert.equal(epMeta.matchedWorkshopSubdir, expectedDir, `${epId} workshop dir mismatch`);
  assert.equal(epMeta.coverPublicUrl, `/assets/covers/${epId.toLowerCase()}-cover.png`, `${epId} coverPublicUrl must resolve`);
  mustExistBinary(`assets/covers/${epId.toLowerCase()}-cover.png`, 100000);
}

const fallbackMeta = discoverEpisodeVideoMeta(projectRoot, { episodes: {} }, "EP001");
assert.ok(
  fallbackMeta.matchedWorkshopSubdir && !fallbackMeta.matchedWorkshopSubdir.includes("样片") && !fallbackMeta.matchedWorkshopSubdir.includes("_archive"),
  "discoverEpisodeVideoMeta auto-fallback must exclude legacy 样片 and _archive directories"
);

const fixtureRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ai-site-loader-check-"));
try {
  const radarFixtureDir = path.join(fixtureRoot, "01-每日雷达");
  fs.mkdirSync(radarFixtureDir, { recursive: true });
  fs.writeFileSync(path.join(radarFixtureDir, "2026-11-25-morning-brief.md"), "# 内部晨报备存\n正文", "utf8");
  fs.writeFileSync(path.join(radarFixtureDir, "2026-11-25-ready-to-post.md"), "# 待发布备存\n正文", "utf8");
  fs.writeFileSync(path.join(radarFixtureDir, "2026-11-25-internal-note.md"), "---\ninternal: true\n---\n# 内部交接\n正文", "utf8");
  fs.writeFileSync(path.join(radarFixtureDir, "2026-11-25-public-radar.md"), "# 公开雷达\n正文", "utf8");
  const loaded = loadAllArticles(fixtureRoot, config, config.siteUrl);
  assert.deepEqual(loaded.map((a) => a.fileName), ["2026-11-25-public-radar.md"]);
} finally {
  fs.rmSync(fixtureRoot, { recursive: true, force: true });
}

// 3. Brand identity, deprecated draft exclusion & active EP001–EP009 routes
assert.equal(config.shortName, "小莫聊AI");
assert.equal(config.englishBadge, "XIAOMO TALKS");
assert.equal(config.siteName, "小莫聊AI ｜ 莫焦虑，一起学会用AI");
assert.equal(config.tagline, "莫焦虑，一起学会用AI");
assert.equal(config.siteUrl, "https://ai.joshlabs.app");
assert.equal(config.youtube.channelUrl, "https://www.youtube.com/@xiaomoliaoai");
assert.equal(config.youtube.subscribeUrl, "https://www.youtube.com/@xiaomoliaoai?sub_confirmation=1");

for (const legacyRoute of [
  "courses/ep001-ai-work-and-faceless-video",
  "courses/ep001-silicon-valley-100x-ai-workflow",
  "courses/ep002-anthropic-context-dreaming-workflow",
  "courses/ep003-ai-agent-anti-crash-workflow"
]) {
  assert.ok(!fs.existsSync(path.join(distDir, legacyRoute)), `Deprecated route ${legacyRoute} must NOT exist in dist/`);
}

const homeHtml = mustExist("index.html");
const coursesHubHtml = mustExist("courses/index.html");
const radarHubHtml = mustExist("radar/index.html");
const interviewsHubHtml = mustExist("interviews/index.html");
const promptsHtml = mustExist("prompts/index.html");

const epRoutes = {
  EP001: "courses/ep001-ai-safety-self-test-sop",
  EP002: "courses/ep002-three-giants-routing-sop",
  EP003: "courses/ep003-claude-desktop-apps-sop",
  EP004: "courses/ep004-skillsbench-noise-audit",
  EP005: "courses/ep005-meta-openai-2027-no-handover-sop",
  EP006: "courses/ep006-chatgpt-dots-agent-workflow",
  EP007: "courses/ep007-shell-or-screen-agent-course",
  EP008: "courses/ep008-anthropic-ode-15b-ai-services-sop",
  EP009: "courses/ep009-agent-harness-sop"
};
const epHtmls = Object.fromEntries(
  Object.entries(epRoutes).map(([ep, rel]) => [ep, mustExist(`${rel}/index.html`)])
);

const talk1125Html = mustExist("interviews/2026-11-25-anthropic-lamis-context-dreaming-talk/index.html");
const radar1125Html = mustExist("radar/2026-11-25-claude-desktop-apps-mcp-skills-shellbench/index.html");
const radar1124Html = mustExist("radar/2026-11-24-working-with-ai-gpt62-claude-ship/index.html");
const radar1123Html = mustExist("radar/2026-11-23-ai-news-and-workflows-top5/index.html");
const interview1123Html = mustExist("interviews/2026-11-23-ramp-bob-mcgrew-insights/index.html");
const ogCoverSvg = mustExist("assets/og-cover.svg");
const faviconSvg = mustExist("favicon.svg");
const cssOut = mustExist("assets/styles.css");
const jsOut = mustExist("assets/client.js");
const sitemapXml = mustExist("sitemap.xml");
const rssXml = mustExist("rss.xml");
const robotsTxt = mustExist("robots.txt");
const llmsTxt = mustExist("llms.txt");
const llmsFullTxt = mustExist("llms-full.txt");
const headersTxt = mustExist("_headers");
const versionJson = JSON.parse(mustExist("web-version.json"));
const searchJson = JSON.parse(mustExist("search-index.json"));

assert.ok(homeHtml.includes('href="https://ai.joshlabs.app/"'));
assert.ok(homeHtml.includes("小莫聊AI") && homeHtml.includes("XIAOMO TALKS") && homeHtml.includes("📋 一键抄作业"));
assert.ok(homeHtml.includes(config.youtube.subscribeUrl));
assert.ok(!homeHtml.includes("/assets/search-data.js"), "Home HTML must lazy-load /search-index.json instead of blocking on search-data.js");
assert.ok(/🔬 研究所最新实测主推 · EP\d{3}/.test(homeHtml));
assert.ok(ogCoverSvg.includes("小莫聊AI") && ogCoverSvg.includes("XIAOMO TALKS"));
assert.ok(faviconSvg.includes("LAB"));
assert.ok(promptsHtml.includes("小莫聊AI") && promptsHtml.includes("📋 一键抄作业"));
assert.ok(jsOut.includes("✓ 已抄走！直接粘贴投产"));
assert.ok(radar1123Html.includes("小莫聊AI") && interview1123Html.includes("小莫聊AI"));

for (const [ep, rel] of Object.entries(epRoutes)) {
  const fullUrl = `https://ai.joshlabs.app/${rel}/`;
  assert.ok(sitemapXml.includes(fullUrl), `sitemap.xml must include ${fullUrl}`);
  assert.ok(rssXml.includes(fullUrl), `rss.xml must include ${fullUrl}`);
  assert.ok(coursesHubHtml.includes(`/${rel}/`), `Courses hub must list ${ep}`);
  assert.ok(llmsTxt.includes(`/${rel}/`), `llms.txt must index ${ep}`);
  assert.ok(epHtmls[ep].includes(config.episodes[ep].youtubeVideoId), `${ep} HTML must embed ${config.episodes[ep].youtubeVideoId}`);
  assert.ok(epHtmls[ep].includes("copy-prompt-btn"), `${ep} HTML must render copy-prompt-btn`);
}

assert.ok(interviewsHubHtml.includes("/interviews/2026-11-25-anthropic-lamis-context-dreaming-talk/"));
assert.ok(radarHubHtml.includes("/radar/2026-11-25-claude-desktop-apps-mcp-skills-shellbench/"));
assert.ok(robotsTxt.includes("https://ai.joshlabs.app/sitemap.xml"));
assert.ok(!sitemapXml.includes("pages.dev") && !homeHtml.includes("pages.dev"));
assert.ok(!radar1125Html.includes('summary: "过去 24 小时') && !radar1124Html.includes('summary: "过去 24 小时'));
assert.ok(!llmsFullTxt.includes("deprecated: false"));
assert.ok(!sitemapXml.includes("ep001-silicon-valley-100x-ai-workflow") && !rssXml.includes("ep001-silicon-valley-100x-ai-workflow"));

// 4. Zero forbidden old-brand terms, zero case-insensitive Josh/JOSHUA & broken link check across ALL dist files
const distFiles = collectDistTextFiles(distDir);
for (const file of distFiles) {
  const rel = path.relative(distDir, file);
  const content = fs.readFileSync(file, "utf8");
  for (const term of FORBIDDEN_TERMS) {
    assert.ok(!content.includes(term), `Forbidden legacy term "${term}" found in dist/${rel}`);
  }
  assert.ok(!/ai\s*insider\s*lab/i.test(content), `Forbidden "AI Insider Lab" found in dist/${rel}`);
  assert.ok(!containsForbiddenPersonalName(content), `Forbidden personal name found in dist/${rel}`);
  if (rel.endsWith(".html")) {
    for (const m of content.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
      const urlPath = m[1];
      const diskCandidate = urlPath.endsWith("/")
        ? path.join(distDir, urlPath, "index.html")
        : path.join(distDir, urlPath);
      assert.ok(fs.existsSync(diskCandidate), `Broken internal link "${urlPath}" in dist/${rel}`);
    }
  }
}

// 5. Verify aligned EP001 / EP002 / EP003 content, durations & chapters
assert.equal((epHtmls.EP001.match(/<section class="prompt-card"/g) || []).length, 3, "EP001 must render 3 SOP cards");
assert.equal(config.episodes.EP001.duration, "08:40");
for (const stamp of ["08:40", "00:00", "00:52", "01:27", "02:48", "04:18", "05:14", "07:19"]) {
  assert.ok(epHtmls.EP001.includes(stamp), `EP001 must render calibrated timestamp ${stamp}`);
}
assert.ok(epHtmls.EP001.includes('data-source-md="03-前沿实战课程/EP001-AI安全与普通人三步自测防翻车SOP.md"'));

assert.ok((epHtmls.EP002.match(/<section class="prompt-card"/g) || []).length >= 1, "EP002 must render >= 1 SOP card");
assert.equal(config.episodes.EP002.duration, "10:59");
for (const stamp of ["10:59", "00:00", "01:09", "03:04", "04:44", "06:37", "08:21", "09:30"]) {
  assert.ok(epHtmls.EP002.includes(stamp), `EP002 must render calibrated timestamp ${stamp}`);
}
assert.ok(epHtmls.EP002.includes('data-source-md="03-前沿实战课程/EP002-三巨头多模型分工路由SOP.md"'));

assert.equal((epHtmls.EP003.match(/<section class="prompt-card"/g) || []).length, 3, "EP003 must render 3 SOP cards");
assert.equal(config.episodes.EP003.duration, "11:35");
for (const stamp of ["11:35", "00:00", "01:21", "03:12", "05:03", "08:03", "08:43", "10:25"]) {
  assert.ok(epHtmls.EP003.includes(stamp), `EP003 must render calibrated timestamp ${stamp}`);
}
assert.ok(epHtmls.EP003.includes('data-source-md="03-前沿实战课程/EP003-Claude桌面软件零代码打包与三道权限锁SOP.md"'));

const hubPromptMatches = promptsHtml.match(/<section class="prompt-card"/g) || [];
assert.equal(hubPromptMatches.length, versionJson.prompts);

function assertJsonLdTypes(html, label, requiredTypes) {
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(m, `${label} must embed JSON-LD script`);
  const types = (JSON.parse(m[1])["@graph"] || []).map((node) => node["@type"]);
  for (const t of requiredTypes) assert.ok(types.includes(t), `${label} JSON-LD @graph must contain ${t}`);
}

assertJsonLdTypes(epHtmls.EP001, "EP001", ["BreadcrumbList", "Article", "HowTo", "FAQPage", "VideoObject"]);
assertJsonLdTypes(epHtmls.EP002, "EP002", ["BreadcrumbList", "Article", "VideoObject"]);
assertJsonLdTypes(epHtmls.EP003, "EP003", ["BreadcrumbList", "Article", "VideoObject"]);
assertJsonLdTypes(radar1125Html, "2026-11-25 Radar", ["BreadcrumbList", "Article", "HowTo", "FAQPage"]);
assertJsonLdTypes(talk1125Html, "2026-11-25 Talk", ["BreadcrumbList", "Article"]);

// 6. Search index, Cache Headers & Version Manifest checks
assert.equal(versionJson.schema, 1);
assert.ok(versionJson.articles >= 14, `Expected >= 14 active articles (got ${versionJson.articles})`);
assert.match(versionJson.build, /^\d+\.\d+\.\d+-[0-9a-f]{8}$/);
assert.ok(homeHtml.includes(`data-build-id="${versionJson.build}"`));
assert.ok(headersTxt.includes("CDN-Cache-Control: public, max-age=300"));
assert.ok(headersTxt.includes("/web-version.json") && headersTxt.includes("no-store"));
assert.ok(headersTxt.includes("immutable"));
assert.ok(searchJson.count >= 50);
assert.ok(robotsTxt.includes("OAI-SearchBot") && llmsTxt.includes("SOP 模板库"));

// 7. Removed utility bar (2026-11-29)
for (const needle of ['id="cx-code-probe-btn"', 'id="site-version-badge"', "mobile-model", "手机模型", "Alt+Shift+C"]) {
  assert.ok(!homeHtml.includes(needle) && !epHtmls.EP003.includes(needle), `Removed item ${needle} found`);
}
assert.ok(homeHtml.includes('id="site-update-pill"'));
assert.ok(!jsOut.includes("KeyC") && !jsOut.includes("mobile-model"));
assert.ok(jsOut.includes("/web-version.json"));
assert.ok(!cssOut.includes("mobile-model") && !cssOut.includes("cx-code-probe"));

console.log(
  `✅ 《小莫聊AI》（XIAOMO TALKS）全站产物、0旧品牌词、0真名泄漏、EP001–EP009对齐与缓存优化冒烟全绿（build=${versionJson.build} · 文章=${versionJson.articles}篇 · 抄作业模板=${versionJson.prompts}份 · 扫描文件=${distFiles.length}个 · 索引=${searchJson.count}条）`
);
