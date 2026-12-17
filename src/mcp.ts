import { z } from "zod";
import { runAction, type AnyAction, type Ctx } from "./kit.ts";

// MCP（Streamable HTTP，無狀態）：已登記的功能直接變成工具，所以人用的畫面和 agent 用的工具永遠是同一份。
// 只回 JSON、不開 SSE：工具都是一次問一次答，Claude 等 MCP 客戶端都接受。

type JsonRpc = { jsonrpc: "2.0"; id?: string | number | null; method: string; params?: Record<string, unknown> };

const SUPPORTED = ["2026-07-28", "2025-11-25", "2025-06-18", "2025-03-26"];

const reply = (id: JsonRpc["id"], result: unknown) => ({ jsonrpc: "2.0", id: id ?? null, result });
const fail = (id: JsonRpc["id"], code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

function tools(registry: readonly AnyAction[], ctx: Ctx) {
  return registry
    .filter((a) => a.who === "anyone" || ctx.isAdmin)
    .map((a) => ({
      name: a.name,
      title: a.title,
      description: a.description ?? a.title,
      inputSchema: z.toJSONSchema(a.input, { unrepresentable: "any" }),
      annotations: { title: a.title, readOnlyHint: a.kind === "read", destructiveHint: false },
    }));
}

async function handle(msg: JsonRpc, registry: readonly AnyAction[], ctx: Ctx, appName: string) {
  switch (msg.method) {
    case "initialize": {
      const asked = String(msg.params?.protocolVersion ?? "");
      return reply(msg.id, {
        protocolVersion: SUPPORTED.includes(asked) ? asked : SUPPORTED[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: appName, version: "1.0.0" },
        instructions: `${appName} 的功能。每個工具就是 App 裡的一個功能，輸入格式依工具說明。`,
      });
    }
    case "ping":
      return reply(msg.id, {});
    case "tools/list":
      return reply(msg.id, { tools: tools(registry, ctx) });
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      const { status, body } = await runAction(registry, name, msg.params?.arguments ?? {}, ctx);
      if (status === 404) return fail(msg.id, -32602, `沒有這個工具：${name}`);
      // 輸入錯誤、權限不足、業務規則擋下都當成工具結果回傳（isError），agent 才看得到原因並修正後重試。
      return reply(msg.id, {
        content: [{ type: "text", text: JSON.stringify(body.ok ? body.data : body, null, 2) }],
        ...(body.ok ? { structuredContent: { result: body.data } } : {}),
        isError: !body.ok,
      });
    }
    default:
      return fail(msg.id, -32601, `不支援的方法：${msg.method}`);
  }
}

export async function handleMcp(req: Request, registry: readonly AnyAction[], ctx: Ctx, appName = "我的 App"): Promise<Response> {
  if (req.method !== "POST") return new Response("MCP 只接受 POST", { status: 405, headers: { allow: "POST" } });
  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return Response.json(fail(null, -32700, "JSON 格式錯誤"), { status: 400 });
  }
  const batch = Array.isArray(payload) ? payload : [payload];
  const out = [];
  for (const m of batch as JsonRpc[]) {
    if (!m || typeof m.method !== "string") {
      out.push(fail(m?.id, -32600, "不是 JSON-RPC 請求"));
      continue;
    }
    if (m.id === undefined) continue; // 通知（notifications/*）不用回
    out.push(await handle(m, registry, ctx, appName));
  }
  if (out.length === 0) return new Response(null, { status: 202 });
  return Response.json(Array.isArray(payload) ? out : out[0]);
}
