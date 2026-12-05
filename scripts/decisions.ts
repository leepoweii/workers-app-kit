// 決定紀錄只追加：每次確認或留言都是一個新檔，舊檔不改不刪，歷史才說得清楚「誰在什麼時候同意了什麼」。
import { z } from "zod";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomBytes } from "node:crypto";

export const Decision = z.strictObject({
  target: z.string().min(1).max(100),
  type: z.enum(["confirm", "comment"]),
  text: z.string().max(2000),
  at: z.string(),
});
export type Decision = z.infer<typeof Decision>;

export const DecisionInput = z
  .strictObject({ target: z.string().min(1).max(100), type: z.enum(["confirm", "comment"]), text: z.string().max(2000).default("") })
  .refine((d) => d.type === "confirm" || d.text.trim() !== "", { message: "留言不能是空的", path: ["text"] });

// 檔名不放冒號，Windows 才能 checkout。
export const DECISION_FILE = /^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z-[0-9a-f]{6}\.json$/;

export function writeDecision(dir: string, input: unknown, now: Date = new Date()): { file: string; decision: Decision } {
  const parsed = DecisionInput.parse(input);
  const decision: Decision = { ...parsed, at: now.toISOString() };
  mkdirSync(dir, { recursive: true });
  const file = `${decision.at.replace(/[:.]/g, "-")}-${randomBytes(3).toString("hex")}.json`;
  // wx：同名檔已存在就報錯，不會蓋掉舊紀錄。
  writeFileSync(join(dir, file), JSON.stringify(decision, null, 2) + "\n", { flag: "wx" });
  return { file, decision };
}

export function readDecisions(dir: string): { file: string; decision: Decision | null; error?: string }[] {
  let names: string[] = [];
  try {
    names = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  } catch {
    return [];
  }
  return names.map((file) => {
    try {
      const r = Decision.safeParse(JSON.parse(readFileSync(join(dir, file), "utf8")));
      return r.success ? { file, decision: r.data } : { file, decision: null, error: "格式不對" };
    } catch {
      return { file, decision: null, error: "不是合法 JSON" };
    }
  });
}
