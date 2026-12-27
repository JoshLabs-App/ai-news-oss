/**
 * src/builder/prompt-card.mjs — Industrial SOP Prompt Detection, Title Derivation & Card HTML
 */
import { escapeHtml } from "./utils.mjs";

export function renderPromptCodeHtml(rawPrompt) {
  const escaped = escapeHtml(rawPrompt);
  return escaped.replace(/(【[^】\n]{1,60}】)/g, '<span class="prompt-slot">$1</span>');
}

export function detectIsPrompt(lang, codeText, contextLabel) {
  const l = (lang || "").toLowerCase();
  if (l === "prompt") return true;
  if (l && l !== "text" && l !== "markdown" && l !== "md" && l !== "txt") return false;
  if (/提示词|模板|岗位说明书|指令|一键复制|可直接复制|SOP|CONTEXT\.md|SKILL\.md|prompt/i.test(contextLabel || "")) {
    return true;
  }
  if (/【.+】/.test(codeText) && /(要求|规则|标准|任务|红线|审计|请严格|请扮演|请你作为|上下文)/.test(codeText)) {
    return true;
  }
  return false;
}

export function derivePromptTitle(context, codeText, promptIdx) {
  if (context.standaloneBold) {
    return context.standaloneBold.replace(/[【】]/g, "").trim();
  }
  if (context.h4 && /提示词|模板|说明书|指令|SOP|CONTEXT|SKILL/i.test(context.h4)) {
    const cleanH4 = context.h4
      .replace(/^\d+\.\s*/, "")
      .replace(/[（(]\s*一键复制\s*[）)]$/g, "")
      .trim();
    if (/^模板\s*[①②③④⑤⑥⑦⑧⑨\d]|｜/.test(cleanH4)) {
      return cleanH4;
    }
    if (context.h3) {
      const shortH3 = context.h3.replace(/^第\s*\d+\s*[步招][：:]\s*/, "").split(/[+＋(（&—]/)[0].trim();
      return `${shortH3} · ${cleanH4}`;
    }
    return cleanH4;
  }
  const firstLine = codeText.split("\n")[0].trim();
  if (/^#\s+/.test(firstLine) && firstLine.length <= 44) {
    return firstLine.replace(/^#\s+/, "").trim();
  }
  if (context.lastIntro) {
    const quoteMatch = context.lastIntro.match(/「([^」]{4,36})」|[“"]([^”"]{4,36})[”"]/);
    if (quoteMatch) {
      const extracted = (quoteMatch[1] || quoteMatch[2]).trim();
      return /模板|草案|清单|指令|需求单|SOP/i.test(extracted) ? extracted : `${extracted}模板`;
    }
    const actionMatch = context.lastIntro.match(/(?:做一次|生成一份|输出一份)([^：:，。]{4,28})[：:]?$/);
    if (actionMatch) {
      const extracted = actionMatch[1].trim();
      return /模板|草案|清单|指令|需求单|SOP/i.test(extracted) ? extracted : `${extracted}模板`;
    }
  }
  if (/^【([^】]{4,36})】$/.test(firstLine) && !/第一步|第二步|在此粘贴|填入/.test(firstLine)) {
    return firstLine.replace(/^【|】$/g, "").trim();
  }
  if (context.h3) {
    return `${context.h3.replace(/^\d+\.\s*/, "")}（SOP 模板 #${promptIdx}）`;
  }
  return `工业级 SOP 模板 #${promptIdx}`;
}

export function renderPromptCardBlock({ promptId, codeId, promptSeq, promptTitle, rawCode }) {
  return `
<section class="prompt-card" id="${promptId}" data-cx-src="src/builder/prompt-card.mjs#renderPromptCardBlock" aria-label="${escapeHtml(promptTitle)}">
  <div class="prompt-card-header">
    <div class="prompt-card-info">
      <span class="prompt-card-eyebrow">🔬 小莫聊AI · 实测工作流模板 #${promptSeq} · 适用 ChatGPT / Claude / Gemini</span>
      <strong class="prompt-card-title">${escapeHtml(promptTitle)}</strong>
    </div>
    <button type="button" class="copy-prompt-btn" data-cx-nav-id="copy-prompt-${promptSeq}" data-copy-target="${codeId}">📋 一键抄作业</button>
  </div>
  <pre class="prompt-pre"><code id="${codeId}">${renderPromptCodeHtml(rawCode)}</code></pre>
  <div class="prompt-card-foot">
    <span>💡 高亮【括号槽位】替换为你的脱敏业务参数即可直接运行</span>
    <span>手机 / 电脑点右上角一键抄作业</span>
  </div>
</section>`;
}
