// npm run workbench：給使用者讀、確認、留言的本機頁面。只用 Node 內建模組，只綁 127.0.0.1。
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseModel, type Model } from "./model.ts";
import { readDecisions, writeDecision, type Decision } from "./decisions.ts";
import type { Summary } from "./evidence-lib.ts";
import { esc, page, STATUS_CLASS, STATUS_LABEL } from "./ui.ts";

const root = join(import.meta.dirname, "..");
const decisionsDir = join(root, "docs/decisions");

const css = `
.item { background: var(--surface); border-radius: var(--radius); padding: var(--s4); margin-bottom: var(--s3); }
.item h3 { margin: 0 0 var(--s2); }
.tools { margin-top: var(--s3); }
.tools .row button { padding: var(--s1) var(--s4); font-size: 14px; }
.tools details { margin-top: var(--s2); }
`;

function tools(target: string, ds: Decision[]) {
  const mine = ds.filter((d) => d.target === target);
  const confirmed = mine.some((d) => d.type === "confirm");
  const comments = mine
    .filter((d) => d.type === "comment")
    .map((d) => `<div class="cmt">${esc(d.text)}<span class="muted">${esc(d.at)}</span></div>`)
    .join("");
  return `<div class="tools">${confirmed ? `<span class="badge good">已確認</span> ` : ""}${comments}
<div class="row"><button data-act="confirm" data-target="${esc(target)}">確認</button>
<button class="secondary" data-act="toggle">留言</button></div>
<form class="decide" hidden data-target="${esc(target)}"><textarea placeholder="哪裡不對、要改成什麼"></textarea><button data-act="comment" type="submit">送出留言</button></form></div>`;
}

function render(): string {
  const raw = existsSync(join(root, "docs/model.json")) ? readFileSync(join(root, "docs/model.json"), "utf8") : "";
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return page("工作台", `<h1>工作台</h1><div class="notice bad">docs/model.json 不存在或不是合法 JSON。</div>`);
  }
  const p = parseModel(json);
  if (!p.ok) return page("工作台", `<h1>工作台</h1><div class="notice bad">docs/model.json 格式不對：<pre>${esc(p.errors.join("\n"))}</pre></div>`);
  const m: Model = p.model;
  const all = readDecisions(decisionsDir);
  const ds = all.flatMap((x) => (x.decision ? [x.decision] : []));
  let ev: Summary | null = null;
  try {
    ev = JSON.parse(readFileSync(join(root, "evidence/latest/summary.json"), "utf8"));
  } catch {}
  const evStatus = (id: string) => ev?.scenarios.find((s) => s.id === id)?.status ?? "missing";

  const glossary = m.glossary.length
    ? `<dl class="kv">${m.glossary.map((g) => `<dt>${esc(g.term)}</dt><dd>${esc(g.meaning)}</dd>`).join("")}</dl>`
    : `<p class="muted">還沒有詞彙。</p>`;
  const entities = m.entities.length
    ? m.entities
        .map(
          (e) => `<div class="item" id="${esc(e.id)}"><h3>${esc(e.name)} <span class="muted">${esc(e.id)}</span></h3>
<div class="table-wrap"><table><tr><th>欄位</th><th>型別</th><th>必填</th><th>說明</th></tr>${e.fields
            .map((f) => `<tr><td>${esc(f.name)}</td><td>${esc(f.type)}</td><td>${f.required ? "是" : "否"}</td><td>${esc(f.note ?? "")}</td></tr>`)
            .join("")}</table></div>
${e.states?.length ? `<p>狀態：<span class="chips">${e.states.map((s) => `<span class="badge">${esc(s)}</span>`).join("")}</span></p>` : ""}
${e.relations?.length ? `<p>關聯：${e.relations.map((r) => `${esc(r.kind)} → <a href="#${esc(r.to)}">${esc(r.to)}</a>`).join("、")}</p>` : ""}
${tools(e.id, ds)}</div>`,
        )
        .join("")
    : `<p class="muted">還沒有資料。</p>`;
  const rules = m.rules.length
    ? m.rules
        .map((r) => `<div class="item" id="${esc(r.id)}"><h3>${esc(r.id)}</h3><p>${esc(r.text)}</p><p class="muted">對應情境：${r.scenarios.map((s) => `<a href="#${esc(s)}">${esc(s)}</a>`).join("、")}</p>${tools(r.id, ds)}</div>`)
        .join("")
    : `<p class="muted">還沒有規則。</p>`;
  const scenarios = m.scenarios
    .map((s) => {
      const st = evStatus(s.id);
      return `<div class="item" id="${esc(s.id)}"><div class="row"><h3 style="margin:0">${esc(s.id)} ${esc(s.title)}</h3>${s.kind === "error" ? `<span class="badge warn">出錯情境</span>` : ""}<span class="badge ${STATUS_CLASS[st]}">${STATUS_LABEL[st]}</span></div>
<dl class="kv"><dt>前提</dt><dd>${esc(s.given)}</dd><dt>動作</dt><dd>${esc(s.when)}</dd><dt>結果</dt><dd>${esc(s.then)}</dd></dl>${tools(s.id, ds)}</div>`;
    })
    .join("");
  const log = all.length
    ? all
        .slice()
        .reverse()
        .map((x) => (x.decision ? `<tr><td>${esc(x.decision.at)}</td><td>${esc(x.decision.target)}</td><td>${x.decision.type === "confirm" ? "確認" : "留言"}</td><td>${esc(x.decision.text)}</td></tr>` : `<tr><td colspan="4">${esc(x.file)}：${esc(x.error ?? "")}</td></tr>`))
        .join("")
    : "";
  const evNote = ev ? `最近一次證據：${esc(ev.at)}` : `還沒有證據，跑 npm run evidence 會產生。`;
  const body = `<h1>工作台</h1><p class="muted">每次重新整理都會重讀檔案。${evNote}</p>
<h2>目標</h2><div class="item"><p>${esc(m.goal)}</p></div>
<h2>詞彙</h2>${glossary}<h2>資料</h2>${entities}<h2>規則</h2>${rules}<h2>情境</h2>${scenarios}
<h2>決定紀錄</h2>${log ? `<div class="table-wrap"><table><tr><th>時間</th><th>對象</th><th>種類</th><th>內容</th></tr>${log}</table></div>` : `<p class="muted">還沒有紀錄。</p>`}
<script>
async function send(target, type, text) {
  const r = await fetch("/decide", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ target, type, text }) });
  if (!r.ok) { alert((await r.json()).error || "送出失敗"); return; }
  location.reload();
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-act]"); if (!b) return;
  if (b.dataset.act === "confirm") send(b.dataset.target, "confirm", "");
  if (b.dataset.act === "toggle") { const f = b.closest(".tools").querySelector("form"); f.hidden = !f.hidden; }
});
document.addEventListener("submit", (e) => { e.preventDefault(); const f = e.target; send(f.dataset.target, "comment", f.querySelector("textarea").value); });
</script>`;
  return page("工作台", body, css);
}

