---
name: google-login
description: 幫使用者在 Google Cloud 申請一組「網頁應用程式」OAuth 憑證，設定成 App 的 Google 登入，讓 Claude 等 AI 透過 /mcp 安全地連進 App。觸發：「設定 Google 登入」「要接 Claude connector」「/mcp 顯示還沒設定 Google 登入」「GOOGLE_CLIENT_ID」。
---

# 設定 Google 登入（給 /mcp 用）

App 的 `/mcp` 讓 Claude 直接用 App 的功能。為了不讓陌生人也能用，連進來要先用 Google 登入，而且 Email 要在 `ADMIN_EMAILS` 名單裡。

需要三個值：`GOOGLE_CLIENT_ID`、`GOOGLE_CLIENT_SECRET`、`ADMIN_EMAILS`。前兩個在 Google Cloud 網頁上建（沒有指令可以建），下載成一個 JSON 檔；第三個是可以連進來的 Email。

## 誰做什麼

- **你（agent）**：有 computer use 或 Claude in Chrome 可以用時，Google Cloud 的頁面由你操作：開頁面、填欄位、按「建立」。沒有的話，每一步說清楚要點哪裡、填什麼，讓使用者自己點。
- **使用者**：登入 Google、通過身分驗證（密碼、手機、指紋）。這些畫面出現時停下來請他做，不要替他按。
- **密鑰不經過對話**：建好憑證後的對話框會顯示用戶端密鑰。不要截圖、不要讀那個對話框的文字，只按「下載 JSON」，再用下面的腳本讀檔設定。

## 開始前

1. App 要先部署過（`deploy`），才知道網址。記下網址，例：`https://club-signup.abc.workers.dev`。
2. 問他：要用哪個 Google 帳號登入 Cloud Console；哪些 Email 可以連進來（至少他自己）。

## 步驟

1. **選專案**：打開 https://console.cloud.google.com/projectcreate 建一個專案，名稱填 App 名稱，等右上角通知說建好了再下一步。
   - 出現「已達專案數量上限」：不用建新的，挑一個他現有的專案用就好（一個專案可以放很多組憑證）。上方的專案選單切到那個專案。
2. **同意畫面**：打開 https://console.cloud.google.com/auth/overview 。
   - 顯示「OAuth 總覽」：這個專案已經設定過，跳到第 3 步。
   - 還沒設定：按「開始」。應用程式名稱填 App 名稱；支援與聯絡電子郵件填他自己；目標對象選「外部」（公司 Google Workspace 帳號可以選「內部」，就不用第 3 步）；勾同意，按「建立」。
3. **加測試使用者（外部一定要做）**：打開 https://console.cloud.google.com/auth/audience 。
   - 確認使用者類型是「外部」、發布狀態是「測試」：

     ![目標對象：外部、測試](images/1-audience.png)
   - 往下捲到「測試使用者」，按「Add users」，把**每一個**要連進來的 Email 加進去，按「儲存」。名單上沒有的人，登入時會看到「存取遭封鎖」。

     ![測試使用者名單](images/2-test-users.png)
     ![新增測試使用者](images/3-add-test-user.png)
   - 測試中最多 100 人；只用 email、openid 這兩個基本範圍，不需要送 Google 審核。
4. **建憑證**：打開 https://console.cloud.google.com/auth/clients/create 。
   - 應用程式類型：**網頁應用程式**（不是電腦版）。

     ![選網頁應用程式](images/4-client-type.png)
   - 名稱：App 名稱。
   - 已授權的重新導向 URI：按「新增 URI」，填 `<App 網址>/callback`。要一字不差，不能有多的斜線。

     ![填重新導向 URI](images/5-redirect-uri.png)
   - 按「建立」。
5. **下載 JSON 放桌面**：跳出「已建立 OAuth 用戶端」對話框時，按「下載 JSON」，再按「確定」。關掉之後就不能再下載密鑰，沒下載到只能再建一組。
   - 檔案會在「下載」資料夾，名字像 `client_secret_xxxx.apps.googleusercontent.com.json`。搬到桌面，改名成 `<App 名稱>-google-oauth.json`，比較好找。
   - 這個檔案就是密碼，不要寄給別人、不要放進 git、不要上傳。
6. **存進 App**（在專案資料夾跑，Email 換成第 3 步加的那些，用逗號分開）：
   ```
   npm run secrets:google -- ~/Desktop/<App 名稱>-google-oauth.json me@gmail.com,partner@gmail.com
   ```
   Windows PowerShell 的路徑寫成 `$HOME\Desktop\<App 名稱>-google-oauth.json`。腳本會印出憑證裡的重新導向 URI，對一下是不是 `<App 網址>/callback`；值本身不會印出來。
7. **驗證**：瀏覽器打開 `<App 網址>/authorize`，不再顯示「還沒設定 Google 登入」就對了（會顯示錯誤或錯誤碼 1101，正常，因為不是從 Claude 來的）。接著用 `connect-claude` 把 App 加進 Claude。

## 之後要加人

兩個地方都要加，少一個就連不進來：

1. Google Cloud 的測試使用者（第 3 步）。
2. `ADMIN_EMAILS`：重跑第 6 步，Email 列完整名單（會整個蓋掉舊的）。

## 常見問題

- Google 顯示「redirect_uri_mismatch」：第 4 步的重新導向 URI 跟 App 網址不一致（常見：http／https、少了 /callback、網址改過名）。回憑證頁修正後等幾分鐘再試。
- 顯示「存取遭封鎖：這個應用程式尚未完成 Google 驗證程序」：這個 Email 不在測試使用者名單，回第 3 步加進去。
- 顯示「這個帳號沒有權限」：Google 登入成功了，但 Email 不在 `ADMIN_EMAILS`，重跑第 6 步。
- 腳本說「這不是網頁應用程式的憑證」：第 4 步選成電腦版了，重建一組網頁應用程式。
- 本機測試整個流程（不用真的 Google）：`npm run test:mcp`。
