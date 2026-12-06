# workers-app-kit

用講的做出自己的網頁 App，部署到你自己的 Cloudflare 帳號（免費方案就夠）。

給 Claude Code（或其他會讀 `AGENTS.md` 的 coding agent）用的 App 範本：你說想做什麼，agent 先訪問你、做假資料畫面給你看，你點頭之後再做成真的，最後上線拿到手機能開的網址。

## 準備

- [Node.js](https://nodejs.org) 24 LTS 以上
- [Git](https://git-scm.com/downloads)
- [Cloudflare](https://dash.cloudflare.com/sign-up) 帳號（免費）
- Claude 桌面版（Code 分頁）或 Claude Code
- 選用：[GitHub](https://github.com) 帳號＋[GitHub CLI](https://cli.github.com)，要把程式碼存到雲端時用

## 開始

```bash
git clone https://github.com/leepoweii/workers-app-kit.git my-app
cd my-app
npm install
npm run dev
```

打開 http://localhost:8787 看到「正常運作中」就成功了。

接著用 Claude 打開 `my-app` 資料夾，跟它說：

> 我想做一個 ○○ App

它會照這個順序帶你做：

| 步驟 | 你會做的事 | skill |
|------|-----------|-------|
| 1. 想法與模型 | 回答幾個問題，在工作台對它整理的詞彙、資料、規則、情境按「確認」或「留言」 | `app-idea`、`workbench` |
| 2. 假資料畫面 | 點點看，說哪裡要改 | `mock-pages` |
| 3. 做出來 | 等它做完，看證據頁每個情境有沒有通過，再照情境點一遍 | `build-app` |
| 4. 上線 | 登入 Cloudflare，拿到網址 | `deploy` |
| 每一步 | 存檔，想要的話放上 GitHub | `save-progress` |

## 這個範本怎麼保持品質

agent 自由發揮寫程式時品質不穩，照固定格式「登記」時就穩。所以：

- **功能一律登記**：每個功能用 `defineAction` 宣告輸入格式（[Zod](https://zod.dev)）、誰能用（`who`）和要做的事，權限由 kit 統一檢查，登記之後 API 和操作台（`/tools.html`）自動有。
- **模型先行**：`docs/model.json` 是唯一來源（詞彙、資料、規則、情境）。每個情境都要有測試、每條規則都要有情境驗證、情境用到的功能都要登記。
- **畫面也用登記的元件**：畫面用 React 組合 `web/src/ui` 登記的 [Astryx](https://github.com/meta/astryx) 元件（neutral 主題），不手刻按鈕、表格、顏色；呼叫功能只走型別化的 `act()`。
- **看得到證據**：`npm run evidence` 產生證據頁，每個情境的前提、動作、結果、通過與否，以及測試實際呼叫了哪些功能。
- **規則寫成檢查**：`npm run check` 會擋沒登記的功能、沒測試的情境、沒情境驗證的規則、被改動的決定紀錄、跳號的 migration，以及畫面直接用原生元素或 Astryx、自己寫 fetch、寫死的顏色、沒標示的假資料頁。錯誤訊息直接寫怎麼修。

## 指令

| 指令 | 做什麼 |
|------|-------|
| `npm run dev` | 本機開起來（http://localhost:8787），改了 `web/src` 會自動重新打包 |
| `npm run build` | 把 `web/src` 的畫面打包到 `public/`（dev、deploy 會自動先跑） |
| `npm test` | 跑測試（用 Node 內建 SQLite，不用連 Cloudflare） |
| `npm run check` | 型別＋守門（功能、模型、畫面）＋測試，全過才算完成 |
| `npm run workbench` | 開工作台（只綁本機），讀模型、確認、留言 |
| `npm run evidence` | 跑全部測試，產生證據頁到 `evidence/latest/` |
| `npm run deploy` | 部署到 Cloudflare 並套用資料表 |

## 注意

- 身分只有兩種：任何人（`who: "anyone"`）和管理者（`who: "admin"`，共用一組 `ADMIN_PASSWORD`）。沒有個人帳號，不要放真的個人資料。
- 還沒有：個人帳號登入、App 內建 AI 助理、MCP。

## 授權

MIT。畫面元件用 [Astryx](https://github.com/meta/astryx)（MIT）與 React（MIT），neutral 主題的 Figtree 字型為 SIL OFL 1.1；`npm run build` 會依實際打包的套件產生授權彙整 `public/assets/THIRD_PARTY_LICENSES.txt`（工作台與證據頁內嵌同一份）；Astryx、StyleX 的 npm 套件沒附授權檔，全文放在 `web/licenses/`。
