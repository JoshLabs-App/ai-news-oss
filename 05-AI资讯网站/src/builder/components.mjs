/**
 * src/builder/components.mjs — Shared Layout Shell, Header, Footer Tools,
 * Bidirectional YouTube Funnel Card & Article Summary Card
 */
import { escapeHtml } from "./utils.mjs";

const THEME_INIT_SCRIPT = `<script>(function(){try{var s=localStorage.getItem('ai_site_theme');var d=s?s==='dark':window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches;if(d)document.documentElement.setAttribute('data-theme','dark');}catch(e){}})();</script>`;

export function renderLayout({
  config,
  siteUrl,
  buildMeta,
  pageTitle,
  description,
  canonicalUrl,
  ogType = "website",
  ogImageUrl = "",
  activeNav = "home",
  sourceMd = "",
  jsonLd,
  contentHtml
}) {
  const fullTitle = pageTitle.includes(config.shortName) ? pageTitle : `${pageTitle} | ${config.siteName}`;
  const assetVer = encodeURIComponent(buildMeta.shortHash);
  const ogImage = ogImageUrl ? `${ogImageUrl}?v=${assetVer}` : `${siteUrl}/assets/og-cover.svg?v=${assetVer}`;
  const jsonLdScript = jsonLd
    ? `<script type="application/ld+json">${JSON.stringify(jsonLd).replace(/</g, "\\u003c")}</script>`
    : "";
  const sourceAttr = sourceMd ? ` data-source-md="${escapeHtml(sourceMd)}"` : "";
  const englishBadge = config.englishBadge || "XIAOMO TALKS";

  return `<!DOCTYPE html>
<html lang="zh-CN" data-build-id="${escapeHtml(buildMeta.buildId)}" data-asset-ver="${escapeHtml(assetVer)}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(fullTitle)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <meta property="og:locale" content="zh_CN">
  <meta property="og:type" content="${escapeHtml(ogType)}">
  <meta property="og:site_name" content="${escapeHtml(config.siteName)}">
  <meta property="og:title" content="${escapeHtml(fullTitle)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:image" content="${escapeHtml(ogImage)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(fullTitle)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${escapeHtml(ogImage)}">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg?v=${assetVer}">
  <link rel="alternate" type="application/rss+xml" title="${escapeHtml(config.siteName)} RSS" href="/rss.xml">
  <link rel="alternate" type="text/plain" title="LLMs Context" href="/llms.txt">
  ${THEME_INIT_SCRIPT}
  ${buildMeta.inlineCss ? `<style>${buildMeta.inlineCss}</style>` : `<link rel="stylesheet" href="/assets/styles.css?v=${assetVer}">`}
  ${jsonLdScript}
</head>
<body${sourceAttr}>
  <header class="site-header" data-cx-src="src/builder/components.mjs#renderLayout">
    <div class="container">
      <div class="header-top">
        <a class="brand-link" href="/" data-cx-nav-id="brand-home">
          <span class="brand-mark">LAB</span>
          <span>${escapeHtml(config.shortName)}</span>
          <span class="brand-sub">${escapeHtml(englishBadge)} · 10 秒一键抄作业</span>
        </a>

        <div class="search-wrapper" role="search" data-cx-src="src/client/01-core-search.js#runSearch">
          <div class="search-input-box">
            <span class="search-icon" aria-hidden="true">🔍</span>
            <input
              id="site-search-input"
              class="search-input"
              data-cx-nav-id="site-search"
              type="search"
              autocomplete="off"
              placeholder="秒搜抄作业模板：防误付排雷、三明治工作台、Dreaming批卷、CONTEXT.md…"
              aria-label="站内全文与抄作业模板即时搜索"
            >
            <button id="site-search-clear" class="search-clear" type="button" aria-label="清空搜索">✕</button>
            <kbd class="search-kbd">/</kbd>
          </div>
          <div id="site-search-dropdown" class="search-dropdown" role="listbox" aria-label="搜索结果"></div>
        </div>

        <div class="header-actions">
          <button id="theme-toggle" class="theme-toggle" data-cx-nav-id="theme-toggle" type="button" aria-label="切换深浅色">
            <span aria-hidden="true">🌙</span><span class="theme-label">深色</span>
          </button>
          <a class="yt-header-btn" data-cx-nav-id="header-yt-sub" href="${escapeHtml(config.youtube.subscribeUrl)}" target="_blank" rel="noopener noreferrer">
            ▶ 订阅频道
          </a>
        </div>
      </div>
    </div>

    <div class="nav-strip-wrap">
      <div class="container">
        <nav class="nav-strip" aria-label="主栏目导航">
          <a class="nav-pill ${activeNav === "home" ? "active" : ""}" data-cx-nav-id="nav-home" href="/">🏠 工作流总览</a>
          <a class="nav-pill ${activeNav === "courses" ? "active" : ""}" data-cx-nav-id="nav-courses" href="/courses/">🛠️ 工业级实战 SOP</a>
          <a class="nav-pill ${activeNav === "radar" ? "active" : ""}" data-cx-nav-id="nav-radar" href="/radar/">📡 一手硅谷雷达</a>
          <a class="nav-pill ${activeNav === "interviews" ? "active" : ""}" data-cx-nav-id="nav-interviews" href="/interviews/">🎙️ 闭门访谈拆解</a>
          <a class="nav-pill ${activeNav === "prompts" ? "active" : ""}" data-cx-nav-id="nav-prompts" href="/prompts/">📋 SOP 抄作业库</a>
        </nav>
      </div>
    </div>
  </header>

  <main>
    ${contentHtml}
  </main>

  <footer class="site-footer" data-cx-src="src/builder/components.mjs#renderFooter">
    <div class="container">
      <div class="footer-grid">
        <div>
          <strong class="footer-brand-title">${escapeHtml(config.siteName)}</strong>
          <p class="footer-brand-desc">${escapeHtml(englishBadge)} · ${escapeHtml(config.tagline)}</p>
        </div>
        <div class="footer-links">
          <a href="/courses/">工业级实战 SOP</a>
          <a href="/radar/">一手硅谷雷达</a>
          <a href="/interviews/">闭门访谈拆解</a>
          <a href="/prompts/">SOP 抄作业库</a>
          <a href="/rss.xml">RSS</a>
          <a href="/sitemap.xml">Sitemap</a>
          <a href="/llms.txt">LLMs.txt</a>
          <a href="${escapeHtml(config.youtube.channelUrl)}" target="_blank" rel="noopener noreferrer">YouTube《${escapeHtml(config.youtube.channelName)}》</a>
        </div>
      </div>

      <div class="footer-update-row" data-cx-src="src/client/02-silent-update.js">
        <button id="site-update-pill" type="button" class="site-update-pill" data-cx-nav-id="version-refresh" hidden>
          ✨ 已更新工作流 · 点此刷新
        </button>
      </div>
    </div>
  </footer>

  <div id="copy-toast" class="copy-toast" role="status" aria-live="polite"></div>
  <script src="/assets/client.js?v=${assetVer}" defer></script>
</body>
</html>`;
}

