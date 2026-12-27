/**
 * src/builder/search-index.mjs — Millisecond Full-Text & SOP Template Search Index Builder
 */

export function buildSearchIndex(allArticles, allPrompts) {
  const items = [];

  for (const p of allPrompts) {
    items.push({
      kind: "prompt",
      title: p.title,
      section: "📋 工业级 SOP 模板",
      badge: "📋 SOP 模板",
      url: p.articleUrl,
      text: p.raw
    });
  }

  for (const a of allArticles) {
    items.push({
      kind: "article",
      title: a.title,
      section: "",
      badge: a.category.badge,
      url: a.urlPath,
      text: `${a.seoDescription} ${a.plainSummaryBullets.join(" ")}`
    });

    for (const sec of a.sectionsForSearch) {
      items.push({
        kind: "section",
        title: a.title,
        section: sec.section,
        badge: a.category.shortTitle,
        url: `${a.urlPath}${sec.anchor}`,
        text: sec.text
      });
    }
  }

  return items;
}

export function serializeSearchBundle(searchItems, builtAt) {
  return {
    jsonFile: JSON.stringify({ generatedAt: builtAt, count: searchItems.length, items: searchItems }, null, 2),
    jsFile: `window.__SITE_SEARCH_INDEX__ = ${JSON.stringify(searchItems)};\n`
  };
}
