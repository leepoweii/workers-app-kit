---
name: deploy
description: 把 App 部署到使用者自己的 Cloudflare 帳號，拿到手機也能開的網址。觸發：「上線」「部署」「deploy」「給別人用」「手機開」。
---

# 部署到 Cloudflare

## 步驟

1. `npm run check` 全過才部署。
2. **確認登入**：`npx wrangler whoami`。沒登入就跑 `npx wrangler login`，告訴使用者：「瀏覽器會打開 Cloudflare，請登入並按 Allow，回來跟我說好了」。
3. **取名字**：`wrangler.jsonc` 的 `name` 會變成網址 `https://<name>.<帳號>.workers.dev`。第一次部署前跟使用者確認名稱（英文小寫和 `-`，例：`club-signup`），`d1_databases` 的 `database_name` 改成一樣的名字。
4. **管理者密碼**：有任何 `who: "admin"` 的功能，就要設 `ADMIN_PASSWORD`，沒設的話沒有人能用管理者功能。請使用者想一組密碼，跑 `npx wrangler secret put ADMIN_PASSWORD` 讓他自己輸入（第一次部署前跑會先建立 Worker）。提醒他：`who: "anyone"` 的功能，拿到網址的人都能用，不要放真的個人資料。
5. **部署**：`npm run deploy`。第一次會自動建立資料庫（D1）和登入用的儲存空間（KV），然後套用資料表。
6. **驗證**：用 `curl` 打 `https://<網址>/api/actions/hello`（POST）確認回 `"ok":true`；再打一個 `who: "admin"` 的功能、不帶密碼，確認回 401。
7. 給使用者網址，請他用手機開，照一個情境走一次。
   要讓 Claude 連進來用（`/mcp`），接著做 `google-login`，再做 `connect-claude`。
8. `save-progress` 存檔，訊息寫「部署到 <網址>」。

## 常見問題

- `workers.dev` 子網域還沒設定：第一次部署 wrangler 會問，照提示選一個帳號子網域名稱。
- 部署後畫面正常但功能錯誤「no such table」：資料表沒套用，再跑 `npx wrangler d1 migrations apply DB --remote`。
- 改了程式要更新：再跑一次 `npm run deploy`。
- 要下架：`npx wrangler delete`（會先問；資料庫要另外刪 `npx wrangler d1 delete <名稱>`）。刪除前一定先問使用者。
