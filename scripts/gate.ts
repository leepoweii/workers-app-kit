// npm run check 的守門：把專案規則變成機械檢查。每條失敗都要說清楚怎麼修，agent 看得懂就會自己修。
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join, relative, basename } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { checkModel, parseModel } from "./model.ts";
import { DECISION_FILE, readDecisions } from "./decisions.ts";

const root = join(import.meta.dirname, "..");
const problems: string[] = [];
const fail = (rule: string, fix: string) => problems.push(`✗ ${rule}\n  → ${fix}`);

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const rel = (p: string) => relative(root, p).replaceAll("\\", "/");
const read = (p: string) => readFileSync(p, "utf8");

type Action = { name: string; title: string; kind: string; input: unknown; run: unknown };
const isAction = (v: unknown): v is Action =>
  typeof v === "object" && v !== null && "name" in v && "input" in v && "run" in v && "kind" in v;

// 1. 每個功能都登記在 src/actions/index.ts
const { actions } = (await import(pathToFileURL(join(root, "src/actions/index.ts")).href)) as { actions: Action[] };
const names = actions.map((a) => a.name);
for (const n of names) {
  if (!/^[a-z][a-zA-Z0-9]*$/.test(n)) fail(`功能名稱「${n}」格式不對`, "用英文小寫開頭的駝峰式，例如 addSignup");
  if (names.filter((x) => x === n).length > 1) fail(`功能名稱「${n}」重複`, "每個功能的 name 要唯一");
}
const actionFiles = walk(join(root, "src/actions")).filter((f) => f.endsWith(".ts") && basename(f) !== "index.ts");
for (const f of actionFiles) {
  const mod = await import(pathToFileURL(f).href);
  const defs = Object.values(mod).filter(isAction);
  if (defs.length === 0) fail(`${rel(f)} 沒有用 defineAction 定義功能`, "功能檔只放 defineAction；共用的函式放到 src/lib/");
  for (const d of defs) {
    if (!actions.includes(d)) fail(`功能「${d.name}」沒有登記`, `在 src/actions/index.ts 的 actions 陣列加上它（${rel(f)}）`);
  }
}

// 2. 每個功能都有測試
const tests = walk(join(root, "test")).filter((f) => f.endsWith(".test.ts"));
const testText = tests.map(read).join("\n");
for (const n of names) {
  if (!testText.includes(`"${n}"`)) fail(`功能「${n}」沒有測試`, `在 test/ 加測試，用 runAction(actions, "${n}", …) 呼叫它`);
}
// 3. model.json 格式、內部一致，且每個情境都有測試
const modelFile = join(root, "docs/model.json");
if (!existsSync(modelFile)) {
  fail("缺少 docs/model.json", "跟 agent 說「我想做一個 ○○」讓 app-idea 訪問後產生；格式見 scripts/model.ts");
} else {
  let raw: unknown;
  try {
    raw = JSON.parse(read(modelFile));
  } catch (e) {
    fail(`docs/model.json 不是合法 JSON（${(e as Error).message}）`, "檢查逗號、引號與括號是否成對");
  }
  if (raw !== undefined) {
    const parsed = parseModel(raw);
    if (!parsed.ok) {
      for (const err of parsed.errors) fail(`docs/model.json 格式不對：${err}`, "照 scripts/model.ts 的欄位修正；欄位名稱不能多也不能少");
    } else {
      for (const p of checkModel(parsed.model, names)) fail(p.rule, p.fix);
      for (const s of parsed.model.scenarios) {
        if (!new RegExp(`test\\(\\s*["'\`]${s.id}\\s`).test(testText)) {
          fail(`情境 ${s.id} ${s.title} 沒有對應的測試`, `測試名稱用「${s.id} 」開頭，例如 test("${s.id} …", …)`);
        }
      }
    }
  }
}

// 3b. 決定紀錄只追加：已提交的舊檔不能被改、刪、改名
const decDir = join(root, "docs/decisions");
for (const { file, error } of readDecisions(decDir)) {
  if (error) fail(`docs/decisions/${file} ${error}`, "決定紀錄只能由工作台寫入，不要手改；格式錯的檔案請用 git 還原");
}
for (const f of existsSync(decDir) ? readdirSync(decDir) : []) {
  if (f.endsWith(".json") && !DECISION_FILE.test(f)) fail(`docs/decisions/${f} 檔名格式不對`, "決定紀錄由工作台產生，檔名像 2026-01-01T09-00-00-000Z-ab12cd.json");
}
const gitDiff = spawnSync("git", ["diff", "HEAD", "--name-status", "--", "docs/decisions"], { cwd: root, encoding: "utf8" });
if (gitDiff.status === 0) {
  for (const line of gitDiff.stdout.split("\n").filter(Boolean)) {
    const [st, ...paths] = line.split("\t");
    if (st !== "A") fail(`已提交的決定紀錄被${st.startsWith("D") ? "刪除" : "修改"}：${paths.join(" → ")}`, "決定紀錄只追加，用 git checkout HEAD -- docs/decisions 還原；要改決定就在工作台再留一則新的");
  }
}

// 4. 資料庫只在功能裡碰
for (const f of walk(join(root, "src")).filter((f) => f.endsWith(".ts"))) {
  if (rel(f).startsWith("src/actions/")) continue;
  if (rel(f) === "src/kit.ts") continue;
  if (/\.prepare\(/.test(read(f))) fail(`${rel(f)} 直接查資料庫`, "資料庫只在 src/actions/ 的功能裡讀寫");
}

// 5. 畫面只透過 act() 呼叫功能，6. 顏色只用 kit.css 的變數
const pages = walk(join(root, "public")).filter((f) => /\.(html|js|css)$/.test(f));
for (const f of pages) {
  const r = rel(f);
  if (r === "public/kit.js" || r === "public/kit.css") continue;
  const text = read(f);
  if (!r.startsWith("public/mock/") && /\bfetch\(/.test(text)) {
    fail(`${r} 自己寫了 fetch`, '改用 kit.js 的 act()：import { act } from "/kit.js"');
  }
  const color = text.match(/(?:color|background|border|fill|stroke|shadow)[^;"'\n{}]*?(#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\()/);
  if (color) fail(`${r} 寫死了顏色（${color[1]}）`, "改用 kit.css 的變數，例如 var(--accent)、var(--ink-2)；要新顏色就加進 kit.css");
}

// 7. migration 依序編號
const migs = readdirSync(join(root, "migrations")).filter((f) => f.endsWith(".sql")).sort();
migs.forEach((f, i) => {
  const want = String(i + 1).padStart(4, "0");
  if (!new RegExp(`^${want}_[a-z0-9_]+\\.sql$`).test(f)) fail(`migrations/${f} 編號不對`, `應該是 ${want}_英文小寫說明.sql，編號接續不跳號`);
});

if (problems.length) {
  console.error(`守門沒過（${problems.length} 項）：\n\n${problems.join("\n\n")}`);
  process.exit(1);
}
console.log(`守門通過：${names.length} 個功能、${tests.length} 個測試檔、${migs.length} 個 migration`);
