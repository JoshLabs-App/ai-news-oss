/**
 * src/builder/page-templates.mjs — Home, Article Detail, Category Hubs & SOP Prompts Hub Builders
 */
import { renderArticleCard, renderLayout, renderYoutubeCompanionCard } from "./components.mjs";
import { renderPromptCodeHtml } from "./markdown.mjs";
import { buildArticleJsonLd } from "./seo-assets.mjs";
import { escapeHtml } from "./utils.mjs";

export function buildArticlePageHtml(article, allArticles, ctx) {
  const { config, siteUrl, buildMeta } = ctx;

  const tocItemsHtml = article.toc
    .map((t) => `<li><a class="toc-link ${t.level === 3 ? "toc-h3" : ""}" href="#${t.anchor}">${escapeHtml(t.text)}</a></li>`)
    .join("");

  const mobileTocHtml =
    article.toc.length > 0
      ? `<details class="mobile-toc" data-cx-src="src/builder/page-templates.mjs#mobileToc">
          <summary>📑 快速跳读本篇目录（${article.toc.length} 节${
          article.prompts.length > 0 ? ` · 含 ${article.prompts.length} 份可抄作业模板` : ""
        }）</summary>
          <ul>
            ${article.prompts
              .map((p) => `<li><a href="#${p.id}"><strong>📋 抄作业 #${p.index}：${escapeHtml(p.title)}</strong></a></li>`)
              .join("")}
            ${article.toc
              .filter((t) => t.level === 2)
              .map((t) => `<li><a href="#${t.anchor}">${escapeHtml(t.text)}</a></li>`)
              .join("")}
          </ul>
        </details>`
      : "";

  const sidebarPromptQuickBox =
    article.prompts.length > 0
      ? `<div class="sidebar-card sidebar-card-prompt" data-cx-src="src/builder/page-templates.mjs#sidebarPromptBox">
          <h2 class="sidebar-heading sidebar-heading-emerald">📋 本期抄作业模板直达</h2>
          <ul class="toc-list">
            ${article.prompts
              .map((p) => `<li><a class="toc-link toc-link-strong" href="#${p.id}">#${p.index} ${escapeHtml(p.title)}</a></li>`)
              .join("")}
          </ul>
        </div>`
      : "";

  const related = allArticles.filter((a) => a.id !== article.id).slice(0, 2);
  const relatedHtml =
    related.length > 0
      ? `<section class="related-section" data-cx-src="src/builder/page-templates.mjs#relatedSection" aria-label="延伸阅读">
          <div class="section-head">
            <div>
              <h2 class="section-title">延伸研读 · 同期实测工作流</h2>
              <p class="section-sub">交叉核验官方技术报告、硅谷原版访谈与真机压测数据</p>
            </div>
          </div>
          <div class="cards-grid-2">
            ${related.map(renderArticleCard).join("")}
          </div>
        </section>`
      : "";

  const contentHtml = `
