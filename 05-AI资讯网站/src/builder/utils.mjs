/**
 * src/builder/utils.mjs — Pure HTML, YAML Frontmatter, Text, Slug, Date & Build Hash Helpers
 */
import crypto from "node:crypto";

export function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Parse top-of-file YAML frontmatter (`---\n...\n---`) without touching internal `---` rules
 * or code blocks inside the document body.
 */
export function parseFrontmatter(rawMd) {
  const normalized = String(rawMd || "").replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---(?:\n+|$)/);
  if (!match) {
    return { frontmatter: {}, body: normalized };
  }

  const frontmatter = {};
  for (const rawLine of match[1].split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const kv = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!kv) continue;
    const key = kv[1];
    let val = kv[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (val === "true") frontmatter[key] = true;
    else if (val === "false") frontmatter[key] = false;
    else frontmatter[key] = val;
  }

  return {
    frontmatter,
    body: normalized.slice(match[0].length)
  };
}

/**
 * Strictly read-only in-memory lexical normalization so 01–04 files remain 100% untouched
 * on disk while published outputs conform to《小莫聊AI》(XIAOMO TALKS) standards.
 */
export function normalizePublishedText(text) {
  return String(text || "")
    .replace(/聊天\u5c0f纸条/g, "聊天纸条")
    .replace(/《AI\s*内参实验室》（AI Insider Lab）/g, "《小莫聊AI》")
    .replace(/AI\s*内参实验室\s*\(AI Insider Lab\)/g, "小莫聊AI")
    .replace(/《AI\s*内参实验室》/g, "《小莫聊AI》")
    .replace(/AI\s*内参实验室/g, "小莫聊AI")
    .replace(/《小莫说AI》/g, "《小莫聊AI》")
    .replace(/小莫说AI/g, "小莫聊AI")
    .replace(/AI\s*Insider\s*Lab/gi, "XIAOMO TALKS")
    .replace(/把最前沿的 ?AI ?玩法慢慢讲清楚 ?· ?10 ?秒一键抄作业/g, "莫焦虑，一起学会用AI")
    .replace(/AI ?那些事儿，咱们慢慢聊/g, "莫焦虑，一起学会用AI")
    .replace(/小莫AI研究所/g, "小莫聊AI")
    .replace(/XIAOMO AI LAB/g, "XIAOMO TALKS");
}

export function stripMarkdown(md) {
  const { body } = parseFrontmatter(md);
  return body
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/<https?:\/\/[^>]+>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/(?:^|\s)#{1,6}\s+/g, " ")
    .replace(/[*_~>|]/g, " ")
    .replace(/\\(["*_[\]()])/g, "$1")
    .replace(/\s+([：:，。！？；])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

export function smartTruncate(str, maxLen = 148) {
  const clean = String(str || "").replace(/\s+/g, " ").trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastPunct = Math.max(
    sliced.lastIndexOf("。"),
    sliced.lastIndexOf("；"),
    sliced.lastIndexOf("，"),
    sliced.lastIndexOf("·"),
    sliced.lastIndexOf(" ")
  );
  if (lastPunct > maxLen * 0.68) {
    return `${sliced.slice(0, lastPunct).replace(/[，、·\s]+$/, "")}…`;
  }
  return `${sliced}…`;
}

export function makeSlug(fileName, categoryKey, slugOverrides = {}) {
  if (slugOverrides && slugOverrides[fileName]) {
    return slugOverrides[fileName];
  }
  const base = fileName.replace(/\.md$/i, "");
  const epMatch = base.match(/^(EP\d+)/i);
  const dateMatch = base.match(/^(\d{4}-\d{2}-\d{2})/);
  const asciiParts = base
    .replace(/^(EP\d+|\d{4}-\d{2}-\d{2})[-_]*/i, "")
    .toLowerCase()
    .match(/[a-z0-9]+/g);
  const shortHash = crypto.createHash("sha1").update(fileName).digest("hex").slice(0, 6);

  if (epMatch) {
    const tail = asciiParts && asciiParts.length ? asciiParts.join("-") : `${categoryKey}-${shortHash}`;
    return `${epMatch[1].toLowerCase()}-${tail}`;
  }
  if (dateMatch) {
    const tail = asciiParts && asciiParts.length ? asciiParts.join("-") : `${categoryKey}-${shortHash}`;
    return `${dateMatch[1]}-${tail}`;
  }
  return `${categoryKey}-${shortHash}`;
}

export function extractDate(fileName, rawContent, mtime, frontmatter = {}) {
  if (frontmatter && typeof frontmatter.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(frontmatter.date.trim())) {
    return frontmatter.date.trim();
  }
  const fnMatch = fileName.match(/(\d{4}-\d{2}-\d{2})/);
  if (fnMatch) return fnMatch[1];
  const cnMatch = rawContent.match(/(\d{4})\s*年\s*(\d{1,2})\s*月\s*(\d{1,2})\s*日/);
  if (cnMatch) {
    return `${cnMatch[1]}-${String(cnMatch[2]).padStart(2, "0")}-${String(cnMatch[3]).padStart(2, "0")}`;
  }
  const isoMatch = rawContent.match(/(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];
  return mtime.toISOString().slice(0, 10);
}

export function computeBuildMeta(pkgVersion, config, cssBundle, jsBundle, articles) {
  const hash = crypto.createHash("sha256");
  hash.update(String(pkgVersion || "3.0.0"));
  hash.update(JSON.stringify(config || {}));
  hash.update(String(cssBundle || ""));
  hash.update(String(jsBundle || ""));
  for (const a of articles || []) {
    hash.update(`${a.id}:${a.date}:${a.title}:${a.bodyHtml.length}:${JSON.stringify(a.videoMeta || null)}`);
  }
  const shortHash = hash.digest("hex").slice(0, 8);
  const version = String(pkgVersion || "3.0.0");
  return {
    version,
    shortHash,
    buildId: `${version}-${shortHash}`,
    displayLabel: `v${version} · #${shortHash}`,
    builtAt: new Date().toISOString()
  };
}
