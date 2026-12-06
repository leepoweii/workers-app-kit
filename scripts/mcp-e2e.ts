// 本機端到端測試 /mcp 的 OAuth：起一個假的 Google，扮成 MCP 客戶端（像 Claude 那樣）走完整個流程再呼叫工具。
// 用法：npm run test:mcp（會自己起 wrangler dev 與假 Google，跑完關掉）
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { writeFileSync, existsSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { createHash, randomBytes } from "node:crypto";

const root = join(import.meta.dirname, "..");
const APP = "http://127.0.0.1:8788";
const FAKE = "http://127.0.0.1:8899";
const CLIENT_ID = "fake-google-client";
const ADMIN = "owner@example.com";
let nextEmail = ADMIN;

const b64url = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const fakeJwt = (claims: object) => `${b64url('{"alg":"none"}')}.${b64url(JSON.stringify(claims))}.`;

// 假 Google：/auth 直接帶 code 轉回 App 的 /callback；/token 回一張 id_token
const fake = createServer(async (req, res) => {
  const u = new URL(req.url ?? "/", FAKE);
  if (u.pathname === "/auth") {
    const back = new URL(u.searchParams.get("redirect_uri")!);
    back.searchParams.set("code", "fake-code");
    back.searchParams.set("state", u.searchParams.get("state")!);
    res.writeHead(302, { location: back.toString() }).end();
    return;
  }
  if (u.pathname === "/token") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ id_token: fakeJwt({ aud: CLIENT_ID, email: nextEmail, email_verified: true }) }));
    return;
  }
  res.writeHead(404).end();
});
await new Promise<void>((r) => fake.listen(8899, "127.0.0.1", r));

const varsFile = join(root, ".dev.vars");
const hadVars = existsSync(varsFile) ? readFileSync(varsFile, "utf8") : null;
writeFileSync(
  varsFile,
  [`GOOGLE_CLIENT_ID=${CLIENT_ID}`, "GOOGLE_CLIENT_SECRET=fake-secret", `ADMIN_EMAILS=${ADMIN}`,
    `GOOGLE_AUTH_URL=${FAKE}/auth`, `GOOGLE_TOKEN_URL=${FAKE}/token`, "ADMIN_PASSWORD=test-pw"].join("\n"),
);
const dev = spawn(process.platform === "win32" ? "npx.cmd" : "npx", ["wrangler", "dev", "--port", "8788", "--ip", "127.0.0.1"], {
  cwd: root, stdio: ["ignore", "pipe", "pipe"], shell: process.platform === "win32",
});
let devLog = "";
dev.stdout.on("data", (d) => (devLog += d));
dev.stderr.on("data", (d) => (devLog += d));

let failed = 0;
const ok = (cond: unknown, label: string) => {
  console.log(`${cond ? "PASS" : "FAIL"} ${label}`);
  if (!cond) failed++;
};
const cookiesOf = (r: Response) => r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");

async function authorize(email: string) {
  nextEmail = email;
  const reg = await fetch(`${APP}/oauth/register`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ client_name: "測試客戶端", redirect_uris: ["http://127.0.0.1:9999/cb"], token_endpoint_auth_method: "none" }),
  });
  const client = (await reg.json()) as { client_id: string };
  const verifier = b64url(randomBytes(32));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  const q = new URLSearchParams({
    response_type: "code", client_id: client.client_id, redirect_uri: "http://127.0.0.1:9999/cb",
    code_challenge: challenge, code_challenge_method: "S256", state: "s1", scope: "mcp", resource: `${APP}/mcp`,
  });
  const consent = await fetch(`${APP}/authorize?${q}`);
  const html = await consent.text();
  const handle = html.match(/name="handle" value="([^"]+)"/)?.[1] ?? "";
  const approve = await fetch(`${APP}/authorize`, {
    method: "POST", redirect: "manual",
    headers: { "content-type": "application/x-www-form-urlencoded", cookie: cookiesOf(consent) },
    body: new URLSearchParams({ handle, decision: "approve" }),
  });
  const toGoogle = approve.headers.get("location") ?? "";
  const g = await fetch(toGoogle, { redirect: "manual" });
  const cb = await fetch(g.headers.get("location")!, { redirect: "manual", headers: { cookie: cookiesOf(approve) } });
  return { client, verifier, html, handle, toGoogle, cb };
}

try {
  for (let i = 0; i < 60; i++) {
    if (await fetch(`${APP}/`).then(() => true, () => false)) break;
    await new Promise((r) => setTimeout(r, 1000));
  }
  const prm = await fetch(`${APP}/.well-known/oauth-protected-resource/mcp`).then((r) => r.json()) as { resource?: string };
  ok(prm.resource === `${APP}/mcp`, "受保護資源說明檔指向自己的 /mcp");
  const anon = await fetch(`${APP}/mcp`, { method: "POST", body: "{}" });
  ok(anon.status === 401 && (anon.headers.get("www-authenticate") ?? "").includes("resource_metadata"), "沒帶 token 打 /mcp 回 401 並指出去哪登入");

  const a = await authorize(ADMIN);
  ok(a.html.includes("測試客戶端") && a.handle, "同意頁顯示客戶端名稱");
  ok(a.toGoogle.startsWith(`${FAKE}/auth`) && a.toGoogle.includes("code_challenge="), "按允許後轉去 Google（帶 PKCE）");
  const back = new URL(a.cb.headers.get("location") ?? "http://x/");
  ok(back.origin === "http://127.0.0.1:9999" && back.searchParams.get("code"), "Google 回來後把授權碼交回客戶端");

  const tok = await fetch(`${APP}/oauth/token`, {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "authorization_code", code: back.searchParams.get("code")!, redirect_uri: "http://127.0.0.1:9999/cb",
      client_id: a.client.client_id, code_verifier: a.verifier, resource: `${APP}/mcp` }),
  }).then((r) => r.json()) as { access_token?: string };
  ok(tok.access_token, "換到 access token");

  const rpc = (body: object) => fetch(`${APP}/mcp`, {
    method: "POST", headers: { authorization: `Bearer ${tok.access_token}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify(body),
  }).then((r) => r.json()) as Promise<any>;
  const init = await rpc({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } });
  ok(init.result?.serverInfo?.name, "MCP initialize");
  const list = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  ok(list.result?.tools?.some((t: any) => t.name === "hello"), "tools/list 列出已登記的功能");
  const call = await rpc({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "hello", arguments: {} } });
  ok(call.result?.isError === false && String(call.result?.content?.[0]?.text).includes("我的 App"), "tools/call 呼叫 hello 成功");

  const b = await authorize("stranger@example.com");
  ok(b.cb.status === 403 && (await b.cb.text()).includes("沒有權限"), "不在 ADMIN_EMAILS 的帳號登入被擋（403）");
} catch (e) {
  failed++;
  console.error("FAIL 例外：", e);
  console.error(devLog.slice(-2000));
} finally {
  dev.kill();
  fake.close();
  if (hadVars === null) rmSync(varsFile);
  else writeFileSync(varsFile, hadVars);
}
console.log(failed ? `\n${failed} 項失敗` : "\n全部通過");
process.exit(failed ? 1 : 0);
