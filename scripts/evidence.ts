// npm run evidence：跑全部測試，把「每個情境真的通過了沒、測試打了哪些功能」存成給人看的頁面。
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildSummary, parseJunit, type Recorded, type Summary } from "./evidence-lib.ts";
import { parseModel } from "./model.ts";
import { esc, page, STATUS_CLASS, STATUS_LABEL } from "./ui.ts";

const root = join(import.meta.dirname, "..");

export function renderEvidence(s: Summary): string {
  const cards = s.scenarios
    .map((sc) => {
      const tests = sc.tests.length
        ? sc.tests
            .map(
              (t) => `<div><span class="badge ${t.ok ? "good" : "bad"}">${t.ok ? "通過" : "失敗"}</span> 測試：<code>${esc(t.name)}</code>
${t.failure ? `<pre>${esc(t.failure)}</pre>` : ""}
${
  t.calls.length
    ? `<details><summary>呼叫了 ${t.calls.length} 次功能</summary>${t.calls
        .map((c) => `<pre>${esc(c.action)}　狀態 ${c.status}\n輸入：${esc(JSON.stringify(c.input, null, 2))}\n回應：${esc(JSON.stringify(c.body, null, 2))}</pre>`)
        .join("")}</details>`
    : `<p class="muted">這個測試沒有經過 test/helpers/kit-test.ts，所以沒有功能呼叫紀錄。</p>`
}</div>`,
            )
            .join("")
        : `<p class="muted">沒有找到名稱以「${esc(sc.id)} 」開頭的測試。</p>`;
      return `<section class="card" id="${esc(sc.id)}"><div class="row"><h3 style="margin:0">${esc(sc.id)} ${esc(sc.title)}</h3><span class="badge ${STATUS_CLASS[sc.status]}">${STATUS_LABEL[sc.status]}</span></div>
<dl class="kv"><dt>前提</dt><dd>${esc(sc.given)}</dd><dt>動作</dt><dd>${esc(sc.when)}</dd><dt>結果</dt><dd>${esc(sc.then)}</dd></dl>${tests}</section>`;
    })
    .join("");
  const head = s.ok
    ? `<div class="notice good">全部通過：${s.scenarios.length} 個情境、${s.testsRun} 個測試。</div>`
    : `<div class="notice bad">沒有全過：${s.scenarios.filter((x) => x.status !== "passed").length} 個情境未通過，${s.testsFailed} 個測試失敗。</div>`;
  return page("證據頁", `<h1>證據頁</h1><p class="muted">${esc(s.at)}</p>${head}${cards}`);
}

function main() {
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
      copyFileSync(join(root, "public/kit.css"), join(dir, "kit.css"));
    }
    for (const s of summary.scenarios) console.log(`${s.id} ${STATUS_LABEL[s.status]}　${s.title}`);
    console.log(`\n${summary.ok ? "全部通過" : "沒有全過"}。證據頁：evidence/latest/index.html`);
    process.exit(summary.ok ? 0 : 1);
  } finally {
    rmSync(callsDir, { recursive: true, force: true });
  }
}

if (import.meta.url === `file://${process.argv[1]}`) main();