<div class="article-shell" data-cx-src="src/builder/page-templates.mjs#buildArticlePageHtml">
  <div class="container">
    <nav class="breadcrumb" aria-label="面包屑导航">
      <a href="/">首页</a>
      <span>/</span>
      <a href="/${article.category.slugPrefix}/">${escapeHtml(article.category.shortTitle)}</a>
      <span>/</span>
      <span>工作流正文</span>
    </nav>

    <div class="article-layout">
      <article class="article-main">
        <header class="article-header">
          <div class="article-meta-bar">
            <span class="badge badge-${article.categoryKey}">${escapeHtml(article.category.badge)}</span>
            ${
              article.prompts.length > 0
                ? `<span class="badge badge-prompt-count">📋 内含 ${article.prompts.length} 份一键抄作业模板</span>`
                : ""
            }
            <span class="meta-text">核验日期：${escapeHtml(article.date)} · 预计精读 ${article.readMinutes} 分钟</span>
          </div>
          <h1 class="article-h1">${escapeHtml(article.title)}</h1>
          ${article.leadHtml ? `<div class="article-lead-box">${article.leadHtml}</div>` : ""}
        </header>

        ${renderYoutubeCompanionCard(article, config)}
        ${mobileTocHtml}

        <div class="prose" data-cx-src="src/builder/markdown.mjs#compileMarkdownDocument">
          ${article.bodyHtml}
        </div>

        ${relatedHtml}
      </article>

      <aside class="article-sidebar" aria-label="文章目录与频道入口">
        ${sidebarPromptQuickBox}
        ${
          tocItemsHtml
            ? `<div class="sidebar-card">
                <h2 class="sidebar-heading">📑 本篇章节目录</h2>
                <ul class="toc-list">${tocItemsHtml}</ul>
              </div>`
            : ""
        }
        <div class="sidebar-card">
          <h2 class="sidebar-heading">🔬 ${escapeHtml(config.shortName)}</h2>
          <p class="sidebar-note">${escapeHtml(config.youtube.defaultBannerNote)}</p>
          <a class="btn-yt-sub btn-yt-sub-full" href="${escapeHtml(config.youtube.subscribeUrl)}" target="_blank" rel="noopener noreferrer">
            ▶️ 订阅《${escapeHtml(config.youtube.channelName)}》频道
          </a>
        </div>
      </aside>
    </div>
  </div>
</div>`;

  const ogImageUrl =
    article.videoMeta && article.videoMeta.coverPublicUrl ? `${siteUrl}${article.videoMeta.coverPublicUrl}` : "";

  return renderLayout({
    config,
    siteUrl,
    buildMeta,
    pageTitle: article.title,
    description: article.seoDescription,
    canonicalUrl: article.canonicalUrl,
    ogType: "article",
    ogImageUrl,
    activeNav: article.categoryKey,
    sourceMd: article.sourceRelPath,
    jsonLd: buildArticleJsonLd(article, config, siteUrl),
    contentHtml
  });
}

function renderSpotlightPointsHtml(course) {
  const configured = course.videoMeta && Array.isArray(course.videoMeta.spotlightPoints) ? course.videoMeta.spotlightPoints : [];
  if (configured.length > 0) {
    return configured
      .map((pt) => `<li><strong>${escapeHtml(pt.lead)}</strong>：${escapeHtml(pt.body)}</li>`)
      .join("");
  }
  return course.prompts
    .slice(0, 3)
    .map((p) => `<li><strong>模板 #${p.index}</strong>：${escapeHtml(p.title)}</li>`)
    .join("");
}

