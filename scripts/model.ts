// docs/model.json 是 DDD（詞彙、資料、規則）＋BDD（情境）的唯一來源。
// 用 Zod 擋格式，是因為 agent 手寫 JSON 容易漏欄位、打錯 id，要在 npm run check 就擋下。
import { z } from "zod";

const Field = z.strictObject({
  name: z.string().min(1),
  type: z.string().min(1),
  required: z.boolean(),
  note: z.string().optional(),
});
const Entity = z.strictObject({
  id: z.string().regex(/^[A-Za-z][A-Za-z0-9_]*$/, "實體 id 用英文開頭的英數字，例如 Signup"),
  name: z.string().min(1),
  fields: z.array(Field),
  states: z.array(z.string().min(1)).optional(),
  relations: z.array(z.strictObject({ to: z.string().min(1), kind: z.string().min(1) })).optional(),
});
const Rule = z.strictObject({
  id: z.string().regex(/^R\d+$/, "規則 id 要像 R1"),
  text: z.string().min(1),
  scenarios: z.array(z.string().regex(/^S\d+$/, "情境 id 要像 S1")),
});
const Scenario = z.strictObject({
  id: z.string().regex(/^S\d+$/, "情境 id 要像 S1"),
  title: z.string().min(1),
  given: z.string().min(1),
  when: z.string().min(1),
  then: z.string().min(1),
  actions: z.array(z.string()).optional(),
  kind: z.enum(["normal", "error"]).optional(),
});

export const Model = z.strictObject({
  goal: z.string().min(1),
  glossary: z.array(z.strictObject({ term: z.string().min(1), meaning: z.string().min(1) })),
  entities: z.array(Entity),
  rules: z.array(Rule),
  scenarios: z.array(Scenario),
});
export type Model = z.infer<typeof Model>;

export type Problem = { rule: string; fix: string };

export function parseModel(raw: unknown): { ok: true; model: Model } | { ok: false; errors: string[] } {
  const r = Model.safeParse(raw);
  if (r.success) return { ok: true, model: r.data };
  return {
    ok: false,
    errors: r.error.issues.map((i: { path: PropertyKey[]; message: string }) => `${i.path.map(String).join(".") || "（最外層）"}：${i.message}`),
  };
}

// 跨欄位的一致性：格式對了不代表指到的東西存在。
export function checkModel(model: Model, actionNames: readonly string[]): Problem[] {
  const out: Problem[] = [];
  const dup = (kind: string, ids: string[]) => {
    for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) {
      out.push({ rule: `${kind} id「${id}」重複`, fix: `docs/model.json 的 ${kind} id 要唯一，改掉其中一個` });
    }
  };
  dup("實體", model.entities.map((e) => e.id));
  dup("規則", model.rules.map((r) => r.id));
  dup("情境", model.scenarios.map((s) => s.id));
  const sids = new Set(model.scenarios.map((s) => s.id));
  const eids = new Set(model.entities.map((e) => e.id));
  for (const r of model.rules) {
    if (r.scenarios.length === 0) {
      out.push({ rule: `規則 ${r.id} 沒有對應任何情境`, fix: `在 ${r.id} 的 scenarios 填至少一個情境 id；沒有情境能驗證的規則等於沒人檢查，請先補情境` });
    }
    for (const s of r.scenarios) {
      if (!sids.has(s)) out.push({ rule: `規則 ${r.id} 指向不存在的情境 ${s}`, fix: `在 scenarios 補上 ${s}，或把 ${r.id} 的 scenarios 改成存在的 id` });
    }
  }
  for (const e of model.entities) {
    for (const rel of e.relations ?? []) {
      if (!eids.has(rel.to)) out.push({ rule: `實體 ${e.id} 的關聯指向不存在的實體「${rel.to}」`, fix: `把 relations.to 改成 entities 裡有的 id` });
    }
  }
  for (const s of model.scenarios) {
    for (const a of s.actions ?? []) {
      if (!actionNames.includes(a)) out.push({ rule: `情境 ${s.id} 的 actions 有未登記的功能「${a}」`, fix: `先在 src/actions/index.ts 登記 ${a}，或把情境 actions 改成已登記的名稱（目前有：${actionNames.join("、") || "無"}）` });
    }
  }
  return out;
}
