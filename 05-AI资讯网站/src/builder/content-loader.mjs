/**
 * src/builder/content-loader.mjs — Strictly Read-Only Discovery for 01–04 Markdown Sources
 */
import fs from "node:fs";
import path from "node:path";
import { compileMarkdownDocument } from "./markdown.mjs";
import {
  extractDate,
  makeSlug,
  normalizePublishedText,
  parseFrontmatter,
  smartTruncate,
  stripMarkdown
} from "./utils.mjs";

const EXCLUDED_WORKSHOP_DIR_RE = /(?:^_archive$|样片|deprecated|archive|归档|旧版)/i;
const INTERNAL_HANDOFF_FILE_RE = /-(?:morning-brief|ready-to-post)\.md$/i;
const COVER_PREFERRED_RE = /^EP\d+-cover-1280x720\.(?:png|jpe?g|webp)$/i;
const COVER_FALLBACK_RE = /^EP\d+-cover\.(?:png|jpe?g|webp)$/i;

export function discoverEpisodeVideoMeta(projectRoot, config, epCode) {
  const configured = (config.episodes && config.episodes[epCode]) || {};
  const workshopDir = path.join(projectRoot, "04-YouTube成片工坊");
  if (!fs.existsSync(workshopDir)) return { ...configured };

  let chosenSubdir = null;
  if (configured.workshopSubdir) {
    const preferredPath = path.join(workshopDir, configured.workshopSubdir);
    if (fs.existsSync(preferredPath) && fs.statSync(preferredPath).isDirectory()) {
      chosenSubdir = configured.workshopSubdir;
    }
  }

  if (!chosenSubdir) {
    const candidates = fs
      .readdirSync(workshopDir, { withFileTypes: true })
      .filter(
        (d) =>
          d.isDirectory() &&
          d.name.toUpperCase().startsWith(epCode.toUpperCase()) &&
          !EXCLUDED_WORKSHOP_DIR_RE.test(d.name)
      )
      .map((d) => d.name)
      .sort();

    for (const dirName of candidates) {
      const specCandidate = path.join(workshopDir, dirName, "00-爆款标题封面与SEO定案.md");
      if (fs.existsSync(specCandidate)) {
        const { frontmatter } = parseFrontmatter(fs.readFileSync(specCandidate, "utf8"));
        if (frontmatter.deprecated === true) continue;
      }
      chosenSubdir = dirName;
      break;
    }
  }

  const result = { ...configured };
  if (!chosenSubdir) return result;
  result.matchedWorkshopSubdir = chosenSubdir;

  const chosenDirAbs = path.join(workshopDir, chosenSubdir);
  const dirEntries = fs.readdirSync(chosenDirAbs).sort();
  const coverFile =
    dirEntries.find((f) => COVER_PREFERRED_RE.test(f)) ||
    dirEntries.find((f) => COVER_FALLBACK_RE.test(f)) ||
    null;

  if (coverFile) {
    const coverExt = path.extname(coverFile).toLowerCase() || ".png";
    const coverStat = fs.statSync(path.join(chosenDirAbs, coverFile));
    result.coverRelFromRoot = path.posix.join("04-YouTube成片工坊", chosenSubdir, coverFile);
    result.coverPublicUrl = `/assets/covers/${epCode.toLowerCase()}-cover${coverExt}`;
    result.coverBytes = coverStat.size;
  }

  const seoSpecPath = path.join(chosenDirAbs, "00-爆款标题封面与SEO定案.md");
  if (!fs.existsSync(seoSpecPath)) return result;

  const specRaw = fs.readFileSync(seoSpecPath, "utf8");

  if (!result.videoTitle) {
    const tableTitleMatch = specRaw.match(/主推\s*A\s*版[^|]*\|\s*\*\*`([^`\n]+)`\*\*/);
    const codeTitleMatch = specRaw.match(/###\s*1\.\s*拍板主标题[\s\S]*?```text\s*\n([^\n]+)\n```/);
    if (tableTitleMatch) result.videoTitle = tableTitleMatch[1].trim();
    else if (codeTitleMatch) result.videoTitle = codeTitleMatch[1].trim();
  }

  if (!result.highlights || result.highlights.length === 0) {
    const chapterBlock = specRaw.match(/(?:章节时间戳|章节直达)[^\n]*\n((?:\d{2}:\d{2}\s+[^\n]+\n?)+)/);
    if (chapterBlock) {
      result.highlights = chapterBlock[1]
        .trim()
        .split("\n")
        .slice(0, 8)
        .map((line) => {
          const m = line.trim().match(/^(\d{2}:\d{2})\s+(.+)$/);
          return m ? { time: m[1], label: m[2].trim() } : null;
        })
        .filter(Boolean);
    }
  }

  return result;
}

export function loadAllArticles(projectRoot, config, siteUrl) {
  const articles = [];

  for (const [catKey, catMeta] of Object.entries(config.categories)) {
    const dirPath = path.join(projectRoot, catMeta.dir);
    if (!fs.existsSync(dirPath)) continue;

    const files = fs
      .readdirSync(dirPath)
      .filter((f) => f.endsWith(".md") && !f.startsWith(".") && !INTERNAL_HANDOFF_FILE_RE.test(f))
      .sort()
      .reverse();

    for (const fileName of files) {
      const fullPath = path.join(dirPath, fileName);
      const stat = fs.statSync(fullPath);
      const rawDiskMd = fs.readFileSync(fullPath, "utf8");
      const { frontmatter, body } = parseFrontmatter(rawDiskMd);

      // Strictly skip deprecated drafts & internal handoff memos so they never enter dist, search, sitemap, or RSS
      if (
        frontmatter.deprecated === true ||
        String(frontmatter.deprecated).toLowerCase() === "true" ||
        frontmatter.internal === true ||
        String(frontmatter.internal).toLowerCase() === "true"
      ) {
        continue;
      }

      const normalizedBody = normalizePublishedText(body);
      const slug = makeSlug(fileName, catKey, config.slugOverrides);
      const urlPath = `/${catMeta.slugPrefix}/${slug}/`;
      const date = extractDate(fileName, normalizedBody, stat.mtime, frontmatter);

      const compiled = compileMarkdownDocument(normalizedBody, slug, urlPath, catMeta.badge);
      const plainAll = stripMarkdown(normalizedBody);
      const readMinutes = Math.max(3, Math.round(plainAll.length / 450));

      const fmSummary = stripMarkdown(String(frontmatter.summary || frontmatter.description || "").trim());
      const leadPlain = stripMarkdown(compiled.leadLines.join("；"));
      const firstProseSec = compiled.sectionsForSearch.find((s) => !/^排序\s+一手动态|^场次\s+频道/.test(s.text));
      const summarySource = fmSummary || leadPlain || (firstProseSec ? firstProseSec.text : plainAll);
      const seoDescription = smartTruncate(summarySource, 145);

      const epMatch = fileName.match(/^(EP\d+)/i);
      const fmEp = typeof frontmatter.episode === "string" ? frontmatter.episode.trim() : "";
      const epCode = (fmEp || (epMatch ? epMatch[1] : "")).toUpperCase() || null;
      const videoMeta = epCode ? discoverEpisodeVideoMeta(projectRoot, config, epCode) : null;

      articles.push({
        id: `${catKey}:${slug}`,
        categoryKey: catKey,
        category: catMeta,
        fileName,
        sourceRelPath: `${catMeta.dir}/${fileName}`,
        frontmatter,
        slug,
        urlPath,
        canonicalUrl: `${siteUrl}${urlPath}`,
        date,
        epCode,
        videoMeta,
        readMinutes,
        title: compiled.title || String(frontmatter.title || "").trim() || fileName.replace(/\.md$/i, ""),
        seoDescription,
        leadLines: compiled.leadLines,
        leadHtml: compiled.leadHtml,
        bodyHtml: compiled.bodyHtml,
        toc: compiled.toc,
        prompts: compiled.prompts,
        sectionsForSearch: compiled.sectionsForSearch,
        howToSteps: compiled.howToSteps,
        faqItems: compiled.faqItems,
        plainSummaryBullets: compiled.toc
          .filter((t) => t.level === 2 || t.level === 3)
          .slice(0, 4)
          .map((t) => t.text)
      });
    }
  }

  const catOrder = { courses: 1, radar: 2, interviews: 3 };
  articles.sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    const catDiff = (catOrder[a.categoryKey] || 9) - (catOrder[b.categoryKey] || 9);
    if (catDiff !== 0) return catDiff;
    if (a.epCode && b.epCode && a.epCode !== b.epCode) return b.epCode.localeCompare(a.epCode);
    return b.fileName.localeCompare(a.fileName);
  });

  return articles;
}
