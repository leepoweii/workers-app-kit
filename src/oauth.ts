import { authorizationErrorRedirect, type OAuthHelpers, type ConsentDescription } from "@cloudflare/workers-oauth-provider";

// Claude 等 MCP 客戶端用 OAuth 連進來；登入這一步交給 Google，App 只認 ADMIN_EMAILS 名單裡的人。
// 流程：/authorize 顯示同意頁 → 按允許後轉去 Google → Google 帶 code 回 /callback → 換到 email → 發 token 給客戶端。

export type AuthEnv = {
  OAUTH_PROVIDER: OAuthHelpers;
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  ADMIN_EMAILS?: string;
  // 只給本機測試換成假的 Google；正式環境不要設
  GOOGLE_AUTH_URL?: string;
  GOOGLE_TOKEN_URL?: string;
};

export type AuthProps = { email: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function adminEmails(env: AuthEnv): string[] {
  return (env.ADMIN_EMAILS ?? "").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
}

function page(title: string, body: string, headers = new Headers(), status = 200) {
  headers.set("content-type", "text/html; charset=utf-8");
  const html = `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title><style>
body{font-family:"Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif;max-width:440px;margin:48px auto;padding:0 20px;line-height:1.7;color:CanvasText;background:Canvas}
h1{font-size:22px}.box{border:1px solid GrayText;border-radius:12px;padding:16px;margin:16px 0}
button{font:inherit;font-weight:600;padding:10px 20px;border-radius:999px;border:1px solid GrayText;cursor:pointer;margin-right:8px}
button.primary{background:CanvasText;color:Canvas}.muted{color:GrayText;font-size:14px}
</style></head><body><h1>${esc(title)}</h1>${body}</body></html>`;
  return new Response(html, { status, headers });
}

function consentPage(d: ConsentDescription, handle: string, headers: Headers) {
  const origin = d.clientDomain ? `來自 <b>${esc(d.clientDomain)}</b>。` : "這個程式自己登記名稱，名稱沒有經過驗證。";
  const local = d.redirectIsLoopback
    ? '<p><b>授權會交給你這台電腦上的程式。</b>只有你剛剛自己在那個程式按了連接，才繼續。</p>'
    : "";
  return page(
    `允許「${d.clientName}」使用這個 App？`,
    `<div class="box"><p>${origin}授權會送到 <b>${esc(d.redirectHost)}</b>。</p>${local}
<p>允許後，它可以用你的身分使用這個 App 的所有功能（跟管理者一樣）。</p></div>
<form method="post"><input type="hidden" name="handle" value="${esc(handle)}">
<button class="primary" name="decision" value="approve">用 Google 登入並允許</button>
<button name="decision" value="deny">拒絕</button></form>
<p class="muted">只有 App 管理者名單裡的 Google 帳號能完成登入。</p>`,
    headers,
  );
}

async function s256(verifier: string) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return btoa(String.fromCharCode(...new Uint8Array(hash))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function decodeJwtPayload(jwt: string): Record<string, unknown> {
  const part = jwt.split(".")[1] ?? "";
  const b64 = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))));
}

export async function handleAuth(req: Request, env: AuthEnv): Promise<Response | null> {
  const url = new URL(req.url);
  if (url.pathname !== "/authorize" && url.pathname !== "/callback") return null;

  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET || adminEmails(env).length === 0) {
    return page(
      "還沒設定 Google 登入",
      `<p>要讓 Claude 連進來，App 擁有者需要先設定 <code>GOOGLE_CLIENT_ID</code>、<code>GOOGLE_CLIENT_SECRET</code>、<code>ADMIN_EMAILS</code>。</p>
<p class="muted">跟 agent 說「幫我設定 Google 登入」，它會用 google-login skill 帶你做。</p>`,
      new Headers(),
      503,
    );
  }
  const oauth = env.OAUTH_PROVIDER;
  const redirectUri = `${url.origin}/callback`;

  if (url.pathname === "/authorize" && req.method === "GET") {
    const authReq = await oauth.parseAuthRequest(req);
    const details = await oauth.describeConsent(authReq);
    const consent = await oauth.beginConsent(authReq);
    return consentPage(details, consent.handle, consent.headers);
  }

  if (url.pathname === "/authorize" && req.method === "POST") {
    const form = await req.formData();
    const handle = String(form.get("handle") ?? "");
    if (form.get("decision") !== "approve") {
      const denied = await oauth.denyConsent(req, handle);
      return new Response(null, { status: 302, headers: denied.headers });
    }
    const approved = await oauth.approveConsent(req, handle);
    const verifier = crypto.randomUUID() + crypto.randomUUID();
    const { state, headers } = await oauth.beginUpstream(approved.request, { data: { verifier }, headers: approved.headers });
    const google = new URL(env.GOOGLE_AUTH_URL ?? "https://accounts.google.com/o/oauth2/v2/auth");
    google.search = new URLSearchParams({
      client_id: env.GOOGLE_CLIENT_ID,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: "openid email",
      state,
      code_challenge: await s256(verifier),
      code_challenge_method: "S256",
      prompt: "select_account",
    }).toString();
    headers.set("Location", google.toString());
    return new Response(null, { status: 302, headers });
  }

  if (url.pathname === "/callback" && req.method === "GET") {
    const { request: original, data, headers } = await oauth.finishUpstream<{ verifier: string }>(req);
    const code = url.searchParams.get("code");
    if (url.searchParams.get("error") || !code) {
      headers.set("Location", authorizationErrorRedirect(original, "access_denied"));
      return new Response(null, { status: 302, headers });
    }
    const res = await fetch(env.GOOGLE_TOKEN_URL ?? "https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.GOOGLE_CLIENT_ID,
        client_secret: env.GOOGLE_CLIENT_SECRET,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
        code_verifier: data.verifier,
      }),
    });
    const tokens = (await res.json().catch(() => ({}))) as { id_token?: string; error?: string };
    if (!res.ok || !tokens.id_token) return page("Google 登入失敗", `<p>Google 回應：${esc(tokens.error ?? String(res.status))}</p>`, headers, 502);
    // id_token 是直接從 Google 的 token 端點用 client secret 換來的（不是經過瀏覽器），所以只需檢查欄位、不必另驗簽章。
    const claims = decodeJwtPayload(tokens.id_token);
    const email = String(claims.email ?? "").toLowerCase();
    if (claims.aud !== env.GOOGLE_CLIENT_ID || claims.email_verified !== true || !email) {
      return page("Google 登入失敗", "<p>Google 帳號資料不完整或 Email 未驗證。</p>", headers, 403);
    }
    if (!adminEmails(env).includes(email)) {
      return page("這個帳號沒有權限", `<p><b>${esc(email)}</b> 不在這個 App 的管理者名單裡。請 App 擁有者把它加進 <code>ADMIN_EMAILS</code>。</p>`, headers, 403);
    }
    const { redirectTo } = await oauth.completeAuthorization({
      request: original,
      userId: email,
      metadata: {},
      scope: original.scope,
      props: { email } satisfies AuthProps,
    });
    headers.set("Location", redirectTo);
    return new Response(null, { status: 302, headers });
  }
  return new Response("Method Not Allowed", { status: 405 });
}
