// 畫面能用的元件只有這裡匯出的（npm run check 會擋直接用 Astryx、原生 <button> 或寫死顏色）。
// 元件屬性查詢：npx astryx component Button（加 --zh 看中文說明）。需要清單外的 Astryx 元件，就在這裡加一行匯出。

// 排版
export { Stack } from "@astryxdesign/core/Stack";
export { HStack } from "@astryxdesign/core/HStack";
export { VStack } from "@astryxdesign/core/VStack";
export { Grid } from "@astryxdesign/core/Grid";
export { Card } from "@astryxdesign/core/Card";
export { Divider } from "@astryxdesign/core/Divider";
export { Collapsible } from "@astryxdesign/core/Collapsible";

// 文字
export { Heading } from "@astryxdesign/core/Heading";
export { Text } from "@astryxdesign/core/Text";
export { Link } from "@astryxdesign/core/Link";
export { Badge } from "@astryxdesign/core/Badge";
export { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
export { CodeBlock } from "@astryxdesign/core/CodeBlock";

// 操作與輸入
export { Button } from "@astryxdesign/core/Button";
export { TextInput } from "@astryxdesign/core/TextInput";
export { NumberInput } from "@astryxdesign/core/NumberInput";
export { TextArea } from "@astryxdesign/core/TextArea";
export { CheckboxInput } from "@astryxdesign/core/CheckboxInput";
export { Selector } from "@astryxdesign/core/Selector";
export { Switch } from "@astryxdesign/core/Switch";
export { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
export { DateInput } from "@astryxdesign/core/DateInput";

// 清單與狀態
export { Table } from "@astryxdesign/core/Table";
export type { TableColumn } from "@astryxdesign/core/Table";
export { Banner } from "@astryxdesign/core/Banner";
export { EmptyState } from "@astryxdesign/core/EmptyState";
export { Spinner } from "@astryxdesign/core/Spinner";
export { Dialog } from "@astryxdesign/core/Dialog";

// 組合元件
export { Page, PageSection, MockBanner, StateSwitch, StateView, Json } from "./compose.tsx";
export type { ViewState } from "./compose.tsx";

// 掛載（npm run build 產生的進入點與工作台用；頁面不用呼叫）
export { mount } from "./mount.tsx";
