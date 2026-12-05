import { z } from "zod";
import { defineAction } from "../kit.ts";

export const hello = defineAction({
  name: "hello",
  title: "確認 App 正常運作",
  kind: "read",
  who: "anyone",
  input: z.object({}),
  async run(_input, { db, now }) {
    const row = await db.prepare("SELECT value FROM app_info WHERE key = ?").bind("name").first<{ value: string }>();
    return { app: row?.value ?? "我的 App", time: now().toISOString() };
  },
});