export function buildHomePageHtml(allArticles, allPrompts, ctx) {
  const { config, siteUrl, buildMeta } = ctx;
  const englishBadge = config.englishBadge || "XIAOMO TALKS";
  const courseArticles = allArticles.filter((a) => a.categoryKey === "courses");
  const featuredCourse = courseArticles[0] || allArticles[0];
  const secondaryCourse = courseArticles[1] || null;
  const shelfPrompts = allPrompts.slice(0, 4);
  const shelfGridClass = shelfPrompts.length === 3 ? "prompt-shelf-grid prompt-shelf-grid-3" : "prompt-shelf-grid";
  const homeJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: config.siteName,
        alternateName: [config.shortName, englishBadge],
        url: `${siteUrl}/`,
        inLanguage: "zh-CN",
        description: config.description
      },
      {
        "@type": "Organization",
        name: config.siteName,
        alternateName: englishBadge,
        url: `${siteUrl}/`,
        sameAs: [config.youtube.channelUrl]
      }
    ]
  };

  const episodeStripHtml =
    courseArticles.length > 1
      ? `<div class="hero-episode-strip" aria-label="节目期数直达">
          ${courseArticles
            .slice(0, 3)
            .map((ep, idx) => {
              const epTitle = (ep.videoMeta && ep.videoMeta.videoTitle) || ep.title;
              const pillCls = idx === 0 ? "hero-ep-pill hero-ep-pill-latest" : "hero-ep-pill";
              const tag = idx === 0 ? `🔬 最新 ${ep.epCode || ""}` : `📌 ${ep.epCode || "往期"}`;
              return `<a class="${pillCls}" data-cx-nav-id="hero-ep-${(ep.epCode || idx).toLowerCase()}" href="${ep.urlPath}"><strong>${escapeHtml(tag.trim())}</strong><span>${escapeHtml(epTitle)}</span></a>`;
            })
            .join("")}
        </div>`
      : "";

  const promptShelfHtml = shelfPrompts
    .map(
      (p) => `
      <div class="prompt-mini-card" data-cx-src="src/builder/page-templates.mjs#promptShelf">
        <div>
          <div class="prompt-mini-top">
            <h3 class="prompt-mini-title"><a href="${p.articleUrl}">#${p.index} ${escapeHtml(p.title)}</a></h3>
            <span class="badge badge-prompt-count">10秒抄作业</span>
          </div>
          <pre class="prompt-mini-preview">${escapeHtml(p.raw.slice(0, 160))}${p.raw.length > 160 ? "…" : ""}</pre>
        </div>
        <div class="prompt-mini-actions">
          <a class="prompt-mini-link" href="${p.articleUrl}">查看完整实测与验毒红线 →</a>
          <button type="button" class="copy-prompt-btn copy-prompt-btn-sm" data-copy-raw="${escapeHtml(p.raw)}">📋 一键抄作业</button>
        </div>
      </div>`
    )
    .join("");

  const contentHtml = `
<section class="hero-section" data-cx-src="src/builder/page-templates.mjs#buildHomePageHtml">
  <div class="container">
    <div class="hero-grid">
      <div>
        <span class="hero-eyebrow">[ ${escapeHtml(englishBadge)} ] ${escapeHtml(config.shortName)} · ${escapeHtml(config.tagline)}</span>
        <h1 class="hero-title">莫焦虑，<br>一起学会用 AI。</h1>
        <p class="hero-desc">
          滤掉喧嚣、焦虑与二手噱头。《${escapeHtml(config.shortName)}》把 AI 工具、工作流、方法论与一手评测报告抓回来，先用真实业务试毒跑通、一层层掰开讲透，再沉淀为可直接粘贴投产的 <strong>三明治防翻车办公工作台、三层纯 Markdown 记忆仓、Dreaming 批卷 Diff 提案器、CONTEXT.md 与双窗质检 SKILL.md</strong>。
        </p>
        <div class="hero-cta-row">
          ${
            featuredCourse
              ? `<a class="btn-primary" data-cx-nav-id="hero-featured-course" href="${featuredCourse.urlPath}">🛠️ 最新 ${escapeHtml(featuredCourse.epCode || "主推")} 专题 · 一键抄作业 ${featuredCourse.prompts.length} 份模板</a>`
              : ""
          }
          <a class="btn-secondary" data-cx-nav-id="hero-prompts-hub" href="/prompts/">📋 打开全站 SOP 抄作业库（${allPrompts.length} 份）</a>
        </div>
        ${episodeStripHtml}
        <div class="hero-trust-list">
          <span class="hero-trust-item">✅ 一手原版逐帧核验 + 真实业务同题压测</span>
          <span class="hero-trust-item">✅ 试通的给你抄 · 试不通的告诉你为什么</span>
          <span class="hero-trust-item">✅ 配套 YouTube《${escapeHtml(config.shortName)}》深度实测成片</span>
        </div>
      </div>

      ${
        featuredCourse
          ? `<div class="hero-spotlight" data-cx-src="src/builder/page-templates.mjs#heroSpotlight">
              <div>
                <div class="spotlight-head">
                  <span class="badge badge-courses">🔬 研究所最新实测主推 · ${escapeHtml(featuredCourse.epCode || "精选")}</span>
                  <span class="card-date">${escapeHtml(featuredCourse.date)}</span>
                </div>
                <h2 class="spotlight-title"><a href="${featuredCourse.urlPath}">${escapeHtml(featuredCourse.title)}</a></h2>
                <ul class="spotlight-points">
                  ${renderSpotlightPointsHtml(featuredCourse)}
                </ul>
              </div>
              <div class="spotlight-foot">
                <span>内含 <strong>${featuredCourse.prompts.length} 份</strong> 一键抄作业 SOP 模板</span>
                <div class="spotlight-foot-links">
                  ${
                    secondaryCourse
                      ? `<a class="spotlight-prev-link" href="${secondaryCourse.urlPath}">上期 ${escapeHtml(secondaryCourse.epCode || "精选")} →</a>`
                      : ""
                  }
                  <a class="spotlight-cta-link" href="${featuredCourse.urlPath}">立即抄作业 →</a>
                </div>
              </div>
            </div>`
          : ""
      }
    </div>
  </div>
</section>

<section class="main-section" data-cx-src="src/builder/page-templates.mjs#homePromptShelfSection" aria-label="工业级 SOP 抄作业专区">
  <div class="container">
    <div class="section-head">
      <div>
        <h2 class="section-title">📋 视频同款现成工作流 · 10 秒一键抄作业</h2>
        <p class="section-sub">从 YouTube《${escapeHtml(config.shortName)}》过来的朋友，点绿色「📋 一键抄作业」按钮即可复制完整模板至 ChatGPT / Claude / Gemini</p>
      </div>
      <a class="section-more" href="/prompts/">查看全部 ${allPrompts.length} 份抄作业模板 →</a>
    </div>
    <div class="${shelfGridClass}">
      ${promptShelfHtml}
    </div>
  </div>
</section>

<section class="main-section" data-cx-src="src/builder/page-templates.mjs#homeColumnsSection" aria-label="三大核心栏目最新实战">
  <div class="container">
    <div class="section-head">
      <div>
        <h2 class="section-title">📚 三大栏目最新核验工作流与雷达</h2>
        <p class="section-sub">🛠️ 工业级实战 SOP · 📡 一手硅谷雷达 · 🎙️ 闭门访谈拆解，一源多用自动同步</p>
      </div>
    </div>
    <div class="cards-grid">
      ${allArticles.map(renderArticleCard).join("")}
    </div>
  </div>
</section>`;

  return renderLayout({
    config,
    siteUrl,
    buildMeta,
    pageTitle: config.siteName,
    description: config.description,
    canonicalUrl: `${siteUrl}/`,
    ogType: "website",
    activeNav: "home",
    jsonLd: homeJsonLd,
    contentHtml
  });
}

