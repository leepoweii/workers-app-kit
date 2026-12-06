import type { ComponentType } from "react";
import { createRoot } from "react-dom/client";
import { Theme } from "@astryxdesign/core/theme";
import { InternationalizationProvider } from "@astryxdesign/core/i18n";
import zhTW from "@astryxdesign/core/locales/zh-TW.generated.js";
import { neutralTheme } from "@astryxdesign/theme-neutral/built";
import "@astryxdesign/theme-neutral/fonts.css";
import "@astryxdesign/core/reset.css";
import "@astryxdesign/core/astryx.css";
import "@astryxdesign/theme-neutral/theme.css";
import "./base.css";

// 每頁共用的外框：主題跟著系統深淺色、元件內建文字（「選填」「載入中」）用繁體中文。
export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <InternationalizationProvider locale="zh-TW" messages={{ "zh-TW": zhTW }}>
      <Theme theme={neutralTheme} mode="system">
        {children}
      </Theme>
    </InternationalizationProvider>
  );
}

/** 把頁面畫進 #root。由 npm run build 產生的進入點呼叫，頁面不用自己呼叫。 */
export function mount(Page: ComponentType) {
  createRoot(document.getElementById("root")!).render(
    <Shell>
      <Page />
    </Shell>,
  );
}
