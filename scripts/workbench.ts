// npm run workbench：給使用者讀、確認、留言的本機頁面。伺服器只用 Node 內建模組，只綁 127.0.0.1；畫面用 web/src/tooling 打包好的同一套元件。
import { createServer } from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseModel, type Model } from "./model.ts";
import { readDecisions, writeDecision } from "./decisions.ts";
import type { Summary } from "./evidence-lib.ts";
import { buildTooling, renderTooling } from "./build-web.ts";

const root = join(import.meta.dirname, "..");
const decisionsDir = join(root, "docs/decisions");

// 每次重新整理都重讀檔案，agent 改完模型，使用者重新整理就看得到。
function render(): string {
  let model: Model | null = null;
  let modelError: string | null = null;
  try {
    const p = parseModel(JSON.parse(readFileSync(join(root, "docs/model.json"), "utf8")));
    if (p.ok) model = p.model;
    else modelError = `格式不對：\n${p.errors.join("\n")}`;
  } catch {
    modelError = existsSync(join(root, "docs/model.json")) ? "不是合法 JSON。" : "檔案不存在。";
  }
  let evidence: Summary | null = null;
  try {
    evidence = JSON.parse(readFileSync(join(root, "evidence/latest/summary.json"), "utf8"));
  } catch {}
  return renderTooling("工作台", { page: "workbench", model, modelError, decisions: readDecisions(decisionsDir), evidence });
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await buildTooling();
  const want = Number(process.env.PORT ?? 8790);
  server.once("error", () => server.listen(0, "127.0.0.1"));
  server.on("listening", () => {
    const a = server.address();
    console.log(`工作台：http://127.0.0.1:${typeof a === "object" && a ? a.port : want}/`);
  });
  server.listen(want, "127.0.0.1");
}
