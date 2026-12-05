// 工作台與證據頁共用的小工具。顏色只用 public/kit.css 的變數。
export const esc = (s: unknown) =>
  String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// 手機寬度不橫向捲動：長字串（JSON、網址）一律允許斷行。
export const pageCss = `
main { overflow-wrap: anywhere; }
pre { background: var(--bg); border: 1px solid var(--line); border-radius: 8px; padding: var(--s3); white-space: pre-wrap; overflow-wrap: anywhere; font-size: 13px; margin: var(--s2) 0; }
th, td { overflow-wrap: normal; word-break: keep-all; } td:last-child { overflow-wrap: anywhere; word-break: normal; }
.table-wrap table { min-width: 460px; }
details > summary { cursor: pointer; color: var(--ink-2); font-size: 14px; }
dl.kv { display: grid; grid-template-columns: auto 1fr; gap: var(--s1) var(--s3); margin: var(--s2) 0; }
dl.kv dt { color: var(--muted); font-size: 13px; } dl.kv dd { margin: 0; }
.chips { display: flex; flex-wrap: wrap; gap: var(--s1); }
.cmt { border-left: 3px solid var(--line); padding-left: var(--s3); margin: var(--s2) 0; font-size: 14px; }
.cmt .muted { display: block; font-size: 12px; }
form.decide textarea { min-height: 64px; }
`;

export const page = (title: string, body: string, extraCss = "") =>
  `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><link rel="stylesheet" href="kit.css"><style>${pageCss}${extraCss}</style></head><body><main>${body}</main></body></html>`;

export const STATUS_LABEL = { passed: "通過", failed: "失敗", missing: "未跑" } as const;
export const STATUS_CLASS = { passed: "good", failed: "bad", missing: "warn" } as const;
