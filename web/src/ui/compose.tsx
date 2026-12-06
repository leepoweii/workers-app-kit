// 少量組合元件：頁面常用的排法先組好，頁面只要填內容，不用自己排版。
import type { ReactNode } from "react";
import { Layout } from "@astryxdesign/core/Layout";
import { Stack } from "@astryxdesign/core/Stack";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Banner } from "@astryxdesign/core/Banner";
import { Spinner } from "@astryxdesign/core/Spinner";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { CodeBlock } from "@astryxdesign/core/CodeBlock";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";

/** 一頁的外框：置中、限制行寬、標題、說明。actions 放標題右邊（手機會換行）。 */
export function Page({ title, description, actions, banner, children }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; banner?: ReactNode; children?: ReactNode }) {
  return (
    <Layout height="auto" contentWidth={880}>
      <Stack as="main" gap={6} paddingBlock={6} paddingInline={4}>
        {banner}
        <Stack gap={2}>
          <Stack direction="horizontal" gap={3} wrap="wrap" align="center" justify="between">
            <Heading level={1}>{title}</Heading>
            {actions}
          </Stack>
          {description && (
            <Text as="p" color="secondary">
              {description}
            </Text>
          )}
        </Stack>
        {children}
      </Stack>
    </Layout>
  );
}

/** 頁面裡的一個段落：小標題＋內容。 */
export function PageSection({ title, description, actions, children }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; children?: ReactNode }) {
  return (
    <Stack as="section" gap={3}>
      <Stack direction="horizontal" gap={3} wrap="wrap" align="center" justify="between">
        <Heading level={2}>{title}</Heading>
        {actions}
      </Stack>
      {description && <Text color="secondary">{description}</Text>}
      {children}
    </Stack>
  );
}

/** 假資料畫面的標示，放在 Page 的 banner。正式頁面不要用（npm run check 會擋）。 */
export function MockBanner({ text = "假資料畫面：按鈕可以點，但資料不會存" }: { text?: string }) {
  return <Banner status="warning" title={text} />;
}

export type ViewState = "normal" | "loading" | "empty" | "error";
const STATE_LABEL: Record<ViewState, string> = { normal: "正常", loading: "載入中", empty: "空的", error: "出錯" };

/** 假資料畫面右上角的切換：正常／載入中／空的／出錯。 */
export function StateSwitch({ value, onChange }: { value: ViewState; onChange: (v: ViewState) => void }) {
  return (
    <SegmentedControl label="畫面狀態" size="sm" value={value} onChange={(v) => onChange(v as ViewState)}>
      {(Object.keys(STATE_LABEL) as ViewState[]).map((k) => (
        <SegmentedControlItem key={k} value={k} label={STATE_LABEL[k]} />
      ))}
    </SegmentedControl>
  );
}

/** 依狀態顯示：載入中轉圈、空的顯示提示、出錯顯示錯誤，正常才顯示內容。真頁面配 useAct() 用，假頁面配 StateSwitch 用。 */
export function StateView({ state, empty, error, children }: { state: ViewState; empty?: { title: string; description?: string; actions?: ReactNode }; error?: string; children?: ReactNode }) {
  if (state === "loading") return <Spinner size="lg" label="載入中…" />;
  if (state === "empty") return <EmptyState title={empty?.title ?? "還沒有資料"} description={empty?.description} actions={empty?.actions} />;
  if (state === "error") return <Banner status="error" title="出錯了" description={error ?? "請稍後再試一次；一直不行就跟管理者說。"} />;
  return <>{children}</>;
}

/** 顯示一段 JSON（功能的回傳值、輸入）。手機寬度自動換行。 */
export function Json({ value, title }: { value: unknown; title?: string }) {
  return <CodeBlock code={typeof value === "string" ? value : JSON.stringify(value, null, 2)} language={typeof value === "string" ? "plaintext" : "json"} title={title} isWrapped width="100%" size="sm" />;
}