export function buildCategoryPageHtml(catKey, catMeta, articles, ctx) {
  const { config, siteUrl, buildMeta } = ctx;
  const catArticles = articles.filter((a) => a.categoryKey === catKey);
  const canonicalUrl = `${siteUrl}/${catMeta.slugPrefix}/`;

  const contentHtml = `
<section class="main-section" data-cx-src="src/builder/page-templates.mjs#buildCategoryPageHtml">
  <div class="container">
    <nav class="breadcrumb" aria-label="面包屑导航">
      <a href="/">首页</a>
      <span>/</span>
      <span>${escapeHtml(catMeta.shortTitle)}</span>
    </nav>
    <div class="section-head">
      <div>
        <span class="badge badge-${catKey} badge-spaced">${escapeHtml(catMeta.badge)}</span>
        <h1 class="section-title section-title-lg">${escapeHtml(catMeta.shortTitle)}（共 ${catArticles.length} 篇）</h1>
        <p class="section-sub">${escapeHtml(catMeta.description)}</p>
      </div>
    </div>
    <div class="cards-grid-2">
      ${catArticles.map(renderArticleCard).join("")}
    </div>
  </div>
</section>`;

  return renderLayout({
    config,
    siteUrl,
    buildMeta,
    pageTitle: `${catMeta.shortTitle} — ${config.siteName}`,
    description: catMeta.description,
    canonicalUrl,
    activeNav: catKey,
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: `${catMeta.shortTitle} | ${config.siteName}`,
      description: catMeta.description,
      url: canonicalUrl
    },
    contentHtml
  });
}

