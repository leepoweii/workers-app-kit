# 這個資料夾是一個 App

用 Cloudflare Workers 做的網頁 App。使用者通常不寫程式：他用講的，你來做，他負責看畫面、說要改哪裡。

## 做 App 的順序

流程：DDD（詞彙、資料、規則）→ BDD（情境）→ Mock（假畫面）→ TDD（先測試再功能）→ 證據。

1. **想法與模型**：先訪問使用者，寫成 `docs/idea.md` 和 `docs/model.json`，開工作台請他確認或留言 → skill `app-idea`、`workbench`
2. **假資料畫面**：做可以點的畫面給他看，他點頭才寫真的程式 → skill `mock-pages`
3. **做出來**：照情境一個一個做，先寫測試再寫功能；做完跑 `npm run evidence` 給他看證據頁 → skill `build-app`
4. **上線**：部署到他自己的 Cloudflare 帳號 → skill `deploy`
5. **接進 Claude**：設定 Google 登入，再把 `<網址>/mcp` 加成 Claude 的自訂 connector → skill `google-login`、`connect-claude`
6. **存檔**：每完成一步就用 git 存一次 → skill `save-progress`

使用者跳步驟（例如一開始就說「直接做」）也可以，但至少要有 `docs/model.json` 才寫功能。

## 專案規則（`npm run check` 會檢查）

- 功能一律用 `defineAction` 寫在 `src/actions/`，登記在 `src/actions/index.ts`。登記了，API、操作台（`/tools.html`）就自動有。
- 每個功能都有測試；`docs/model.json` 每個情境（`id: "S1"`）都有一個測試名稱用「S1 」開頭（從 `test/helpers/kit-test.ts` 匯入 `test`、`runAction`，證據頁才有功能呼叫紀錄）；每條規則至少指向一個情境；情境的 `actions` 必須是已登記的功能。
- `docs/decisions/` 是使用者在工作台留下的確認與留言，只追加，不改不刪不手寫。
- 資料庫只在功能裡讀寫。改資料表就新增下一號的 migration，不改舊的。
- 畫面呼叫功能只用 `public/kit.js` 的 `act()`；顏色、間距只用 `public/kit.css` 的變數。
- 登記好的功能同時是 API、操作台表單和 MCP 工具（`/mcp`），所以 `title` 寫短名稱（15 字內，Claude 的許可框會顯示），`description` 與欄位 `.describe()` 寫成 agent 看得懂的完整說明。
- 每個功能宣告 `who`：`"anyone"`（任何人）或 `"admin"`（要管理者密碼）。權限只靠這個欄位，功能裡不要自己判斷密碼，也不要改 `src/kit.ts` 加別種身分。
- 錯誤要讓使用者看得懂：在功能裡 `throw new ActionError("<使用者看得懂的原因>")`。

## 回報

- 說「做好了」之前，`npm run check` 要全過、`npm run evidence` 的 `ok` 為 true，並且實際打開畫面點過一次（`npm run dev` → http://localhost:8787）。
- 用使用者聽得懂的話講結果：他會在畫面上看到什麼、要怎麼試。不要只貼程式碼。
- 不要放真的個人資料（真名、電話、Email）當測試資料。

## 檔案在哪

| 位置 | 內容 |
|------|------|
| `docs/idea.md` | 這個 App 給誰用、每個角色要做什麼 |
| `docs/model.json` | 目標、詞彙、資料、規則、情境（唯一來源），格式在 `scripts/model.ts` |
| `docs/decisions/` | 使用者在工作台的確認與留言（只追加） |
| `evidence/latest/` | `npm run evidence` 產生的證據頁（不進 git） |
| `src/actions/` | 功能，一個檔案一個功能 |
| `src/kit.ts` | defineAction、runAction（一般不用改） |
| `migrations/` | 資料表 |
| `public/` | 畫面；`public/mock/` 是假資料畫面 |
| `test/` | 測試；`test/helpers/db.ts` 用本機 SQLite 模擬資料庫 |
| `scripts/gate.ts` | 守門規則 |
| `scripts/workbench.ts`、`scripts/evidence.ts` | 工作台（`npm run workbench`）、證據頁（`npm run evidence`） |
