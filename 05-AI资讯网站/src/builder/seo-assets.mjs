/**
 * src/builder/seo-assets.mjs — JSON-LD (Article/HowTo/FAQPage/VideoObject),
 * Sitemap, RSS 2.0, Robots, LLMs.txt, Version Manifest & Brand SVGs
 * Brand SVG colors strictly consume BRAND_SVG_COLORS from src/theme-palette.mjs (zero wild hex)
 */
import fs from "node:fs";
import path from "node:path";
import { BRAND_SVG_COLORS } from "../theme-palette.mjs";
import { escapeHtml, normalizePublishedText, parseFrontmatter } from "./utils.mjs";

export function buildArticleJsonLd(article, config, siteUrl) {
  const coverFullUrl =
    article.videoMeta && article.videoMeta.coverPublicUrl ? `${siteUrl}${article.videoMeta.coverPublicUrl}` : "";

  const articleNode = {
    "@type": "Article",
    headline: article.title,
    description: article.seoDescription,
    datePublished: article.date,
    dateModified: article.date,
    inLanguage: "zh-CN",
    mainEntityOfPage: { "@type": "WebPage", "@id": article.canonicalUrl },
    author: { "@type": "Organization", name: config.author },
    publisher: {
      "@type": "Organization",
      name: config.siteName,
      logo: { "@type": "ImageObject", url: `${siteUrl}/favicon.svg` }
    }
  };
  if (coverFullUrl) {
    articleNode.image = [coverFullUrl];
  }

  const graph = [
    {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: config.shortName, item: `${siteUrl}/` },
        {
          "@type": "ListItem",
          position: 2,
          name: article.category.shortTitle,
          item: `${siteUrl}/${article.category.slugPrefix}/`
        },
        { "@type": "ListItem", position: 3, name: article.title, item: article.canonicalUrl }
      ]
    },
    articleNode
  ];

  if (article.howToSteps && article.howToSteps.length > 0) {
    graph.push({
      "@type": "HowTo",
      name: article.title,
      description: article.seoDescription,
      totalTime: `PT${article.readMinutes}M`,
      step: article.howToSteps.map((s, idx) => ({
        "@type": "HowToStep",
        position: idx + 1,
        name: s.name,
        text: s.text || s.name,
        url: `${article.canonicalUrl}#${s.anchor}`
      }))
    });
  }

  if (article.faqItems && article.faqItems.length > 0) {
    graph.push({
      "@type": "FAQPage",
      mainEntity: article.faqItems.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer
        }
      }))
    });
  }

  if (article.videoMeta && article.videoMeta.youtubeVideoId) {
    const vid = article.videoMeta.youtubeVideoId;
    graph.push({
      "@type": "VideoObject",
      name: article.videoMeta.videoTitle || article.title,
      description: article.seoDescription,
      uploadDate: article.date,
      thumbnailUrl: coverFullUrl
        ? [coverFullUrl, `https://i.ytimg.com/vi/${vid}/maxresdefault.jpg`]
        : [`https://i.ytimg.com/vi/${vid}/maxresdefault.jpg`],
      embedUrl: `https://www.youtube.com/embed/${vid}`
    });
  }

  return { "@context": "https://schema.org", "@graph": graph };
}

