---
name: mock-pages
description: 寫好 docs/model.json 之後、寫真的功能之前，做可以點的假資料畫面（web/src/mock/）給使用者看，他點頭再做。觸發：「先做畫面給我看」「做 mock」「畫面長怎樣」，或 app-idea 完成後。
---

# 假資料畫面

使用者看文字很難想像 App，看畫面馬上知道哪裡不對。先做假的畫面，改畫面比改程式便宜。

## 步驟

1. 讀 `docs/idea.md`、`docs/model.json`（情境看 `scenarios`，欄位與狀態看 `entities`，用詞照 `glossary`）。每個角色做一頁，放 `web/src/mock/<角色>.tsx`；再做 `web/src/mock/index.tsx` 列出所有頁（用 `<Link href="/mock/<角色>">`）。`npm run build` 會把每個檔案變成網址 `/mock/<角色>`。
2. 畫面只用 `web/src/ui/index.ts` 匯出的元件（`Page`、`PageSection`、`Card`、`Stack`、`Table`、`Badge`、`Button`、`TextInput`…）。不要寫原生 `<button>`、`<input>`、`<table>`，不要寫 `style`、色碼；顏色用元件的 `variant`／`status` 屬性。查元件屬性：`npx astryx component Table --zh`。
3. 每頁用 `<Page banner={<MockBanner />}>`，右上角放 `<StateSwitch>`，內容包在 `<StateView>` 裡，讓他看到正常／載入中／空的／出錯四種樣子。
4. 假資料直接寫在頁面裡，用虛構的名字（王小明、陳美玲），5～10 筆，看起來像真的。假資料頁不呼叫功能（不匯入 `kit.ts`）。
5. 按鈕要能點：用 `useState` 改畫面上的假資料（例：按「報名」→ 名單多一筆、顯示「報名成功」）。
6. 每個區塊用 `PageSection` 的 `description` 標它對應哪個情境（`S1 …`）。情境裡沒有、你自己加的東西，標「新增」讓他決定要不要。
7. `npm run check` 全過（畫面守門會擋沒用元件、沒標假資料的頁面）。用 `npm run dev` 開起來，自己用瀏覽器點過一遍（改 `web/src` 會自動重新打包，重新整理就看得到）。給使用者網址：`http://localhost:8787/mock/`，請他用手機寬度也看看。
8. 他說要改的地方：改畫面，**也要回頭改 `docs/model.json`**，兩份要一致，並請他在工作台（`npm run workbench`）重新確認改過的項目。
9. 他說「可以」之後，`save-progress` 存檔，下一步 `build-app`。

## 範例：`web/src/mock/signup.tsx`

```tsx
import { useState } from "react";
import { Badge, Button, Card, MockBanner, Page, PageSection, Stack, StateSwitch, StateView, Table, Text, TextInput, type ViewState } from "../ui/index.ts";

export const title = "報名（假資料）";

const fake = [
  { id: "1", name: "王小明", status: "正取" },
  { id: "2", name: "陳美玲", status: "正取" },
  { id: "3", name: "林志豪", status: "候補" },
];

export default function SignupMock() {
  const [state, setState] = useState<ViewState>("normal");
  const [rows, setRows] = useState(fake);
  const [name, setName] = useState("");
  const [done, setDone] = useState("");
  return (
    <Page title="活動報名" banner={<MockBanner />} actions={<StateSwitch value={state} onChange={setState} />}>
      <PageSection title="填寫報名" description="S1 報名者填表報名">
        <Card>
          <Stack gap={3}>
            <TextInput label="姓名" value={name} onChange={setName} />
            <Stack direction="horizontal" gap={2}>
              <Button label="報名" variant="primary" isDisabled={!name}
                onClick={() => (setRows([...rows, { id: String(rows.length + 1), name, status: "正取" }]), setDone(`${name} 報名成功`), setName(""))} />
            </Stack>
            {done && <Text color="secondary">{done}</Text>}
          </Stack>
        </Card>
      </PageSection>
      <PageSection title="報名名單" description="S2 主辦人看名單">
        <StateView state={state} empty={{ title: "還沒有人報名", description: "分享報名連結給社員吧" }} error="名單讀不到，請重新整理；一直不行就跟幹部說。">
          <Table idKey="id" data={rows} columns={[
            { key: "name", header: "姓名" },
            { key: "status", header: "狀態", renderCell: (r) => <Badge variant={r.status === "候補" ? "warning" : "success"} label={r.status} /> },
          ]} />
        </StateView>
      </PageSection>
    </Page>
  );
}
```

## 好畫面的標準

- 一打開就看得到這個角色最常做的那件事，不用捲、不用找。
- 手機寬度（390px）不會左右捲動。
- 按鈕上寫動作（「報名」「確認收款」），不要寫「送出」「確定」。
- 錯誤訊息講人話，並告訴他怎麼辦。
- 清單外的 Astryx 元件要用：先在 `web/src/ui/index.ts` 加一行匯出，不要在頁面直接匯入。
