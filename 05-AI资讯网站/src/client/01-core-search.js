/* ==========================================================================
   01-core-search.js — Theme Sync, One-Click Copy SOP Template & Instant Search
   Zero external dependencies · Bundled into dist/assets/client.js
   ========================================================================== */

(function () {
  "use strict";

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function escapeRegExp(str) {
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  /* 1. Theme Toggle + Cross-Frame Sync (Desktop <-> 390x844 Mobile Model) */
  var themeBtn = document.getElementById("theme-toggle");

  function syncThemeButton() {
    if (!themeBtn) return;
    var isDark = document.documentElement.getAttribute("data-theme") === "dark";
    themeBtn.innerHTML = isDark
      ? '<span aria-hidden="true">☀️</span><span class="theme-label">浅色</span>'
      : '<span aria-hidden="true">🌙</span><span class="theme-label">深色</span>';
    themeBtn.setAttribute("aria-label", isDark ? "切换为浅色阅读模式" : "切换为深色阅读模式");
  }

  function applyTheme(nextTheme, broadcast) {
    var normalized = nextTheme === "dark" ? "dark" : "light";
    if (normalized === "dark") {
      document.documentElement.setAttribute("data-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
    }
    syncThemeButton();
    if (!broadcast) return;
    try {
      localStorage.setItem("ai_site_theme", normalized);
    } catch (_) {}
  }

  syncThemeButton();

  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var current = document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
      applyTheme(current === "dark" ? "light" : "dark", true);
    });
  }

  /* 2. Copy to Clipboard + Shared Toast Helper */
  var toastEl = document.getElementById("copy-toast");
  var toastTimer = null;

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastEl.classList.remove("show");
    }, 2600);
  }

  function fallbackCopy(text) {
    return new Promise(function (resolve, reject) {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.top = "-9999px";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        var ok = document.execCommand("copy");
        document.body.removeChild(ta);
        if (ok) resolve();
        else reject(new Error("copy failed"));
      } catch (err) {
        reject(err);
      }
    });
  }

  function copyTextRobust(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () {
        return fallbackCopy(text);
      });
    }
    return fallbackCopy(text);
  }

  window.__AI_SITE_SHOW_TOAST__ = showToast;
  window.__AI_SITE_COPY_TEXT__ = copyTextRobust;

  document.addEventListener("click", function (e) {
    var btn = e.target.closest(".copy-prompt-btn");
    if (!btn) return;

    var text = "";
    var targetId = btn.getAttribute("data-copy-target");
    if (targetId) {
      var codeEl = document.getElementById(targetId);
      if (codeEl) text = codeEl.textContent || "";
    } else if (btn.hasAttribute("data-copy-raw")) {
      text = btn.getAttribute("data-copy-raw") || "";
    }

    text = text.trim();
    if (!text) return;

    var originalLabel = btn.getAttribute("data-default-label") || btn.textContent;
    if (!btn.hasAttribute("data-default-label")) {
      btn.setAttribute("data-default-label", originalLabel);
    }

    copyTextRobust(text)
      .then(function () {
        btn.classList.add("copied");
        btn.textContent = "✓ 已抄走！直接粘贴投产";
        showToast("✓ 已抄走！去 ChatGPT / Claude / Gemini 直接粘贴投产");
        if (btn._resetTimer) clearTimeout(btn._resetTimer);
        btn._resetTimer = setTimeout(function () {
          btn.classList.remove("copied");
          btn.textContent = originalLabel;
        }, 3000);
      })
      .catch(function () {
        showToast("⚠️ 浏览器限制自动复制，请长按文本框全选复制");
      });
  });

  /* 3. Millisecond Instant Search */
  var searchInput = document.getElementById("site-search-input");
  var searchDropdown = document.getElementById("site-search-dropdown");
  var searchClear = document.getElementById("site-search-clear");
  var searchIndexCache = null;
  var searchIndexPromise = null;
  var assetVer = document.documentElement.getAttribute("data-asset-ver") || "";

  function ensureSearchIndex() {
    if (searchIndexCache) return Promise.resolve(searchIndexCache);
    if (Array.isArray(window.__SITE_SEARCH_INDEX__)) {
      searchIndexCache = window.__SITE_SEARCH_INDEX__;
      return Promise.resolve(searchIndexCache);
    }
    if (searchIndexPromise) return searchIndexPromise;
    var indexUrl = "/search-index.json" + (assetVer ? "?v=" + encodeURIComponent(assetVer) : "");
    searchIndexPromise = fetch(indexUrl)
      .then(function (r) {
        return r.json();
      })
      .then(function (data) {
        searchIndexCache = Array.isArray(data.items) ? data.items : [];
        return searchIndexCache;
      })
      .catch(function () {
        searchIndexPromise = null;
        return [];
      });
    return searchIndexPromise;
  }

  function highlightSnippet(text, terms) {
    var raw = String(text || "").replace(/\s+/g, " ").trim();
    if (!raw) return "";
    var lower = raw.toLowerCase();
    var firstIdx = -1;
    for (var i = 0; i < terms.length; i++) {
      var pos = lower.indexOf(terms[i]);
      if (pos !== -1 && (firstIdx === -1 || pos < firstIdx)) firstIdx = pos;
    }
    var start = firstIdx > 28 ? firstIdx - 24 : 0;
    var slice = (start > 0 ? "…" : "") + raw.slice(start, start + 115) + (raw.length > start + 115 ? "…" : "");
    var safe = escapeHtml(slice);
    terms.forEach(function (term) {
      if (!term) return;
      var re = new RegExp("(" + escapeRegExp(escapeHtml(term)) + ")", "gi");
      safe = safe.replace(re, "<mark>$1</mark>");
    });
    return safe;
  }

  function renderDefaultSuggestions() {
    if (!searchDropdown) return;
    var hotTerms = ["CONTEXT.md", "SKILL.md", "GPT-6.2 Astra", "Ramp", "红蓝对抗", "验毒红线"];
    var chips = hotTerms
      .map(function (t) {
        return '<button type="button" class="search-chip" data-search-term="' + escapeHtml(t) + '">' + escapeHtml(t) + "</button>";
      })
      .join("");
    searchDropdown.innerHTML =
      '<div class="search-group-label">🔥 高频检索词（点一下即查）</div><div class="search-quick-tags">' + chips + "</div>";
    searchDropdown.classList.add("open");
  }

  function runSearch(rawQuery) {
    if (!searchDropdown) return;
    var q = String(rawQuery || "").trim();
    if (searchClear) searchClear.classList.toggle("visible", q.length > 0);
    if (!q) {
      renderDefaultSuggestions();
      return;
    }

    var terms = q.toLowerCase().split(/\s+/).filter(Boolean);
    ensureSearchIndex().then(function (items) {
      var scored = [];
      for (var i = 0; i < items.length; i++) {
        var item = items[i];
        var titleL = (item.title || "").toLowerCase();
        var secL = (item.section || "").toLowerCase();
        var bodyL = (item.text || "").toLowerCase();
        var score = 0;
        var matchedAll = true;

        for (var j = 0; j < terms.length; j++) {
          var t = terms[j];
          var inTitle = titleL.indexOf(t) !== -1;
          var inSec = secL.indexOf(t) !== -1;
          var inBody = bodyL.indexOf(t) !== -1;
          if (!inTitle && !inSec && !inBody) {
            matchedAll = false;
            break;
          }
          if (inTitle) score += 12;
          if (inSec) score += 8;
          if (inBody) score += 3;
          if (item.kind === "prompt") score += 4;
        }
        if (matchedAll && score > 0) scored.push({ item: item, score: score });
      }

      scored.sort(function (a, b) {
        return b.score - a.score;
      });
      var top = scored.slice(0, 8);
      if (top.length === 0) {
        searchDropdown.innerHTML =
          '<div class="search-empty">未找到包含「<strong>' +
          escapeHtml(q) +
          "</strong>」的工作流，试试搜：CONTEXT.md、SKILL.md、GPT-6.2 Astra、Ramp</div>";
        searchDropdown.classList.add("open");
        return;
      }

      var html = '<div class="search-group-label">⚡ 找到 ' + scored.length + " 条匹配结果</div>";
      for (var k = 0; k < top.length; k++) {
        var it = top[k].item;
        var displayTitle = it.section ? it.section + " · " + it.title : it.title;
        html +=
          '<a class="search-item" href="' +
          escapeHtml(it.url) +
          '"><div class="search-item-top"><span class="search-item-title">' +
          highlightSnippet(displayTitle, terms) +
          '</span><span class="search-item-badge">' +
          escapeHtml(it.badge || "") +
          '</span></div><div class="search-item-snippet">' +
          highlightSnippet(it.text, terms) +
          "</div></a>";
      }
      searchDropdown.innerHTML = html;
      searchDropdown.classList.add("open");
    });
  }

  if (searchInput && searchDropdown) {
    searchInput.addEventListener("focus", function () {
      ensureSearchIndex();
      runSearch(searchInput.value);
    });
    searchInput.addEventListener("input", function () {
      runSearch(searchInput.value);
    });
    if (searchClear) {
      searchClear.addEventListener("click", function () {
        searchInput.value = "";
        searchInput.focus();
        runSearch("");
      });
    }
    searchDropdown.addEventListener("click", function (e) {
      var chip = e.target.closest("[data-search-term]");
      if (chip) {
        var term = chip.getAttribute("data-search-term") || "";
        searchInput.value = term;
        searchInput.focus();
        runSearch(term);
        return;
      }
      if (e.target.closest("a.search-item")) {
        searchDropdown.classList.remove("open");
      }
    });
    document.addEventListener("click", function (e) {
      if (!e.target.closest(".search-wrapper")) searchDropdown.classList.remove("open");
    });
    document.addEventListener("keydown", function (e) {
      if ((e.key === "/" || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k")) && document.activeElement !== searchInput) {
        var tag = (document.activeElement && document.activeElement.tagName) || "";
        if (tag !== "INPUT" && tag !== "TEXTAREA") {
          e.preventDefault();
          searchInput.focus();
          searchInput.select();
        }
      } else if (e.key === "Escape") {
        searchDropdown.classList.remove("open");
        searchInput.blur();
      }
    });
  }
})();
