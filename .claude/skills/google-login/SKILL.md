---
name: google-login
description: 幫使用者在 Google Cloud 申請一組「網頁應用程式」OAuth 憑證，設定成 App 的 Google 登入，讓 Claude 等 AI 透過 /mcp 安全地連進 App。觸發：「設定 Google 登入」「要接 Claude connector」「/mcp 顯示還沒設定 Google 登入」「GOOGLE_CLIENT_ID」。
---

# 設定 Google 登入（給 /mcp 用）

App 的 `/mcp` 讓 Claude 直接用 App 的功能。為了不讓陌生人也能用，連進來要先用 Google 登入，而且 Email 要在 `ADMIN_EMAILS` 名單裡。

需要三個值：`GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`、`ADMIN_EMAILS`。Google Cloud 沒有指令可以建這種憑證，只能在網頁上點，所以這個 skill 是**帶使用者自己點**：每一步說清楚要點哪裡、填什麼；有 Claude in Chrome 可以用時，可以幫他打開頁面、指出欄位，但「建立」「儲存」這類按鈕讓他自己按。

## 開始前

1. App 要先部署過（`deploy`），才知道網址。記下網址，例：`https://club-signup.abc.workers.dev`。
2. 問他要用哪個 Google 帳號登入 Cloud Console，以及哪些 Email 可以連進來（至少他自己）。
3. 問他的帳號是不是公司 Google Workspace 管理的（決定後面選「內部」或「外部」；不確定就到那一步看畫面）。

## 步驟

1. **建專案**：打開 https://console.cloud.google.com/projectcreate ，專案名稱填 App 名稱（例：club-signup），按「建立」。等右上角通知說建好了再下一步（太早會找不到專案）。
2. **同意畫面**：打開 https://console.cloud.google.com/auth/overview/create （上方確認選的是剛剛的專案）。
   - 應用程式名稱：App 名稱；支援電子郵件：他自己。
   - 目標對象：有「內部」就選內部（只有公司帳號能登入，不用審核）；只有「外部」就選外部。
   - 聯絡電子郵件：他自己。勾同意，按「建立」。
3. **外部才需要：加測試使用者**：打開 https://console.cloud.google.com/auth/audience ，「測試使用者」按「Add users」，把要連進來的 Email 都加進去，儲存。（測試中最多 100 人；只用 email、openid 這兩個基本範圍，不需要送審。）
4. **建憑證**：打開 https://console.cloud.google.com/auth/clients/create
   - 應用程式類型：**網頁應用程式**（不是電腦版）。
   - 名稱：App 名稱。
   - 已授權的重新導向 URI：按「新增 URI」，填 `<App 網址>/callback`，例：`https://club-signup.abc.workers.dev/callback`。要一字不差，不能有多的斜線。
   - 按「建立」。畫面會顯示用戶端 ID 和用戶端密鑰，**不要貼進對話**，下一步直接輸入到終端機。
5. **存進 App**（在專案資料夾跑，每個指令會請他貼上對應的值）：
   ```
   npx wrangler secret put GOOGLE_CLIENT_ID
   npx wrangler secret put GOOGLE_CLIENT_SECRET
   npx wrangler secret put ADMIN_EMAILS
   ```
   `ADMIN_EMAILS` 多個 Email 用逗號分開，例：`me@gmail.com,partner@gmail.com`。
6. **驗證**：瀏覽器打開 `<App 網址>/authorize`，不再顯示「還沒設定 Google 登入」就對了（會顯示請求不完整之類的錯誤，正常，因為不是從 Claude 來的）。接著用 `connect-claude` 把 App 加進 Claude。

## 常見問題

- Google 顯示「redirect_uri_mismatch」：步驟 4 的重新導向 URI 跟 App 網址不一致（常見：http／https、少了 /callback、網址改過名）。回憑證頁修正後等一兩分鐘再試。
- 顯示「存取遭封鎖：這個應用程式尚未完成 Google 驗證程序」：外部模式但這個 Email 不在測試使用者名單，回步驟 3 加進去。
- 顯示「這個帳號沒有權限」：Google 登入成功了，但 Email 不在 `ADMIN_EMAILS`。重新 `npx wrangler secret put ADMIN_EMAILS`。
- 本機測試整個流程（不用真的 Google）：`npm run test:mcp`。
