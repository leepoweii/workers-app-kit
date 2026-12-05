import assert from "node:assert/strict";
import { actions } from "../src/actions/index.ts";
import { testCtx } from "./helpers/db.ts";
import { test, runAction } from "./helpers/kit-test.ts";

test("S0 打開 App 會看到 App 名稱", async () => {
  const { status, body } = await runAction(actions, "hello", {}, testCtx());
  assert.equal(status, 200);
  assert.deepEqual(body, { ok: true, data: { app: "我的 App", time: "2026-01-01T09:00:00.000Z" } });
});

test("沒有登記的功能回 404", async () => {
  const { status } = await runAction(actions, "nope", {}, testCtx());
  assert.equal(status, 404);
});
