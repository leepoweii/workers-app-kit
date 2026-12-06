---
name: connect-claude
description: 把部署好的 App 加進 Claude 當自訂 connector（經 /mcp），之後在 Claude 對話裡就能直接查詢、新增 App 的資料。觸發：「接上 Claude」「加 connector」「讓 Claude 用我的 App」「MCP」「/mcp」。
---

# 把 App 接進 Claude

App 每個登記好的功能（`defineAction`）自動變成 MCP 工具，網址是 `<App 網址>/mcp`。人用畫面、Claude 用工具，背後是同一份功能，權限也一樣由 kit 檢查。

## 前提

1. App 已部署（`deploy`）。
2. Google 登入已設定（`google-login`）：打開 `<App 網址>/authorize` 不再顯示「還沒設定 Google 登入」。
3. 功能的 `title` 和欄位的 `.describe()` 寫清楚：Claude 是讀這些來決定什麼時候用哪個工具。名稱含糊（「處理」「資料」）它就不知道該用哪個。

## 步驟（請使用者自己操作 Claude，你在旁邊說明）

1. Claude（網頁版或桌面版）→ 左下角名字 → **設定** → **Connectors（連接器）** → **新增自訂連接器**。
2. 名稱填 App 名稱；網址填 `<App 網址>/mcp`（要有 `/mcp`）。按新增。
3. 在清單上按 **連接**：會跳到 App 的同意頁，看清楚寫的是 Claude，按「用 Google 登入並允許」，選管理者名單裡的 Google 帳號。
4. 回到 Claude 顯示已連接。開新對話，在輸入框下方的工具選單確認這個 connector 有打開。
5. 試一句會用到 App 的話，例：「查一下我的客戶裡上個月沒聯絡的有誰」。Claude 會問能不能用工具，按允許。

## 驗收

- Claude 回答的內容和 App 畫面上的資料一致。
- 請 Claude 新增一筆（若有寫入功能），回 App 畫面重新整理看得到。
- 管理者功能只有名單裡的帳號能用：換一個不在 `ADMIN_EMAILS` 的 Google 帳號連接，會看到「這個帳號沒有權限」。

## 常見問題

- 連接後 Claude 看不到工具：確認網址結尾是 `/mcp`；App 改過功能要重新部署，Claude 那邊按 connector 的「重新整理」或斷開再連。
- 想撤銷 Claude 的權限：Claude 設定裡斷開 connector；或把 Email 從 `ADMIN_EMAILS` 拿掉（立即生效）。