export function renderYoutubeCompanionCard(article, config) {
  const vm = article.videoMeta || {};
  const videoId = String(vm.youtubeVideoId || "").trim();
  const coverUrl = String(vm.coverPublicUrl || "").trim();
  const epLabel = article.epCode ? `${article.epCode} 实测成片` : "研究所深度实测";
  const videoTitle = vm.videoTitle || article.title;
  const duration = vm.duration || "02:55";
  const firstPromptHref = article.prompts.length > 0 ? `#${article.prompts[0].id}` : "/prompts/";

  if (article.categoryKey !== "courses" && !videoId) {
    return `
<aside class="yt-companion-card" data-cx-src="src/builder/components.mjs#renderYoutubeCompanionCard" aria-label="YouTube 频道导流卡">
  <div class="yt-card-top">
    <span class="yt-pill">🎬 ${escapeHtml(config.shortName)} · 视频选题同步</span>
    <span class="yt-duration">真实业务实测 + 10秒一键抄作业</span>
  </div>
  <p class="yt-card-desc">
    本篇一手调研已纳入 <strong>《${escapeHtml(config.youtube.channelName)}》</strong> 实测选题库：滤掉营销水分，把全球最前沿的 AI 玩法拿真实业务跑通讲透，沉淀为可一键抄作业的零代码模板。
  </p>
  <div class="yt-card-actions">
    <a class="btn-yt-sub" href="${escapeHtml(config.youtube.subscribeUrl)}" target="_blank" rel="noopener noreferrer">▶️ 去 YouTube 订阅《${escapeHtml(config.youtube.channelName)}》</a>
    <a class="btn-jump-prompts" href="/prompts/">📋 打开全站 SOP 抄作业库</a>
  </div>
</aside>`;
  }

  let embedBlock = "";
  if (videoId) {
    embedBlock = `<div class="yt-embed-frame">
        <iframe
          src="https://www.youtube-nocookie.com/embed/${escapeHtml(videoId)}?rel=0"
          title="${escapeHtml(videoTitle)}"
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowfullscreen
        ></iframe>
      </div>`;
  } else if (coverUrl) {
    embedBlock = `<div class="yt-embed-frame">
        <img
          class="yt-cover-img"
          src="${escapeHtml(coverUrl)}"
          alt="${escapeHtml(videoTitle)} — 《${escapeHtml(config.shortName)}》${escapeHtml(article.epCode || "")} 实测封面"
          width="1280"
          height="720"
          loading="eager"
          decoding="async"
        >
      </div>`;
  }

  const chaptersHtml =
    Array.isArray(vm.highlights) && vm.highlights.length > 0
      ? `<div class="yt-chapters">
          ${vm.highlights
            .map((h) => `<div class="yt-chapter-item"><span class="yt-time">${escapeHtml(h.time)}</span><span>${escapeHtml(h.label)}</span></div>`)
            .join("")}
        </div>`
      : "";

  const statusDesc = videoId
    ? `边看《${config.shortName}》同题真机实测成片，边在下方 10 秒一键抄作业完整 SOP 模板：`
    : vm.statusText || `本期《${config.shortName}》深度实测成片即将上线 · 下方可直接一键抄作业全套工业级 SOP 模板：`;

  return `
<section class="yt-companion-card" data-cx-src="src/builder/components.mjs#renderYoutubeCompanionCard" aria-label="本期配套实测视频导览">
  <div class="yt-card-top">
    <span class="yt-pill">🎬 ${escapeHtml(config.shortName)} · ${escapeHtml(epLabel)}</span>
    <span class="yt-duration">⏱️ 成片时长 ${escapeHtml(duration)}</span>
  </div>
  <h2 class="yt-card-title">${escapeHtml(videoTitle)}</h2>
  <p class="yt-card-desc">${escapeHtml(statusDesc)}</p>
  ${embedBlock}
  ${chaptersHtml}
  <div class="yt-card-actions">
    ${
      article.prompts.length > 0
        ? `<a class="btn-jump-prompts" href="${firstPromptHref}">📋 直达文内 ${article.prompts.length} 份模板 · 一键抄作业 ↓</a>`
        : ""
    }
    <a class="btn-yt-sub" href="${escapeHtml(config.youtube.subscribeUrl)}" target="_blank" rel="noopener noreferrer">▶️ 订阅《${escapeHtml(config.youtube.channelName)}》追更实测成片</a>
  </div>
</section>`;
}

