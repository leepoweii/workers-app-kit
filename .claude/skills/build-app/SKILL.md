---
name: build-app
description: 假資料畫面確認後，把 App 做成真的：照 docs/model.json 一個情境一個情境做，先寫測試、再寫功能（defineAction）、再接畫面，npm run check 全過才算完成。觸發：「開始做」「做成真的」「接上資料庫」「加一個功能」。
---

# 照情境把 App 做出來

這個專案把「寫程式」變成「登記功能」：每個功能用 `defineAction` 宣告輸入格式和要做的事，登記之後 API、操作台、檢查都自動接上。照這個方式做，品質才穩。

## 每個情境走一輪

1. **資料表**：需要新資料表或欄位，就新增 `migrations/000N_說明.sql`（接續編號，不改舊檔）。
2. **先寫測試**（`test/<功能>.test.ts`），測試名稱用情境編號開頭。`test` 和 `runAction` 從 `./helpers/kit-test.ts` 匯入，證據頁才看得到這個測試打了哪些功能。做完功能後，把功能名稱補進該情境的 `actions`（`docs/model.json`）：

   ```ts
   import assert from "node:assert/strict";
   import { actions } from "../src/actions/index.ts";
   import { testCtx } from "./helpers/db.ts";
   import { test, runAction } from "./helpers/kit-test.ts";

   test("S1 報名者填表報名", async () => {
     const ctx = testCtx();
     const r = await runAction(actions, "addSignup", { name: "王小明", phone: "0912345678" }, ctx);
     assert.equal(r.status, 200);
     const list = await runAction(actions, "listSignups", {}, ctx);
     assert.equal((list.body as any).data.length, 1);
   });
   ```

   跑 `npm test`，確認它**先失敗**（功能還不存在）。
3. **寫功能** `src/actions/addSignup.ts`：

   ```ts
   import { z } from "zod";
   import { defineAction, ActionError } from "../kit.ts";

   export const addSignup = defineAction({
     name: "addSignup",
     title: "報名",
     kind: "write",
     who: "anyone",
     input: z.object({
       name: z.string().min(1).describe("姓名"),
       phone: z.string().regex(/^09\d{8}$/, "手機號碼要是 09 開頭的 10 碼").describe("手機"),
     }),
     async run({ name, phone }, { db, now }) {
       const full = await db.prepare("SELECT COUNT(*) AS n FROM signups").first<{ n: number }>();
       if ((full?.n ?? 0) >= 30) throw new ActionError("名額已滿，下次請早");
       await db.prepare("INSERT INTO signups (name, phone, created_at) VALUES (?, ?, ?)")
         .bind(name, phone, now().toISOString()).run();
       return { ok: true };
     },
   });
   ```

   - `who`：任何人都能用寫 `"anyone"`；只有管理者（主辦、幹部、店長）能用寫 `"admin"`。kit 會統一擋，功能裡不用檢查密碼。測試管理者功能用 `testCtx({ admin: true })`；同一份資料要兩種身分時先 `const db = testDb()` 再 `testCtx({ db })`、`testCtx({ db, admin: true })`，也要測一次沒帶密碼會被擋（status 401）。
   - `.describe("姓名")` 會變成操作台表單的欄位名稱，用中文。
   - 使用者會看到的錯誤用 `ActionError`，訊息講人話。
   - 時間用 `ctx.now()`，測試才能固定時間。
4. **登記**：加進 `src/actions/index.ts` 的 `actions` 陣列。
5. `npm test` 轉綠。
6. **接畫面**：把 `public/mock/` 的畫面搬成正式頁（`public/<頁>.html`），拿掉 mock-banner，假資料換成 `act()`：

   ```html
   <script type="module">
   import { act, esc } from "/kit.js";
   const rows = await act("listSignups");
   list.innerHTML = rows.map((r) => `<tr><td>${esc(r.name)}</td></tr>`).join("");
   </script>
   ```

   使用者輸入的文字放進 HTML 一定要用 `esc()`。管理者頁呼叫 `who: "admin"` 的功能時，`act()` 會自己跳出輸入密碼；登出用 `adminLogout()`。
   本機要測管理者功能：建 `.dev.vars`，寫一行 `ADMIN_PASSWORD=<密碼>`（不會進 git），重開 `npm run dev`。
7. `npm run check`，全過才往下一個情境。
8. 每做完一兩個情境，用 `save-progress` 存檔。

## 全部做完

1. `npm run dev`，打開 http://localhost:8787 ，自己照每個情境點一遍（包含出錯情境）。
2. `npm run evidence`，打開 `evidence/latest/index.html`（或 `npm run workbench` 看每個情境的通過狀態）給使用者看：每個情境的前提、動作、結果、通過與否，以及測試實際呼叫了哪些功能。`summary.json` 的 `ok` 不是 true 就不能說做完。
3. 跟使用者說：哪些情境做好了、怎麼試、還沒做的有哪些。
4. 首頁 `public/index.html` 改成 App 真正的入口；`hello` 功能可以保留當健康檢查。

## 卡住時

- `npm run check` 的錯誤訊息會寫怎麼修，照著修。不要為了過檢查去改 `scripts/gate.ts`。
- 本機資料庫亂掉：刪掉 `.wrangler/state` 再 `npm run dev`（會重建，資料清空）。
