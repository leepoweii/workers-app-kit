// 證據頁要知道「哪個測試呼叫了哪些功能」。情境測試從這裡匯入 test 與 runAction，呼叫就會被記下來。
// 只有 npm run evidence 會設 KIT_CALLS_DIR；平常 npm test 不寫任何檔案。
import { test as nodeTest } from "node:test";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runAction as kitRunAction } from "../../src/kit.ts";
import type { Call } from "../../scripts/evidence-lib.ts";

let calls: Call[] = [];
let seq = 0;

export const runAction: typeof kitRunAction = async (registry, name, raw, ctx) => {
  const r = await kitRunAction(registry, name, raw, ctx);
  calls.push({ action: name, input: raw ?? {}, status: r.status, body: r.body });
  return r;
};

export function test(name: string, fn: () => Promise<void> | void) {
  return nodeTest(name, async () => {
    calls = [];
    try {
      await fn();
    } finally {
      const dir = process.env.KIT_CALLS_DIR;
      if (dir) {
        mkdirSync(dir, { recursive: true });
        writeFileSync(join(dir, `${process.pid}-${seq++}.json`), JSON.stringify({ test: name, calls }));
      }
    }
  });
}
