---
name: connect-claude
description: 把部署好的 App 加進 Claude 當自訂 connector（經 /mcp），之後在 Claude 對話裡就能直接查詢、新增 App 的資料。觸發：「接上 Claude」「加 connector」「讓 Claude 用我的 App」「MCP」「/mcp」。
---

# 把 App 接進 Claude

App 每個登記好的功能（`defineAction`）自動變成 MCP 工具，網址是 `<App 網址>/mcp`。人用畫面、Claude 用工具，背後是同一份功能，權限也一樣由 kit 檢查。

## 前提

1. App 已部署（`deploy`）。
2. Google 登入已設定（`google-login`）：打開 `<App 網址>/authorize` 不再顯示「還沒設定 Google 登入」。
3. 每個功能寫兩種說明：
   - `title`：短名稱（15 字內，例「加班時數排行」）。Claude 問「要不要用這個工具」時顯示它，太長會整串塞進許可框。
   - `description`：給 AI 看的完整說明，寫什麼時候該用、會回什麼。欄位用 `.describe()` 說明。名稱含糊（「處理」「資料」）Claude 就不知道該用哪個。

## 步驟（請使用者自己操作 Claude，你在旁邊說明）

截圖在 `images/`，可以直接給使用者看。

1. Claude（桌面版或網頁版）→ **設定**（⌘,）→ **Plugins** → 右上角 **Add** → **Add custom connector**（`images/c1-add-menu.png`）。
   - 個人帳號直接跳出對話框。
   - 團隊帳號（Team、Enterprise）會打開組織管理頁，只有管理者（Owner、Admin）能加；加了之後整個組織都看得到，示範完可以在同一頁移除。
2. **Server URL** 填 `<App 網址>/mcp`（要有 `/mcp`），按 **Continue**（`c2-server-url.png`）。
3. 名稱填 App 名稱。Sign-in method 會自動偵測成 **OAuth**，OAuth client 照預設（Claude's OAuth client (CIMD)），按 **Add**（`c3-name-oauth.png`）。
4. 回 Plugins 搜尋 App 名稱，打開它，按 **Connect**（`c4-connect.png`）。
5. 瀏覽器打開 App 的同意頁，看清楚寫的是 Claude，按「用 Google 登入並允許」，選管理者名單裡的 Google 帳號（`c5-app-consent.png`）。
6. 瀏覽器登入的 Claude 帳號跟桌面版不同時，會多一頁「One last check」，按 **Connect and open desktop app**，再讓瀏覽器開啟 Claude（`c6-last-check.png`）。Plugins 頁顯示 **Connected** 就好了。
7. 開新對話，問一句會用到 App 的話，例：「查一下我的客戶裡上個月沒聯絡的有誰」。Claude 會問能不能用工具，按 **Allow once** 或 **Always allow**（`c7-allow-tool.png`、`c8-answer.png`）。

## 驗收

- Claude 回答的內容和 App 畫面上的資料一致。
- 請 Claude 新增一筆（若有寫入功能），回 App 畫面重新整理看得到。
- 管理者功能只有名單裡的帳號能用：換一個不在 `ADMIN_EMAILS` 的 Google 帳號連接，會看到「這個帳號沒有權限」。

## 常見問題

- 連接後 Claude 看不到工具：確認網址結尾是 `/mcp`；App 改過功能要重新部署，Claude 那邊斷開再連（Plugins → 這個 connector → Disconnect → Connect）。
- 想撤銷 Claude 的權限：Claude 設定裡斷開 connector；或把 Email 從 `ADMIN_EMAILS` 拿掉（立即生效）。
