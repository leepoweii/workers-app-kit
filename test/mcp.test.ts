import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { defineAction } from "../src/kit.ts";
import { handleMcp } from "../src/mcp.ts";
import { testCtx } from "./helpers/db.ts";

const lookup = defineAction({ name: "lookup", title: "查詢", kind: "read", who: "anyone", input: z.object({ q: z.string().min(1) }), async run({ q }) { return { q }; } });
const wipe = defineAction({ name: "wipe", title: "清除", kind: "write", who: "admin", input: z.object({}), async run() { return "done"; } });
const reg = [lookup, wipe];

const rpc = async (body: unknown, admin = false) => {
  const res = await handleMcp(new Request("https://x/mcp", { method: "POST", body: JSON.stringify(body) }), reg, testCtx({ admin }));
  return { status: res.status, body: res.status === 202 ? null : await res.json() };
};

test("MCP 工具清單依身分過濾：管理者功能只給管理者", async () => {
  const anon = await rpc({ jsonrpc: "2.0", id: 1, method: "tools/list" });
  assert.deepEqual(anon.body.result.tools.map((t: { name: string }) => t.name), ["lookup"]);
  const admin = await rpc({ jsonrpc: "2.0", id: 1, method: "tools/list" }, true);
  assert.deepEqual(admin.body.result.tools.map((t: { name: string }) => t.name), ["lookup", "wipe"]);
  assert.equal(admin.body.result.tools[0].annotations.readOnlyHint, true);
});

test("MCP 呼叫：輸入錯誤與權限不足都以 isError 回給 agent", async () => {
  const bad = await rpc({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "lookup", arguments: { q: "" } } });
  assert.equal(bad.body.result.isError, true);
  const denied = await rpc({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "wipe", arguments: {} } });
  assert.equal(denied.body.result.isError, true);
  const good = await rpc({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "lookup", arguments: { q: "王" } } });
  assert.deepEqual(good.body.result.structuredContent, { result: { q: "王" } });
});

test("MCP 通知不回內容（202），未知方法回 -32601", async () => {
  assert.equal((await rpc({ jsonrpc: "2.0", method: "notifications/initialized" })).status, 202);
  assert.equal((await rpc({ jsonrpc: "2.0", id: 5, method: "nope" })).body.error.code, -32601);
});