export function buildPromptsHubHtml(allPrompts, ctx) {
  const { config, siteUrl, buildMeta } = ctx;
  const canonicalUrl = `${siteUrl}/prompts/`;
  const cardsHtml = allPrompts
    .map(
      (p, idx) => `
      <section class="prompt-card" id="hub-prompt-${idx + 1}" data-cx-src="src/builder/page-templates.mjs#buildPromptsHubHtml">
        <div class="prompt-card-header">
          <div class="prompt-card-info">
            <span class="prompt-card-eyebrow">${escapeHtml(p.badge)} · 出自《${escapeHtml(p.articleTitle)}》</span>
            <strong class="prompt-card-title">${escapeHtml(p.title)}</strong>
          </div>
          <button type="button" class="copy-prompt-btn" data-cx-nav-id="hub-copy-prompt-${idx + 1}" data-copy-target="hub-code-${idx + 1}">📋 一键抄作业</button>
        </div>
        <pre class="prompt-pre"><code id="hub-code-${idx + 1}">${renderPromptCodeHtml(p.raw)}</code></pre>
        <div class="prompt-card-foot">
          <a class="prompt-card-foot-link" href="${p.articleUrl}">📖 查看配套实测步骤与验毒红线 →</a>
          <span>直接粘贴至 ChatGPT / Claude / Gemini 项目区</span>
        </div>
      </section>`
    )
    .join("");

  const contentHtml = `
<section class="main-section" data-cx-src="src/builder/page-templates.mjs#buildPromptsHubHtml">
  <div class="container container-narrow">
    <nav class="breadcrumb" aria-label="面包屑导航">
      <a href="/">首页</a>
      <span>/</span>
      <span>SOP 抄作业库</span>
    </nav>
    <span class="badge badge-prompt-count badge-spaced">📋 YouTube《${escapeHtml(config.shortName)}》配套抄作业专区</span>
    <h1 class="section-title section-title-lg">全站实测工作流 SOP 抄作业库（共 ${allPrompts.length} 份）</h1>
    <p class="section-sub section-sub-spaced">
      汇总《${escapeHtml(config.shortName)}》经真实业务试毒跑通的全部三明治防翻车办公工作台、三层纯 Markdown 记忆仓、错峰 Dreaming 批卷 Diff 提案器、业务上下文仓（CONTEXT.md）与双窗红蓝质检官（SKILL.md）纯文本模板。手机与电脑点「📋 一键抄作业」，替换高亮【括号槽位】即可直接投产。
    </p>
    ${cardsHtml}
  </div>
</section>`;

  return renderLayout({
    config,
    siteUrl,
    buildMeta,
    pageTitle: "前沿 AI 工作流 SOP 抄作业库（三明治防崩 / 三层记忆仓 / CONTEXT.md 一键抄作业）",
    description: `汇总 ${config.shortName}（${config.englishBadge || "XIAOMO TALKS"}）全部经真实业务实测去水的零代码工作流模板：三明治防翻车工作台、Anthropic 三层纯 Markdown 记忆仓、Dreaming 批卷 Diff 提案器、CONTEXT.md 与红蓝质检官 SKILL.md。`,
    canonicalUrl,
    activeNav: "prompts",
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: `前沿 AI 工作流 SOP 抄作业库 | ${config.siteName}`,
      url: canonicalUrl
    },
    contentHtml
  });
}
