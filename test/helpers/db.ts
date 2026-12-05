import { DatabaseSync } from "node:sqlite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Ctx, Db, Stmt } from "../../src/kit.ts";

// 用 Node 內建的 SQLite 模擬 D1，套用同一批 migrations，測試不用連 Cloudflare。
export function testDb(): Db {
  const sqlite = new DatabaseSync(":memory:");
  const dir = join(import.meta.dirname, "..", "..", "migrations");
  for (const f of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    sqlite.exec(readFileSync(join(dir, f), "utf8"));
  }
  return {
    prepare(sql: string): Stmt {
      let args: unknown[] = [];
      const stmt: Stmt = {
        bind(...values) {
          args = values;
          return stmt;
        },
        async all<T>() {
          return { results: sqlite.prepare(sql).all(...(args as never[])) as T[] };
        },
        async first<T>() {
          return (sqlite.prepare(sql).get(...(args as never[])) as T) ?? null;
        },
        async run() {
          const r = sqlite.prepare(sql).run(...(args as never[]));
          return { meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
        },
      };
      return stmt;
    },
  };
}

// 同一個 db 要給一般人和管理者用時：const db = testDb(); testCtx({ db }); testCtx({ db, admin: true })
export function testCtx(opts: { now?: string; admin?: boolean; db?: Db } = {}): Ctx {
  const now = opts.now ?? "2026-01-01T09:00:00.000Z";
  return { db: opts.db ?? testDb(), now: () => new Date(now), isAdmin: opts.admin ?? false };
}
