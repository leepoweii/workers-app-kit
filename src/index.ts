import { describeActions, runAction, type Db } from "./kit.ts";
import { actions } from "./actions/index.ts";

type Env = {
  DB: Db;
  ASSETS: { fetch(req: Request): Promise<Response> };
  APP_PASSWORD?: string;
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8" } });

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);

    // 沒有登入系統之前的最低防線：設了 APP_PASSWORD 就要帶密碼才能呼叫功能。
    if (env.APP_PASSWORD && req.headers.get("x-app-password") !== env.APP_PASSWORD) {
      return json({ ok: false, error: "需要密碼" }, 401);
    }

    if (url.pathname === "/api/actions" && req.method === "GET") return json(describeActions(actions));

    const m = url.pathname.match(/^\/api\/actions\/([A-Za-z0-9]+)$/);
    if (m && req.method === "POST") {
      const raw = await req.json().catch(() => ({}));
      const { status, body } = await runAction(actions, m[1], raw, { db: env.DB, now: () => new Date() });
      return json(body, status);
    }
    return json({ ok: false, error: "找不到" }, 404);
  },
};
