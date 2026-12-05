import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkModel, parseModel } from "../scripts/model.ts";
import { DECISION_FILE, readDecisions, writeDecision } from "../scripts/decisions.ts";
import { buildSummary, parseJunit } from "../scripts/evidence-lib.ts";

const base = {
  goal: "測試用",
  glossary: [{ term: "報名", meaning: "填表占一個名額" }],
  entities: [{ id: "Signup", name: "報名", fields: [{ name: "name", type: "text", required: true }], relations: [{ to: "Signup", kind: "自己" }] }],
  rules: [{ id: "R1", text: "名額滿了不能報名", scenarios: ["S1"] }],
  scenarios: [{ id: "S1", title: "報名", given: "有名額", when: "填表", then: "成功", actions: ["hello"] }],
};
const clone = () => structuredClone(base) as typeof base;

test("model：合法的檔案通過，多一個欄位或缺欄位會擋", () => {
  assert.equal(parseModel(base).ok, true);
  const extra = { ...clone(), typo: 1 };
  assert.equal(parseModel(extra).ok, false);
  const missing = clone() as Record<string, unknown>;
  delete missing.goal;
  const r = parseModel(missing);
  assert.equal(r.ok, false);
  assert.match(r.ok ? "" : r.errors.join(), /goal/);
  const badId = clone();
  badId.scenarios[0].id = "X1";
  assert.equal(parseModel(badId).ok, false);
});

test("model：規則沒有情境、指向不存在的情境、情境用了未登記的功能都會被抓到", () => {
  assert.deepEqual(checkModel(base as never, ["hello"]), []);
  const a = clone();
  a.rules[0].scenarios = [];
  assert.match(checkModel(a as never, ["hello"])[0].rule, /沒有對應任何情境/);
  const b = clone();
  b.rules[0].scenarios = ["S9"];
  assert.match(checkModel(b as never, ["hello"])[0].rule, /不存在的情境 S9/);
  assert.match(checkModel(base as never, ["other"])[0].rule, /未登記的功能「hello」/);
  const c = clone();
  c.entities[0].relations = [{ to: "Nope", kind: "x" }];
  assert.match(checkModel(c as never, ["hello"])[0].rule, /不存在的實體/);
  const d = clone();
  d.scenarios.push({ ...d.scenarios[0] });
  assert.match(checkModel(d as never, ["hello"])[0].rule, /重複/);
});

test("決定紀錄：確認與留言各寫成新檔，不蓋舊檔，空留言被拒", () => {
  const dir = mkdtempSync(join(tmpdir(), "dec-"));
  const t = new Date("2026-01-02T03:04:05.678Z");
  const a = writeDecision(dir, { target: "S1", type: "confirm" }, t);
  const b = writeDecision(dir, { target: "R1", type: "comment", text: "名額改 20" }, t);
  assert.notEqual(a.file, b.file);
  assert.match(a.file, DECISION_FILE);
  assert.equal(readdirSync(dir).length, 2);
  assert.deepEqual(JSON.parse(readFileSync(join(dir, b.file), "utf8")), { target: "R1", type: "comment", text: "名額改 20", at: "2026-01-02T03:04:05.678Z" });
  assert.throws(() => writeDecision(dir, { target: "R1", type: "comment", text: "  " }));
  assert.throws(() => writeDecision(dir, { target: "R1", type: "approve" }));
  writeFileSync(join(dir, "bad.json"), "{}");
  assert.equal(readDecisions(dir).filter((x) => x.error).length, 1);
});

const model = parseModel(base);
if (!model.ok) throw new Error("fixture");
const xml = `<testsuites><testcase name="S1 報名 &amp; 成功" time="0.1"/><testcase name="其他" time="0"><failure message="boom"/></testcase></testsuites>`;

test("證據：junit 解析出通過與失敗，並還原跳脫字元", () => {
  assert.deepEqual(parseJunit(xml), [{ name: "S1 報名 & 成功", ok: true }, { name: "其他", ok: false, failure: "boom" }]);
});

test("證據：ok 要至少一個情境、全部情境有測試且通過、沒有任何失敗的測試", () => {
  const pass = { name: "S1 報名", ok: true };
  const at = "2026-01-01T00:00:00.000Z";
  assert.equal(buildSummary(model.model, [pass], [], at).ok, true);
  assert.equal(buildSummary(model.model, [], [], at).ok, false);
  assert.equal(buildSummary(model.model, [], [], at).scenarios[0].status, "missing");
  assert.equal(buildSummary(model.model, [{ name: "S1 報名", ok: false, failure: "x" }], [], at).scenarios[0].status, "failed");
  assert.equal(buildSummary(model.model, [pass, { name: "別的", ok: false }], [], at).ok, false);
  assert.equal(buildSummary({ ...model.model, scenarios: [] }, [pass], [], at).ok, false);
  const withCalls = buildSummary(model.model, [pass], [{ test: "S1 報名", calls: [{ action: "hello", input: {}, status: 200, body: {} }] }], at);
  assert.equal(withCalls.scenarios[0].tests[0].calls[0].action, "hello");
});
