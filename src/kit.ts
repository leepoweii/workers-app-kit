import { z } from "zod";

// D1 與測試用的 node:sqlite 都符合這個介面，action 不必知道自己跑在哪裡。
export interface Stmt {
  bind(...values: unknown[]): Stmt;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  run(): Promise<{ meta: { changes: number; last_row_id: number } }>;
}
export interface Db {
  prepare(sql: string): Stmt;
}

// isAdmin：這次呼叫帶了正確的管理者密碼（ADMIN_PASSWORD）。
export type Ctx = { db: Db; now: () => Date; isAdmin: boolean };

// N 保留功能名稱的字面型別，畫面的 act("hello", …) 才能檢查輸入與回傳。
export type ActionDef<I extends z.ZodType, O, N extends string = string> = {
  name: N;
  title: string;
  kind: "read" | "write";
  // 誰能用：anyone＝任何人；admin＝要管理者密碼。由 runAction 統一檢查，功能裡不用再判斷。
  who: "anyone" | "admin";
  input: I;
  run: (input: z.infer<I>, ctx: Ctx) => Promise<O>;
};

export function defineAction<I extends z.ZodType, O, const N extends string>(def: ActionDef<I, O, N>): ActionDef<I, O, N> {
  return def;
}

// 這是給使用者看的錯誤：action 裡 throw 它，畫面會顯示 message。
export class ActionError extends Error {}

// biome-ignore lint: registry 內每個 action 的型別都不同
export type AnyAction = ActionDef<any, any>;

export type ActionResult =
  | { ok: true; data: unknown }
  | { ok: false; error: string; issues?: { path: string; message: string }[] };

export async function runAction(
  registry: readonly AnyAction[],
  name: string,
  raw: unknown,
  ctx: Ctx,
): Promise<{ status: number; body: ActionResult }> {
  const action = registry.find((a) => a.name === name);
  if (!action) return { status: 404, body: { ok: false, error: `沒有這個功能：${name}` } };
  if (action.who === "admin" && !ctx.isAdmin) return { status: 401, body: { ok: false, error: "需要管理者密碼" } };
  const parsed = action.input.safeParse(raw ?? {});
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i: { path: PropertyKey[]; message: string }) => ({ path: i.path.map(String).join("."), message: i.message }));
    return { status: 400, body: { ok: false, error: "輸入的資料不對", issues } };
  }
  try {
    return { status: 200, body: { ok: true, data: await action.run(parsed.data, ctx) } };
  } catch (e) {
    if (e instanceof ActionError) return { status: 400, body: { ok: false, error: e.message } };
    throw e;
  }
}

export function describeActions(registry: readonly AnyAction[]) {
  return registry.map((a) => ({
    name: a.name,
    title: a.title,
    kind: a.kind,
    who: a.who,
    input: z.toJSONSchema(a.input, { unrepresentable: "any" }),
  }));
}