export function renderArticleCard(article) {
  const badgeClass = `badge-${article.categoryKey}`;
  const bullets = article.plainSummaryBullets.slice(0, 3);
  const highlightsHtml =
    bullets.length > 0
      ? `<div class="card-highlights">
          ${bullets.map((b) => `<div>• ${escapeHtml(b)}</div>`).join("")}
        </div>`
      : "";

  return `
<article class="article-card" data-cx-src="src/builder/components.mjs#renderArticleCard">
  <div>
    <div class="card-meta-row">
      <span class="badge ${badgeClass}">${escapeHtml(article.category.badge)}</span>
      <span class="card-date">${escapeHtml(article.date)} · ${article.readMinutes} 分钟精读</span>
    </div>
    <h3 class="card-title"><a href="${article.urlPath}">${escapeHtml(article.title)}</a></h3>
    <p class="card-excerpt">${escapeHtml(article.seoDescription)}</p>
    ${highlightsHtml}
  </div>
  <div class="card-footer">
    <a href="${article.urlPath}">阅读全文${article.prompts.length > 0 ? ` · 一键抄作业 ${article.prompts.length} 份模板` : ""} →</a>
    ${article.prompts.length > 0 ? `<span class="badge badge-prompt-count">📋 ${article.prompts.length} 份模板</span>` : ""}
  </div>
</article>`;
}
