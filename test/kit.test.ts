import { test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import { defineAction, runAction } from "../src/kit.ts";
import { testCtx } from "./helpers/db.ts";

const secret = defineAction({
  name: "secret", title: "管理者才能用", kind: "read", who: "admin", input: z.object({}),
  async run() { return "ok"; },
});

test("管理者功能沒帶密碼回 401，帶了才能用", async () => {
  assert.equal((await runAction([secret], "secret", {}, testCtx())).status, 401);
  assert.equal((await runAction([secret], "secret", {}, testCtx({ admin: true }))).status, 200);
});
