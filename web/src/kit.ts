// 畫面呼叫功能只走這裡，不要自己寫 fetch（npm run check 會擋）。
// 用法：const r = await act("addSignup", { name: "王小明" });  名稱、輸入、回傳都有型別檢查。
import { useCallback, useEffect, useState } from "react";
import type { z } from "zod";
import type { actions } from "../../src/actions/index.ts";
import type { ActionDef } from "../../src/kit.ts";

type Registered = (typeof actions)[number];
export type ActionName = Registered["name"];
type Def<N extends ActionName> = Extract<Registered, { name: N }>;
export type ActionInput<N extends ActionName> = Def<N> extends ActionDef<infer I, any, any> ? z.input<I> : never;
export type ActionOutput<N extends ActionName> = Def<N> extends ActionDef<any, infer O, any> ? Awaited<O> : never;

const PASSWORD_KEY = "admin-password";

function savedPassword(): string {
  try {
    return localStorage.getItem(PASSWORD_KEY) ?? "";
  } catch {
    return "";
  }
}

// {} 是「沒有欄位」的輸入：這種功能可以不帶第二個參數。
type InputArg<N extends ActionName> = {} extends ActionInput<N> ? [input?: ActionInput<N>] : [input: ActionInput<N>];

export async function act<N extends ActionName>(name: N, ...[input]: InputArg<N>): Promise<ActionOutput<N>> {
  return (await callAction(name, input ?? {})) as ActionOutput<N>;
}

/** 依名稱呼叫任何功能（操作台用；一般頁面用 act()）。 */
export async function callAction(name: string, input: unknown): Promise<unknown> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(`/api/actions/${encodeURIComponent(name)}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-password": savedPassword() },
      body: JSON.stringify(input),
    });
    if (res.status === 401 && attempt === 0) {
      const pw = prompt(savedPassword() ? "管理者密碼不對，請再輸入一次" : "這個功能需要管理者密碼");
      if (pw === null) break;
      localStorage.setItem(PASSWORD_KEY, pw);
      continue;
    }
    const body = await res.json().catch(() => ({ ok: false, error: `伺服器錯誤（${res.status}）` }));
    if (!body.ok) {
      const detail = ((body.issues ?? []) as { path: string; message: string }[]).map((i) => `${i.path}：${i.message}`).join("\n");
      throw new Error(detail ? `${body.error}\n${detail}` : body.error);
    }
    return body.data;
  }
  throw new Error("需要管理者密碼");
}

/** 管理者登出：清掉這台裝置記住的密碼。 */
export function adminLogout() {
  localStorage.removeItem(PASSWORD_KEY);
}

export function isAdminRemembered(): boolean {
  return savedPassword() !== "";
}

export type ActionInfo = { name: string; title: string; kind: "read" | "write"; who: "anyone" | "admin"; input: JsonSchema };
export type JsonSchema = { type?: string; description?: string; enum?: unknown[]; properties?: Record<string, JsonSchema>; required?: string[]; items?: JsonSchema };

/** 所有已登記功能的清單與輸入格式（操作台用）。 */
export async function listActions(): Promise<ActionInfo[]> {
  const res = await fetch("/api/actions");
  if (!res.ok) throw new Error("讀不到功能清單");
  return res.json();
}

/**
 * 在頁面一打開就呼叫一個功能，回傳狀態可直接給 <StateView>：
 *   const signups = useAct("listSignups");
 *   <StateView state={signups.state} error={signups.error}>…signups.data…</StateView>
 * 資料改了之後呼叫 signups.reload()。
 */
export function useAct<N extends ActionName>(name: N, ...[input]: InputArg<N>) {
  const key = JSON.stringify(input ?? {});
  const [result, setResult] = useState<{ state: "loading" | "normal" | "empty" | "error"; data?: ActionOutput<N>; error?: string }>({ state: "loading" });
  const reload = useCallback(() => {
    setResult((r) => ({ ...r, state: r.data === undefined ? "loading" : r.state }));
    callAction(name, JSON.parse(key)).then(
      (data) => setResult({ state: Array.isArray(data) && data.length === 0 ? "empty" : "normal", data: data as ActionOutput<N> }),
      (e: Error) => setResult({ state: "error", error: e.message }),
    );
  }, [name, key]);
  useEffect(reload, [reload]);
  return { ...result, reload };
}

/** 工作台送出確認或留言（只在 npm run workbench 的頁面用）。 */
export async function sendDecision(target: string, type: "confirm" | "comment", text = ""): Promise<void> {
  const res = await fetch("/decide", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ target, type, text }) });
  if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "送出失敗");
}
