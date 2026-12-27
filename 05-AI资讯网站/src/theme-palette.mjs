/**
 * 小莫聊AI（XIAOMO TALKS）· 单一系统色彩与设计令牌真源 (theme-palette.mjs)
 * ---------------------------------------------------------------------------
 * 铁律：
 * 1. 全站所有 CSS / SVG / 脚本色彩必须由此文件统一派生并同步至 src/tokens.css。
 * 2. 业务样式与构建模块严禁私自书写 #hex / rgb() / hsl()，违者由 check-hardcoded-colors.mjs 拦截。
 * 3. 对标 Bloomberg Tech / 经济学人级沉静机构质感：深海蓝灰纸感浅色 + 暗夜深色，严禁廉价 AI 紫粉霓虹渐变。
 */

export const LIGHT_THEME_TOKENS = {
  "--bg": "#f4f6f9",
  "--bg-elevated": "#ffffff",
  "--bg-subtle": "#eaeff5",
  "--bg-accent-soft": "#eef5fc",
  "--bg-prompt": "#f2faf7",
  "--bg-prompt-header": "#e2f4ed",
  "--surface-media": "#070f1e",
  "--ink-strong": "#0b1324",
  "--ink-body": "#1e293b",
  "--ink-muted": "#526075",
  "--ink-faint": "#7b8798",
  "--ink-on-accent": "#ffffff",
  "--border": "#dce3ec",
  "--border-strong": "#c2cfde",
  "--brand": "#0b4f8a",
  "--brand-hover": "#083b68",
  "--brand-soft": "#e0effc",
  "--emerald": "#0a6c54",
  "--emerald-hover": "#075340",
  "--emerald-copied": "#15803d",
  "--emerald-border": "#92d2c0",
  "--slot-bg": "#fef3c7",
  "--slot-ink": "#92400e",
  "--badge-course-bg": "#dcfce7",
  "--badge-course-ink": "#065f46",
  "--badge-radar-bg": "#fef3c7",
  "--badge-radar-ink": "#92400e",
  "--badge-interview-bg": "#dbeafe",
  "--badge-interview-ink": "#1e40af",
  "--yt-red": "#c81e1e",
  "--yt-red-hover": "#991b1b",
  "--shadow-sm": "0 1px 2px rgba(11, 19, 36, 0.05)",
  "--shadow-md": "0 8px 24px rgba(11, 19, 36, 0.08)",
  "--shadow-lg": "0 16px 40px rgba(11, 19, 36, 0.15)",
  "--shadow-emerald": "0 2px 6px rgba(10, 108, 84, 0.22)"
};

export const DARK_THEME_TOKENS = {
  "--bg": "#090f1d",
  "--bg-elevated": "#111a2e",
  "--bg-subtle": "#18243d",
  "--bg-accent-soft": "#132644",
  "--bg-prompt": "#0d221e",
  "--bg-prompt-header": "#122e28",
  "--surface-media": "#050913",
  "--ink-strong": "#f1f5f9",
  "--ink-body": "#cbd5e1",
  "--ink-muted": "#94a3b8",
  "--ink-faint": "#64748b",
  "--ink-on-accent": "#ffffff",
  "--border": "#1f2f4a",
  "--border-strong": "#2e4469",
  "--brand": "#38bdf8",
  "--brand-hover": "#7dd3fc",
  "--brand-soft": "#102c4a",
  "--emerald": "#10b981",
  "--emerald-hover": "#34d399",
  "--emerald-copied": "#22c55e",
  "--emerald-border": "#1d5b49",
  "--slot-bg": "#3b2e10",
  "--slot-ink": "#facc15",
  "--badge-course-bg": "#0f3529",
  "--badge-course-ink": "#6ee7b7",
  "--badge-radar-bg": "#3b290f",
  "--badge-radar-ink": "#fcd34d",
  "--badge-interview-bg": "#172b4d",
  "--badge-interview-ink": "#93c5fd",
  "--yt-red": "#ef4444",
  "--yt-red-hover": "#f87171",
  "--shadow-sm": "0 1px 3px rgba(0, 0, 0, 0.34)",
  "--shadow-md": "0 8px 24px rgba(0, 0, 0, 0.40)",
  "--shadow-lg": "0 16px 40px rgba(0, 0, 0, 0.56)",
  "--shadow-emerald": "0 2px 8px rgba(16, 185, 129, 0.26)"
};

export const LAYOUT_TOKENS = {
  "--radius-sm": "8px",
  "--radius-md": "12px",
  "--radius-lg": "16px",
  "--radius-pill": "999px",
  "--font-sans": "\"PingFang SC\", \"Hiragino Sans GB\", \"Noto Sans CJK SC\", \"Source Han Sans SC\", \"Microsoft YaHei\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif",
  "--font-mono": "\"JetBrains Mono\", \"SFMono-Regular\", Menlo, Consolas, \"PingFang SC\", \"Microsoft YaHei\", monospace",
  "--container-max": "1160px",
  "--reading-max": "780px"
};

export const BRAND_SVG_COLORS = {
  paperBg: LIGHT_THEME_TOKENS["--bg"],
  cardBg: LIGHT_THEME_TOKENS["--bg-elevated"],
  cardStroke: LIGHT_THEME_TOKENS["--border-strong"],
  inkStrong: LIGHT_THEME_TOKENS["--ink-strong"],
  inkMuted: LIGHT_THEME_TOKENS["--ink-muted"],
  brand: LIGHT_THEME_TOKENS["--brand"],
  brandSoft: LIGHT_THEME_TOKENS["--brand-soft"],
  emerald: LIGHT_THEME_TOKENS["--emerald"],
  onAccent: LIGHT_THEME_TOKENS["--ink-on-accent"]
};

export function renderTokensCss() {
  const lightEntries = Object.entries({ ...LIGHT_THEME_TOKENS, ...LAYOUT_TOKENS })
    .map(([k, v]) => `  ${k}: ${v};`)
    .join("\n");
  const darkEntries = Object.entries(DARK_THEME_TOKENS)
    .map(([k, v]) => `  ${k}: ${v};`)
    .join("\n");

  return `/* ==========================================================================
   AUTO-GENERATED FILE — DO NOT EDIT MANUALLY
   Source of truth: src/theme-palette.mjs (run \`npm run sync:theme\` to update)
   ========================================================================== */

:root {
${lightEntries}
}

[data-theme="dark"] {
${darkEntries}
}
`;
}
