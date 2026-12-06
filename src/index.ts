import { OAuthProvider } from "@cloudflare/workers-oauth-provider";
import { describeActions, runAction, type Db } from "./kit.ts";
import { actions } from "./actions/index.ts";
import { handleMcp } from "./mcp.ts";
import { adminEmails, handleAuth, type AuthEnv, type AuthProps } from "./oauth.ts";

type Env = AuthEnv & {
  DB: Db;
  ASSETS: { fetch(req: Request): Promise<Response> };
  OAUTH_KV: unknown;
  // 管理者密碼（網頁用）：本機寫在 .dev.vars，上線用 npx wrangler secret put ADMIN_PASSWORD
  ADMIN_PASSWORD?: string;
  APP_NAME?: string;
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8" } });

// 網頁、API、OAuth 頁面：沒有登入 token 的請求都走這裡。
const app = {
  async fetch(req: Request, env: Env): Promise<Response> {
    const auth = await handleAuth(req, env);
    if (auth) return auth;

    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);

    if (url.pathname === "/api/actions" && req.method === "GET") return json(describeActions(actions));

    const m = url.pathname.match(/^\/api\/actions\/([A-Za-z0-9]+)$/);
    if (m && req.method === "POST") {
      const raw = await req.json().catch(() => ({}));
      const { status, body } = await runAction(actions, m[1], raw, {
        db: env.DB,
        now: () => new Date(),
        // 沒設 ADMIN_PASSWORD 時沒有人是管理者：忘了設定不會變成全部公開
        isAdmin: !!env.ADMIN_PASSWORD && req.headers.get("x-admin-password") === env.ADMIN_PASSWORD,
      });
      return json(body, status);
    }
    return json({ ok: false, error: "找不到" }, 404);
  },
};

// /mcp：OAuthProvider 先驗過 token 才會進來，ctx.props 是登入時存的 email。
const mcp = {
  async fetch(req: Request, env: Env, ctx: { props: AuthProps }): Promise<Response> {
    // 每次呼叫都重查名單：把 email 從 ADMIN_EMAILS 拿掉，立刻失去管理者權限
    const isAdmin = adminEmails(env).includes(ctx.props.email);
    return handleMcp(req, actions, { db: env.DB, now: () => new Date(), isAdmin }, env.APP_NAME ?? "我的 App");
  },
};

// resource 必須是完整網址，而每個人部署的網址不同，所以依請求的網址建一份並快取。
const providers = new Map<string, OAuthProvider<Env>>();
function providerFor(origin: string) {
  let p = providers.get(origin);
  if (!p) {
    p = new OAuthProvider<Env>({
      apiRoute: "/mcp",
      apiHandler: mcp as never,
      defaultHandler: app as never,
      authorizeEndpoint: "/authorize",
      tokenEndpoint: "/oauth/token",
      clientRegistrationEndpoint: "/oauth/register",
      scopesSupported: ["mcp"],
      resourceMetadata: { resource: `${origin}/mcp` },
      clientIdMetadataDocumentEnabled: true,
    });
    providers.set(origin, p);
  }
  return p;
}

export default {
  fetch(req: Request, env: Env, ctx: never) {
    return providerFor(new URL(req.url).origin).fetch(req, env, ctx);
  },
};