export function targetIds(m: Model): Set<string> {
  return new Set([...m.entities.map((e) => e.id), ...m.rules.map((r) => r.id), ...m.scenarios.map((s) => s.id)]);
}

const server = createServer((req, res) => {
  const send = (code: number, type: string, body: string) => {
    res.writeHead(code, { "content-type": `${type}; charset=utf-8`, "cache-control": "no-store" });
    res.end(body);
  };
  // 擋 DNS rebinding：只接受 localhost／127.0.0.1 的 Host。
  if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host ?? "")) return send(403, "text/plain", "forbidden");
  if (req.method === "GET" && (req.url === "/" || req.url?.startsWith("/?"))) return send(200, "text/html", render());
  if (req.method === "GET" && req.url === "/kit.css") return send(200, "text/css", readFileSync(join(root, "public/kit.css"), "utf8"));
  if (req.method === "POST" && req.url === "/decide") {
    // 要求 JSON：別的網站的表單送不出 application/json 而不經預檢，順便擋掉 CSRF。
    if (!req.headers["content-type"]?.startsWith("application/json")) return send(415, "application/json", JSON.stringify({ error: "需要 JSON" }));
    let data = "";
    req.on("data", (c) => {
      data += c;
      if (data.length > 20_000) req.destroy();
    });
    req.on("end", () => {
      try {
        const input = JSON.parse(data);
        const p = parseModel(JSON.parse(readFileSync(join(root, "docs/model.json"), "utf8")));
        if (!p.ok || !targetIds(p.model).has(input?.target)) return send(400, "application/json", JSON.stringify({ error: `沒有這個項目：${input?.target}` }));
        const { file } = writeDecision(decisionsDir, input);
        send(200, "application/json", JSON.stringify({ ok: true, file }));
      } catch (e) {
        send(400, "application/json", JSON.stringify({ error: e instanceof Error ? e.message : "送出失敗" }));
      }
    });
    return;
  }
  send(404, "text/plain", "not found");
});

if (import.meta.url === `file://${process.argv[1]}`) {
  const want = Number(process.env.PORT ?? 8790);
  server.once("error", () => server.listen(0, "127.0.0.1"));
  server.on("listening", () => {
    const a = server.address();
    console.log(`工作台：http://127.0.0.1:${typeof a === "object" && a ? a.port : want}/`);
  });
  server.listen(want, "127.0.0.1");
}