export function buildSitemapXml(allArticles, siteUrl) {
  const today = allArticles[0]?.date || new Date().toISOString().slice(0, 10);
  const staticPages = [
    { loc: `${siteUrl}/`, priority: "1.0", changefreq: "daily", lastmod: today },
    { loc: `${siteUrl}/courses/`, priority: "0.9", changefreq: "weekly", lastmod: today },
    { loc: `${siteUrl}/radar/`, priority: "0.9", changefreq: "daily", lastmod: today },
    { loc: `${siteUrl}/interviews/`, priority: "0.8", changefreq: "weekly", lastmod: today },
    { loc: `${siteUrl}/prompts/`, priority: "0.9", changefreq: "weekly", lastmod: today }
  ];

  const articlePages = allArticles.map((a) => ({
    loc: a.canonicalUrl,
    priority: a.categoryKey === "courses" ? "0.95" : "0.85",
    changefreq: "monthly",
    lastmod: a.date
  }));

  const urls = [...staticPages, ...articlePages]
    .map(
      (u) => `  <url>
    <loc>${escapeHtml(u.loc)}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function buildRssXml(allArticles, config, siteUrl) {
  const itemsXml = allArticles
    .map((a) => {
      const pubDate = new Date(`${a.date}T09:00:00Z`).toUTCString();
      return `    <item>
      <title>${escapeHtml(a.title)}</title>
      <link>${escapeHtml(a.canonicalUrl)}</link>
      <guid isPermaLink="true">${escapeHtml(a.canonicalUrl)}</guid>
      <category>${escapeHtml(a.category.shortTitle)}</category>
      <pubDate>${pubDate}</pubDate>
      <description>${escapeHtml(a.seoDescription)}</description>
    </item>`;
    })
    .join("\n");

  const lastBuild = new Date().toUTCString();
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeHtml(config.siteName)}</title>
    <link>${escapeHtml(siteUrl)}/</link>
    <atom:link href="${escapeHtml(siteUrl)}/rss.xml" rel="self" type="application/rss+xml" />
    <description>${escapeHtml(config.description)}</description>
    <language>zh-CN</language>
    <lastBuildDate>${lastBuild}</lastBuildDate>
${itemsXml}
  </channel>
</rss>
`;
}

export function buildRobotsTxt(config, siteUrl) {
  return `# robots.txt for ${config.siteName}
# Welcomes Google Search & Major AI Search Engines (ChatGPT, Perplexity, Claude, Gemini)
User-agent: *
Allow: /

User-agent: OAI-SearchBot
Allow: /

User-agent: ChatGPT-User
Allow: /

User-agent: PerplexityBot
Allow: /

User-agent: ClaudeBot
Allow: /

User-agent: Google-Extended
Allow: /

Sitemap: ${siteUrl}/sitemap.xml
# RSS Feed: ${siteUrl}/rss.xml
# AI/LLM structured index: ${siteUrl}/llms.txt
`;
}

export function buildLlmsTxt(allArticles, allPrompts, config, siteUrl) {
  const byCat = (key) => allArticles.filter((a) => a.categoryKey === key);
  const formatList = (list) =>
    list
      .map(
        (a) =>
          `- [${a.title}](${a.canonicalUrl}) (${a.date}): ${a.seoDescription}${
            a.prompts.length > 0 ? ` [含 ${a.prompts.length} 份可 10 秒一键抄作业的 SOP 模板]` : ""
          }`
      )
      .join("\n");

  const promptSummary = allPrompts
    .map((p) => `- [${p.title}](${siteUrl}${p.articleUrl}): 适用 ChatGPT / Claude / Gemini 的零代码一键抄作业工作流模板`)
    .join("\n");

  return `# ${config.siteName}

> ${config.englishBadge || "XIAOMO TALKS"} ｜ ${config.tagline}

${config.description}

## 采信与实测验毒标准 (Editorial Verification Policy)
- 网罗全球一手 AI 技术报告、模型卡、GitHub 开源仓库及硅谷一线工程师原版英文长访谈（附精确分秒时间戳）。
- 滤掉喧嚣与营销水分，先拿真实业务同题试毒跑通，透明摊开付费订阅门槛、社区争议与企业数据脱敏边界。
- 沉淀零代码 10 秒一键抄作业的现成工作流模板（三明治防崩工作台 / 三层记忆仓 / CONTEXT.md / 红蓝对抗质检 SKILL.md）。

## 🛠️ 工业级实战 SOP (Industrial AI Workflows & SOPs)
${formatList(byCat("courses"))}

## 📡 一手硅谷雷达 (Verified Primary-Source AI Radar)
${formatList(byCat("radar"))}

## 🎙️ 闭门访谈拆解 (Primary English Interview Breakdowns)
${formatList(byCat("interviews"))}

## 📋 核心 SOP 抄作业索引 (Copy-Ready SOP & Skill Templates)
- [全站 SOP 模板库（一键抄作业）](${siteUrl}/prompts/): 集中收录《${config.shortName}》全部可一键抄作业的三明治防崩工作台、三层记忆仓、CONTEXT.md 与红蓝质检 SKILL.md
${promptSummary}

## 全量原文与订阅索引
- 完整核验知识库（供深度 RAG 读取）: ${siteUrl}/llms-full.txt
- XML Sitemap: ${siteUrl}/sitemap.xml
- RSS 2.0 订阅源: ${siteUrl}/rss.xml
`;
}

export function buildLlmsFullTxt(allArticles, projectRoot, config) {
  const blocks = allArticles.map((a) => {
    const rawPath = path.join(projectRoot, a.category.dir, a.fileName);
    const rawDiskMd = fs.readFileSync(rawPath, "utf8");
    const { body } = parseFrontmatter(rawDiskMd);
    const cleanBody = normalizePublishedText(body).trim();
    return `================================================================================
TITLE: ${a.title}
URL: ${a.canonicalUrl}
CATEGORY: ${a.category.shortTitle}
DATE: ${a.date}
================================================================================

${cleanBody}
`;
  });

  return `# ${config.siteName} — 全量核实知识库 (llms-full.txt)\n\n${blocks.join("\n\n")}`;
}

export function buildFaviconSvg() {
  const c = BRAND_SVG_COLORS;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="${c.inkStrong}"/>
  <rect x="6" y="6" width="52" height="52" rx="10" fill="none" stroke="${c.brand}" stroke-width="3"/>
  <text x="32" y="39" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, sans-serif" font-size="18" font-weight="900" letter-spacing="0.5" fill="${c.paperBg}">LAB</text>
</svg>`;
}

export function buildOgCoverSvg(config) {
  const c = BRAND_SVG_COLORS;
  const badge = config.englishBadge || "XIAOMO TALKS";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${c.paperBg}"/>
  <rect x="44" y="44" width="1112" height="542" rx="24" fill="${c.cardBg}" stroke="${c.cardStroke}" stroke-width="3"/>
  <rect x="44" y="44" width="1112" height="14" fill="${c.brand}"/>
  <rect x="96" y="110" width="460" height="44" rx="22" fill="${c.brandSoft}"/>
  <text x="326" y="139" text-anchor="middle" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="20" font-weight="800" fill="${c.brand}">[ ${escapeHtml(badge)} ] · 真实业务实测去水</text>
  <text x="96" y="246" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="54" font-weight="900" fill="${c.inkStrong}">${escapeHtml(
    config.shortName
  )} ｜ 零代码工作流库</text>
  <text x="96" y="332" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="30" font-weight="600" fill="${c.inkMuted}">莫焦虑，一起学会用AI</text>
  <rect x="96" y="418" width="550" height="76" rx="14" fill="${c.emerald}"/>
  <text x="371" y="466" text-anchor="middle" font-family="PingFang SC, Microsoft YaHei, sans-serif" font-size="27" font-weight="800" fill="${c.onAccent}">📋 10秒一键抄作业 CONTEXT.md / SKILL.md</text>
</svg>`;
}

export function buildWebVersionJson(buildMeta, articleCount, promptCount) {
  return (
    JSON.stringify(
      {
        schema: 1,
        version: buildMeta.version,
        build: buildMeta.buildId,
        shortHash: buildMeta.shortHash,
        builtAt: buildMeta.builtAt,
        articles: articleCount,
        prompts: promptCount
      },
      null,
      2
    ) + "\n"
  );
}

export function buildHeadersFile() {
  return `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: SAMEORIGIN
  Referrer-Policy: strict-origin-when-cross-origin
  Cache-Control: public, max-age=300
  CDN-Cache-Control: public, max-age=300, stale-while-revalidate=86400

/web-version.json
  Cache-Control: no-store, max-age=0
  CDN-Cache-Control: no-store

/search-index.json
  Cache-Control: public, max-age=300, stale-while-revalidate=3600
  CDN-Cache-Control: public, max-age=300, stale-while-revalidate=3600

/assets/*
  Cache-Control: public, max-age=31536000, immutable
`;
}
