/**
 * src/builder/markdown.mjs — Zero-Dependency GFM, YAML-Clean & Industrial SOP Prompt-Card Compiler
 */
import {
  derivePromptTitle,
  detectIsPrompt,
  renderPromptCardBlock,
  renderPromptCodeHtml
} from "./prompt-card.mjs";
import { escapeHtml, parseFrontmatter, stripMarkdown } from "./utils.mjs";

export { renderPromptCodeHtml };

export function renderInline(raw) {
  if (!raw) return "";
  let text = String(raw);

  const codeSpans = [];
  text = text.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeSpans.length;
    codeSpans.push(`<code>${escapeHtml(code)}</code>`);
    return `@@ICODE_${idx}@@`;
  });

  const autoLinks = [];
  text = text.replace(/<(https?:\/\/[^>\s]+)>/g, (_, url) => {
    const idx = autoLinks.length;
    const safeUrl = escapeHtml(url);
    autoLinks.push(`<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${safeUrl}</a>`);
    return `@@ALINK_${idx}@@`;
  });

  text = text.replace(/<br\s*\/?>/gi, "@@BR@@");
  text = escapeHtml(text);
  text = text.replace(/@@BR@@/g, "<br>");

  const escapedChars = [];
  text = text.replace(/\\([\\`*_[\]()#+\-.!|"]|&quot;)/g, (_, ch) => {
    const idx = escapedChars.length;
    escapedChars.push(ch === "&quot;" ? "&quot;" : ch);
    return `@@ESC_${idx}@@`;
  });

  text = text.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
    const isExt = /^https?:\/\//i.test(url);
    const attrs = isExt ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<a href="${url}"${attrs}>${label}</a>`;
  });

  text = text.replace(/\*\*\*([^*]+)\*\*\*/g, "<strong><em>$1</em></strong>");
  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/\*([^*\n]+)\*/g, "<em>$1</em>");

  text = text.replace(/@@ESC_(\d+)@@/g, (_, i) => escapedChars[Number(i)]);
  text = text.replace(/@@ALINK_(\d+)@@/g, (_, i) => autoLinks[Number(i)]);
  text = text.replace(/@@ICODE_(\d+)@@/g, (_, i) => codeSpans[Number(i)]);

  return text;
}

function isTableSeparator(line) {
  if (!line || !line.includes("|")) return false;
  const trimmed = line.trim().replace(/^\||\|$/g, "");
  const cells = trimmed.split("|").map((c) => c.trim());
  return cells.length >= 2 && cells.every((c) => /^:?-+:?$/.test(c));
}

function splitTableRow(line) {
  return line
    .trim()
    .replace(/^\||\|$/g, "")
    .split("|")
    .map((c) => c.trim());
}

function buildNestedListHtml(items, startIndex = 0, baseIndent = 0) {
  let html = "";
  let i = startIndex;
  let currentOrdered = null;

  while (i < items.length) {
    const item = items[i];
    if (item.indent < baseIndent) break;

    if (currentOrdered === null) {
      currentOrdered = item.ordered;
      html += currentOrdered ? "<ol>" : "<ul>";
    } else if (item.indent === baseIndent && item.ordered !== currentOrdered) {
      html += currentOrdered ? "</ol>" : "</ul>";
      currentOrdered = item.ordered;
      html += currentOrdered ? "<ol>" : "<ul>";
    }

    html += "<li>" + item.lines.map((l) => renderInline(l)).join("<br>");
    if (i + 1 < items.length && items[i + 1].indent >= item.indent + 2) {
      const sub = buildNestedListHtml(items, i + 1, items[i + 1].indent);
      html += sub.html;
      i = sub.nextIndex;
    } else {
      i += 1;
    }
    html += "</li>";
  }

  if (currentOrdered !== null) {
    html += currentOrdered ? "</ol>" : "</ul>";
  }
  return { html, nextIndex: i };
}

