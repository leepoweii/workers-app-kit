// npm run evidence：跑全部測試，把「每個情境真的通過了沒、測試打了哪些功能」存成給人看的頁面。
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { buildSummary, parseJunit, type Recorded, type Summary } from "./evidence-lib.ts";
import { parseModel } from "./model.ts";
import { buildTooling, renderTooling } from "./build-web.ts";

const root = join(import.meta.dirname, "..");
const STATUS_LABEL = { passed: "通過", failed: "失敗", missing: "未跑" } as const;

// 證據頁是單一 HTML（元件、字型、資料都內嵌），直接用檔案打開或轉寄都看得到。
export const renderEvidence = (s: Summary) => renderTooling("證據頁", { page: "evidence", summary: s });

async function main() {
  await buildTooling();
  const parsed = parseModel(JSON.parse(readFileSync(join(root, "docs/model.json"), "utf8")));
  if (!parsed.ok) {
    console.error(`docs/model.json 格式不對：\n${parsed.errors.join("\n")}`);
    process.exit(1);
  }
  const callsDir = mkdtempSync(join(tmpdir(), "kit-calls-"));
  try {
    const run = spawnSync(process.execPath, ["--test", "--test-reporter=junit", "test/**/*.test.ts"], {
      cwd: root,
      encoding: "utf8",
      env: { ...process.env, KIT_CALLS_DIR: callsDir },
      maxBuffer: 64 * 1024 * 1024,
    });
    const results = parseJunit(run.stdout);
    if (results.length === 0) {
      console.error(`沒有取得任何測試結果（可能測試檔語法錯誤）：\n${run.stderr || run.stdout}`);
      process.exit(1);
    }
    const recorded: Recorded[] = readdirSync(callsDir).map((f) => JSON.parse(readFileSync(join(callsDir, f), "utf8")));
    const at = new Date().toISOString();
    const summary = buildSummary(parsed.model, results, recorded, at);

    const stamp = at.replace(/[:.]/g, "-");
    for (const dir of [join(root, "evidence", stamp), join(root, "evidence", "latest")]) {
      rmSync(dir, { recursive: true, force: true });
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, "summary.json"), JSON.stringify(summary, null, 2) + "\n");
      writeFileSync(join(dir, "index.html"), renderEvidence(summary));
    }
    for (const s of summary.scenarios) console.log(`${s.id} ${STATUS_LABEL[s.status]}　${s.title}`);
    console.log(`\n${summary.ok ? "全部通過" : "沒有全過"}。證據頁：evidence/latest/index.html`);
    process.exit(summary.ok ? 0 : 1);
  } finally {
    rmSync(callsDir, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
