---
name: mock-pages
description: 寫好 docs/model.json 之後、寫真的功能之前，做可以點的假資料畫面（public/mock/）給使用者看，他點頭再做。觸發：「先做畫面給我看」「做 mock」「畫面長怎樣」，或 app-idea 完成後。
---

# 假資料畫面

使用者看文字很難想像 App，看畫面馬上知道哪裡不對。先做假的畫面，改畫面比改程式便宜。

## 步驟

1. 讀 `docs/idea.md`、`docs/model.json`（情境看 `scenarios`，欄位與狀態看 `entities`，用詞照 `glossary`）。每個角色做一頁，放 `public/mock/<角色>.html`；再做 `public/mock/index.html` 列出所有頁。
2. 每頁開頭都放 `<div class="mock-banner">假資料畫面：按鈕可以點，但資料不會存</div>`。
3. 樣式只用 `/kit.css` 的 class 和變數（`card`、`grid`、`row`、`badge`、`notice`、`button.secondary`、`table-wrap`）。不要寫死顏色。
4. 假資料直接寫在頁面的 `<script type="module">` 裡，用虛構的名字（王小明、陳美玲），5～10 筆，看起來像真的。
5. 按鈕要能點：用 JavaScript 改畫面上的假資料（例：按「報名」→ 名單多一筆、顯示「報名成功」）。
6. 每頁右上角放切換：正常／空的／出錯，讓他看到「還沒有資料」和「出錯時」的樣子。
7. 每個區塊用小字標它對應哪個情境（`S1`）。情境裡沒有、你自己加的東西，標「新增」讓他決定要不要。
8. 用 `npm run dev` 開起來，自己用瀏覽器點過一遍。給使用者網址：`http://localhost:8787/mock/`，請他用手機寬度也看看。
9. 他說要改的地方：改畫面，**也要回頭改 `docs/model.json`**，兩份要一致，並請他在工作台（`npm run workbench`）重新確認改過的項目。
10. 他說「可以」之後，`save-progress` 存檔，下一步 `build-app`。

## 好畫面的標準

- 一打開就看得到這個角色最常做的那件事，不用捲、不用找。
- 手機寬度（390px）不會左右捲動。
- 按鈕上寫動作（「報名」「確認收款」），不要寫「送出」「確定」。
- 錯誤訊息講人話，並告訴他怎麼辦。
