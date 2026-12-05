import { describeActions, runAction, type Db } from "./kit.ts";
import { actions } from "./actions/index.ts";

type Env = {
  DB: Db;
  ASSETS: { fetch(req: Request): Promise<Response> };
  // 管理者密碼：本機寫在 .dev.vars，上線用 npx wrangler secret put ADMIN_PASSWORD
  ADMIN_PASSWORD?: string;
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8" } });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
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