export function compileMarkdownDocument(rawMd, articleSlug, articleUrl, articleBadge) {
  const { body } = parseFrontmatter(rawMd);
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  let idx = 0;

  let h1Title = "";
  const leadLines = [];
  const htmlBlocks = [];
  const toc = [];
  const prompts = [];
  const sectionsForSearch = [];
  const howToSteps = [];
  const faqItems = [];

  let headingSeq = 0;
  let promptSeq = 0;
  const ctx = { h2: "", h3: "", h4: "", standaloneBold: "", lastIntro: "", currentAnchor: "" };
  let currentSectionBuffer = [];
  let pendingFaqQuestion = null;

  function flushSearchSection() {
    if (currentSectionBuffer.length === 0) return;
    const text = stripMarkdown(currentSectionBuffer.join(" "));
    if (text.length > 15) {
      sectionsForSearch.push({
        section: ctx.h3 || ctx.h2 || "正文核心要点",
        anchor: ctx.currentAnchor ? `#${ctx.currentAnchor}` : "",
        text: text.slice(0, 500)
      });
      if (pendingFaqQuestion && faqItems.length < 6) {
        faqItems.push({
          question: pendingFaqQuestion,
          answer: text.slice(0, 260)
        });
        pendingFaqQuestion = null;
      }
    }
    currentSectionBuffer = [];
  }

  while (idx < lines.length && !lines[idx].trim()) idx++;
  if (idx < lines.length && /^#\s+/.test(lines[idx])) {
    h1Title = lines[idx].replace(/^#\s+/, "").trim();
    idx++;
  }
  while (idx < lines.length && !lines[idx].trim()) idx++;
  if (idx < lines.length && /^>\s?/.test(lines[idx])) {
    while (idx < lines.length && /^>\s?/.test(lines[idx])) {
      leadLines.push(lines[idx].replace(/^>\s?/, "").trim());
      idx++;
    }
    while (idx < lines.length && (!lines[idx].trim() || /^---+\s*$/.test(lines[idx].trim()))) {
      idx++;
    }
  }

  while (idx < lines.length) {
    const line = lines[idx];
    const trimmed = line.trim();
    if (!trimmed) {
      idx++;
      continue;
    }

    if (/^(---+|\*\*\*+)\s*$/.test(trimmed)) {
      htmlBlocks.push("<hr>");
      ctx.standaloneBold = "";
      ctx.lastIntro = "";
      idx++;
      continue;
    }

    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})([^\s`]*)/);
    if (fenceMatch) {
      const fence = fenceMatch[1];
      const lang = fenceMatch[2] || "";
      const codeLines = [];
      idx++;
      while (idx < lines.length && !lines[idx].trim().startsWith(fence)) {
        codeLines.push(lines[idx]);
        idx++;
      }
      if (idx < lines.length) idx++;

      const rawCode = codeLines.join("\n").trim();
      const contextStr = [ctx.standaloneBold, ctx.lastIntro, ctx.h4, ctx.h3, ctx.h2].filter(Boolean).join(" ");
      if (detectIsPrompt(lang, rawCode, contextStr)) {
        promptSeq++;
        const promptId = `prompt-${promptSeq}`;
        const codeId = `${articleSlug}-prompt-${promptSeq}`;
        const promptTitle = derivePromptTitle(ctx, rawCode, promptSeq);
        prompts.push({
          id: promptId,
          codeId,
          index: promptSeq,
          title: promptTitle,
          raw: rawCode,
          articleUrl: `${articleUrl}#${promptId}`,
          articleTitle: h1Title,
          badge: articleBadge
        });
        htmlBlocks.push(renderPromptCardBlock({ promptId, codeId, promptSeq, promptTitle, rawCode }));
      } else {
        const codeId = `${articleSlug}-code-${headingSeq}-${idx}`;
        htmlBlocks.push(`
<div class="code-block-wrap" data-cx-src="src/builder/markdown.mjs#compileCodeBlock">
  <div class="code-block-bar">
    <span>${escapeHtml(lang || "文本片段")}</span>
    <button type="button" class="copy-prompt-btn copy-prompt-btn-xs" data-copy-target="${codeId}">📋 复制</button>
  </div>
  <pre class="code-pre"><code id="${codeId}">${escapeHtml(rawCode)}</code></pre>
</div>`);
      }
      ctx.standaloneBold = "";
      ctx.lastIntro = "";
      continue;
    }

    const hMatch = trimmed.match(/^(#{2,4})\s+(.+)$/);
    if (hMatch) {
      flushSearchSection();
      const level = hMatch[1].length;
      const rawHeading = hMatch[2].trim();
      const plainHeading = stripMarkdown(rawHeading);
      headingSeq++;
      const anchor = `sec-${headingSeq}`;

      if (level === 2) {
        ctx.h2 = plainHeading;
        ctx.h3 = "";
        ctx.h4 = "";
        ctx.currentAnchor = anchor;
        toc.push({ level: 2, text: plainHeading, anchor });
        if (/^Top\s*\d+/i.test(plainHeading)) {
          howToSteps.push({ name: plainHeading, anchor, text: "" });
        }
        if (/[？?]|为什么/.test(plainHeading)) {
          pendingFaqQuestion = plainHeading.replace(/^[一二三四五六七八九十\d]+[、.．]\s*/, "");
        }
      } else if (level === 3) {
        ctx.h3 = plainHeading;
        ctx.h4 = "";
        ctx.currentAnchor = anchor;
        toc.push({ level: 3, text: plainHeading, anchor });
        if (/(?:第\s*[一二三四五六七八九十\d]+\s*[步招]|动作\s*[一二三四五六七八九十\d]+|招式\s*[A-Za-z\d一二三四五六七八九十]+|Step\s*\d+|判断\s*\d+|Top\s*\d+)/i.test(plainHeading)) {
          howToSteps.push({ name: plainHeading, anchor, text: "" });
        }
        if (/[？?]|为什么|验毒红线/.test(plainHeading)) {
          pendingFaqQuestion = plainHeading.replace(/^\d+\.\s*/, "");
        }
      } else {
        ctx.h4 = plainHeading;
      }

      ctx.standaloneBold = "";
      ctx.lastIntro = "";
      htmlBlocks.push(`<h${level} id="${anchor}">${renderInline(rawHeading)}</h${level}>`);
      idx++;
      continue;
    }

    if (trimmed.includes("|") && idx + 1 < lines.length && isTableSeparator(lines[idx + 1])) {
      const headers = splitTableRow(lines[idx]);
      const aligns = splitTableRow(lines[idx + 1]).map((c) => {
        if (c.startsWith(":") && c.endsWith(":")) return "center";
        if (c.endsWith(":")) return "right";
        return "left";
      });
      idx += 2;
      const rows = [];
      while (idx < lines.length && lines[idx].trim().includes("|") && lines[idx].trim() !== "") {
        rows.push(splitTableRow(lines[idx]));
        currentSectionBuffer.push(lines[idx]);
        idx++;
      }

      let thead = "<thead><tr>";
      headers.forEach((h, colIdx) => {
        thead += `<th style="text-align:${aligns[colIdx] || "left"}">${renderInline(h)}</th>`;
      });
      thead += "</tr></thead>";

      let tbody = "<tbody>";
      rows.forEach((r) => {
        tbody += "<tr>";
        headers.forEach((_, colIdx) => {
          tbody += `<td style="text-align:${aligns[colIdx] || "left"}">${renderInline(r[colIdx] || "")}</td>`;
        });
        tbody += "</tr>";
      });
      tbody += "</tbody>";

      htmlBlocks.push(`<div class="table-scroll" role="region" aria-label="一手实测与账本数据对比表" tabindex="0"><table>${thead}${tbody}</table></div>`);
      ctx.standaloneBold = "";
      ctx.lastIntro = "";
      continue;
    }

    if (/^>\s?/.test(trimmed)) {
      const qLines = [];
      while (idx < lines.length && /^>\s?/.test(lines[idx].trim())) {
        const cleanQ = lines[idx].trim().replace(/^>\s?/, "").replace(/^#+\s*/, "");
        qLines.push(cleanQ);
        currentSectionBuffer.push(cleanQ);
        idx++;
      }
      const qHtml = qLines.filter(Boolean).map((l) => `<p>${renderInline(l)}</p>`).join("");
      htmlBlocks.push(`<blockquote>${qHtml}</blockquote>`);
      ctx.standaloneBold = "";
      ctx.lastIntro = "";
      continue;
    }

    if (/^(\s*)([-*+]|\d+\.)\s+(.+)$/.test(line)) {
      const items = [];
      while (idx < lines.length) {
        const cur = lines[idx];
        const curTrim = cur.trim();
        if (!curTrim) {
          let peek = idx + 1;
          while (peek < lines.length && !lines[peek].trim()) peek++;
          if (peek < lines.length && /^(\s*)([-*+]|\d+\.)\s+/.test(lines[peek])) {
            idx = peek;
            continue;
          }
          break;
        }
        const m = cur.match(/^(\s*)([-*+]|\d+\.)\s+(.+)$/);
        if (m) {
          const indent = m[1].replace(/\t/g, "  ").length;
          const ordered = /^\d+\.$/.test(m[2]);
          const content = m[3].trim();
          items.push({ indent, ordered, lines: [content] });
          currentSectionBuffer.push(content);
          if (howToSteps.length > 0 && !howToSteps[howToSteps.length - 1].text) {
            howToSteps[howToSteps.length - 1].text = stripMarkdown(content).slice(0, 180);
          }
          idx++;
          continue;
        }
        if (/^\s{2,}\S/.test(cur) && !/^(`{3,}|~{3,}|#{2,4}\s|---)/.test(curTrim) && items.length > 0) {
          items[items.length - 1].lines.push(curTrim);
          currentSectionBuffer.push(curTrim);
          idx++;
          continue;
        }
        break;
      }
      const baseIndent = items.length > 0 ? Math.min(...items.map((it) => it.indent)) : 0;
      htmlBlocks.push(buildNestedListHtml(items, 0, baseIndent).html);
      ctx.standaloneBold = "";
      ctx.lastIntro = items.length > 0 ? stripMarkdown(items[items.length - 1].lines.join(" ")).trim() : "";
      continue;
    }

    const paraLines = [];
    while (
      idx < lines.length &&
      lines[idx].trim() !== "" &&
      !/^(#{1,6}\s|`{3,}|~{3,}|>\s?|---+|\*\*\*+)/.test(lines[idx].trim()) &&
      !/^(\s*)([-*+]|\d+\.)\s+/.test(lines[idx]) &&
      !(lines[idx].trim().includes("|") && idx + 1 < lines.length && isTableSeparator(lines[idx + 1]))
    ) {
      paraLines.push(lines[idx].trim());
      currentSectionBuffer.push(lines[idx].trim());
      idx++;
    }

    const joinedPara = paraLines.join(" ");
    if (/^\*\*[^*]{3,80}\*\*([（(][^*]+[)）]\*?\*?)?$/.test(joinedPara)) {
      ctx.standaloneBold = stripMarkdown(joinedPara).replace(/（切记[^）]*）$/, "").trim();
    } else {
      ctx.standaloneBold = "";
    }
    ctx.lastIntro = stripMarkdown(joinedPara).trim();
    if (howToSteps.length > 0 && !howToSteps[howToSteps.length - 1].text) {
      howToSteps[howToSteps.length - 1].text = stripMarkdown(joinedPara).slice(0, 180);
    }
    htmlBlocks.push(`<p>${paraLines.map((l) => renderInline(l)).join("<br>")}</p>`);
  }

  flushSearchSection();
  return {
    title: h1Title,
    leadLines,
    leadHtml: leadLines.map((l) => `<p>${renderInline(l)}</p>`).join(""),
    bodyHtml: htmlBlocks.join("\n"),
    toc,
    prompts,
    sectionsForSearch,
    howToSteps,
    faqItems
  };
}
