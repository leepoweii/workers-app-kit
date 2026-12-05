import type { Model } from "./model.ts";

export type Call = { action: string; input: unknown; status: number; body: unknown };
export type TestResult = { name: string; ok: boolean; failure?: string };
export type Recorded = { test: string; calls: Call[] };

export type ScenarioEvidence = {
  id: string;
  title: string;
  given: string;
  when: string;
  then: string;
  status: "passed" | "failed" | "missing";
  tests: { name: string; ok: boolean; failure?: string; calls: Call[] }[];
};
export type Summary = { ok: boolean; at: string; testsRun: number; testsFailed: number; scenarios: ScenarioEvidence[] };

const unescapeXml = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&amp;/g, "&");

// node 內建 junit reporter 的輸出很規整：每個 testcase 要嘛自閉合（通過），要嘛包著 failure。
export function parseJunit(xml: string): TestResult[] {
  const out: TestResult[] = [];
  for (const m of xml.matchAll(/<testcase\b([^>]*?)(\/>|>([\s\S]*?)<\/testcase>)/g)) {
    const name = /\bname="([^"]*)"/.exec(m[1])?.[1];
    if (name === undefined) continue;
    const body = m[3] ?? "";
    const failed = /<(failure|error)\b/.test(body);
    const skipped = /<skipped\b/.test(body);
    const msg = /<(?:failure|error)\b[^>]*?message="([^"]*)"/.exec(body)?.[1];
    out.push({ name: unescapeXml(name), ok: !failed && !skipped, ...(failed ? { failure: unescapeXml(msg ?? "測試失敗") } : {}) });
  }
  return out;
}

export function buildSummary(model: Model, results: TestResult[], recorded: Recorded[], at: string): Summary {
  const scenarios: ScenarioEvidence[] = model.scenarios.map((s) => {
    const mine = results.filter((t) => t.name.startsWith(`${s.id} `));
    const tests = mine.map((t) => ({
      ...t,
      calls: recorded.filter((r) => r.test === t.name).flatMap((r) => r.calls),
    }));
    const status = tests.length === 0 ? "missing" : tests.every((t) => t.ok) ? "passed" : "failed";
    return { id: s.id, title: s.title, given: s.given, when: s.when, then: s.then, status, tests };
  });
  const testsFailed = results.filter((t) => !t.ok).length;
  // 其他測試（非情境）失敗也不算過：證據頁說「全過」就不能有任何一個紅。
  const ok = scenarios.length > 0 && scenarios.every((s) => s.status === "passed") && testsFailed === 0;
  return { ok, at, testsRun: results.length, testsFailed, scenarios };
}
