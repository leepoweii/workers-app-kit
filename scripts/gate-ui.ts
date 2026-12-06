// npm run check 的畫面守門：畫面只能組合 web/src/ui 登記的元件、只透過 act() 呼叫功能、不寫死顏色。
// agent 自由手刻按鈕和顏色時每頁長得都不一樣，照登記的元件組合才穩；失敗訊息直接寫怎麼修。
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { GENERATED } from "./build-web.ts";

type Problem = { rule: string; fix: string };

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

// 去掉註解再檢查，免得說明文字裡的 <button>、#fff 被當成違規；字串裡的 // （網址）保留。
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`\\])\/\/.*$/gm, "$1");
}

const NATIVE = /<(button|input|select|textarea|table|form|label|img|style|iframe)\b/;
const COLOR = /(?:["'`\s:(,]#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![\w-]))|\b(?:rgba?|hsla?|oklch|oklab|lab|lch)\(/;
const NETWORK = /\bfetch\s*\(|\bXMLHttpRequest\b|\bsendBeacon\s*\(|\bnew\s+WebSocket\b|\bEventSource\b/;
const IMPORT = /(?:^|\n)\s*(import|export)\s+(type\s+)?(?:[^"'`;]*?\sfrom\s+)?["']([^"']+)["']|\bimport\(\s*["']([^"']+)["']\s*\)/g;

export function checkUi(root: string): Problem[] {
  const out: Problem[] = [];
  const fail = (rule: string, fix: string) => out.push({ rule, fix });
  const rel = (p: string) => relative(root, p).replaceAll("\\", "/");
  const web = join(root, "web/src");
  const uiDir = join(web, "ui");
  const kit = join(web, "kit.ts");

  if (!existsSync(join(uiDir, "index.ts"))) fail("缺少 web/src/ui/index.ts", "web/src/ui/index.ts 是畫面能用的元件唯一入口，從 git 還原它");

  for (const f of walk(web).filter((f) => /\.(tsx?|css)$/.test(f))) {
    const r = rel(f);
    const inUi = r.startsWith("web/src/ui/");
    const raw = readFileSync(f, "utf8");
    const text = stripComments(raw);

    const color = COLOR.exec(text);
    if (color) fail(`${r} 寫死了顏色（${color[0].replace(/^["'`\s:(,]/, "")}）`, "顏色交給元件：用 variant／status／color 屬性（例如 <Badge variant=\"success\">、<Text color=\"secondary\">）；查屬性用 npx astryx component <名稱>");

    if (f.endsWith(".css")) {
      if (!inUi) fail(`${r} 是自己寫的樣式檔`, "外觀只靠元件屬性（gap、padding、variant）；真的需要共用樣式，做成 web/src/ui 裡的組合元件");
      continue;
    }

    if (r !== "web/src/kit.ts" && NETWORK.test(text)) fail(`${r} 自己連線（fetch）`, '呼叫功能改用 act()：import { act } from "../kit.ts"；要新的資料就先登記一個功能');

    if (inUi) continue;

    const native = NATIVE.exec(text);
    if (native) fail(`${r} 直接用了原生 <${native[1]}>`, `改用 web/src/ui 的元件（例如 <Button>、<TextInput>、<Selector>、<TextArea>、<Table>），從 "../ui/index.ts" 匯入`);
    if (/\s(style|className)=\{?["'`{]/.test(text)) fail(`${r} 自己寫了 style／className`, "排版用 <Stack gap={…} padding={…}>、外觀用元件的 variant 屬性；需要新的組合就加到 web/src/ui");

    for (const m of text.matchAll(IMPORT)) {
      const typeOnly = !!m[2];
      const spec = m[3] ?? m[4];
      if (!spec.startsWith(".")) {
        if (!typeOnly && spec !== "react") fail(`${r} 直接匯入「${spec}」`, '元件只從 web/src/ui 匯入：import { Button } from "../ui/index.ts"；清單裡沒有的 Astryx 元件，先加進 web/src/ui/index.ts');
        continue;
      }
      const target = resolve(dirname(f), spec);
      const t = rel(target);
      if (spec.endsWith(".css")) fail(`${r} 匯入樣式檔 ${spec}`, "外觀只靠元件屬性；需要共用樣式就做成 web/src/ui 裡的組合元件");
      else if (t.startsWith("web/src/ui/") && !/^web\/src\/ui(\/index(\.ts)?)?$/.test(t)) fail(`${r} 匯入了 ${spec}`, '元件從入口匯入：import { … } from "../ui/index.ts"');
      else if (!t.startsWith("web/src/") && t !== "web/src" && !typeOnly) fail(`${r} 匯入了伺服器的程式 ${spec}`, "畫面不能直接用伺服器的程式；呼叫功能用 act()");
    }
  }

  // 頁面：pages/ 是正式頁、mock/ 是假資料頁，每個檔案 export default 一個元件，npm run build 會產生網址。
  for (const [dir, mock] of [["web/src/pages", false], ["web/src/mock", true]] as const) {
    for (const f of walk(join(root, dir)).filter((f) => f.endsWith(".tsx") && !f.split(/[\\/]/).pop()!.startsWith("_"))) {
      const r = rel(f);
      const text = stripComments(readFileSync(f, "utf8"));
      if (!/export\s+default\b/.test(text)) fail(`${r} 沒有 export default`, "頁面檔要 export default 一個元件，例如 export default function Signup() { … }");
      if (mock && !/<MockBanner\b/.test(text)) fail(`${r} 沒有假資料標示`, "假資料頁放 <Page banner={<MockBanner />} …>，讓使用者知道資料不會存");
      if (mock && /from\s+["'][./]*kit(\.ts)?["']/.test(text)) fail(`${r} 是假資料頁卻呼叫功能`, "假資料寫在頁面裡；接真資料時把頁面搬到 web/src/pages/");
      if (!mock && /<MockBanner\b/.test(text)) fail(`${r} 是正式頁卻有假資料標示`, "搬成正式頁時拿掉 MockBanner，假資料換成 act()／useAct()");
    }
  }

  // public/ 只放打包產物和圖片等素材；手寫的 HTML／JS／CSS 會繞過元件與 act()。
  const pub = join(root, "public");
  for (const f of walk(pub)) {
    const r = rel(f);
    if (r.startsWith("public/assets/")) continue;
    if (f.endsWith(".html") && !readFileSync(f, "utf8").includes(GENERATED)) fail(`${r} 是手寫的 HTML`, "頁面寫在 web/src/pages/<名稱>.tsx（假資料頁在 web/src/mock/），npm run build 會產生網址；然後刪掉這個檔");
    if (/\.(js|mjs|css)$/.test(f)) fail(`${r} 是手寫的程式或樣式`, "畫面程式寫在 web/src/，用 web/src/ui 的元件；然後刪掉這個檔");
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = checkUi(join(import.meta.dirname, ".."));
  if (problems.length) {
    console.error(`畫面守門沒過（${problems.length} 項）：\n\n${problems.map((p) => `✗ ${p.rule}\n  → ${p.fix}`).join("\n\n")}`);
    process.exit(1);
  }
  console.log("畫面守門通過：只用登記的元件、只透過 act() 呼叫功能、沒有寫死顏色");
}
