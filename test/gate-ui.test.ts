// 畫面守門要先證明會擋：每條規則各放一個違規的頁面，乾淨的頁面則必須零問題（避免空集合上通過）。
import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { checkUi } from "../scripts/gate-ui.ts";
import { GENERATED } from "../scripts/build-web.ts";

const CLEAN_PAGE = `import { Page, Button } from "../ui/index.ts";
import { act } from "../kit.ts";
// 註解裡的 <button> 和 #fff 不算
export default function P() { return <Page title="x"><Button label="報名" clickAction={() => act("hello").then(() => {})} /></Page>; }
`;
const CLEAN_MOCK = `import { Page, MockBanner } from "../ui/index.ts";
export default function M() { return <Page title="x" banner={<MockBanner />} />; }
`;

function fixture(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "gate-ui-"));
  const base: Record<string, string> = {
    "web/src/ui/index.ts": `export { Button } from "@astryxdesign/core/Button";`,
    "web/src/kit.ts": `export async function act() { return fetch("/api"); }`,
    "web/src/pages/index.tsx": CLEAN_PAGE,
    "web/src/mock/index.tsx": CLEAN_MOCK,
    "public/index.html": `<!doctype html>\n${GENERATED}\n<div id="root"></div>`,
    ...files,
  };
  for (const [p, text] of Object.entries(base)) {
    if (text === "") continue;
    mkdirSync(dirname(join(root, p)), { recursive: true });
    writeFileSync(join(root, p), text);
  }
  return root;
}

function problems(files: Record<string, string>): string[] {
  const root = fixture(files);
  try {
    return checkUi(root).map((p) => p.rule);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

const page = (body: string, head = "") => `${head}\nimport { Page } from "../ui/index.ts";\nexport default function P() { ${body} }\n`;

test("畫面守門：乾淨的頁面零問題", () => {
  assert.deepEqual(problems({}), []);
});

const broken: [string, Record<string, string>, RegExp][] = [
  ["寫死 #hex 顏色", { "web/src/pages/a.tsx": page(`return <Page title="x" color="#ff0000" />;`) }, /寫死了顏色/],
  ["寫死 rgb() 顏色", { "web/src/pages/a.tsx": page(`const c = "rgb(1,2,3)"; return <Page title={c} />;`) }, /寫死了顏色/],
  ["ui 裡也不能寫死顏色", { "web/src/ui/x.tsx": `export const c = "#abcdef";` }, /寫死了顏色/],
  ["自己 fetch", { "web/src/pages/a.tsx": page(`fetch("/api/actions/hello"); return null;`) }, /自己連線/],
  ["原生 <button>", { "web/src/pages/a.tsx": page(`return <button>報名</button>;`) }, /原生 <button>/],
  ["原生 <input>", { "web/src/pages/a.tsx": page(`return <input />;`) }, /原生 <input>/],
  ["原生 <table>", { "web/src/pages/a.tsx": page(`return <table />;`) }, /原生 <table>/],
  ["原生 <select>", { "web/src/pages/a.tsx": page(`return <select />;`) }, /原生 <select>/],
  ["原生 <textarea>", { "web/src/pages/a.tsx": page(`return <textarea />;`) }, /原生 <textarea>/],
  ["自己寫 style", { "web/src/pages/a.tsx": page(`return <div style={{ padding: 8 }} />;`) }, /style／className/],
  ["直接匯入 Astryx", { "web/src/pages/a.tsx": page(`return null;`, `import { Button } from "@astryxdesign/core/Button";`) }, /直接匯入「@astryxdesign\/core\/Button」/],
  ["繞過入口匯入 ui 內部檔", { "web/src/pages/a.tsx": page(`return null;`, `import { Page as P2 } from "../ui/compose.tsx";`) }, /匯入了 \.\.\/ui\/compose\.tsx/],
  ["匯入樣式檔", { "web/src/pages/a.tsx": page(`return null;`, `import "./a.css";`) }, /匯入樣式檔/],
  ["自己寫樣式檔", { "web/src/pages/a.css": `.x { padding: 4px; }` }, /自己寫的樣式檔/],
  ["匯入伺服器程式", { "web/src/pages/a.tsx": page(`return null;`, `import { actions } from "../../../src/actions/index.ts";`) }, /匯入了伺服器的程式/],
  ["頁面沒有 export default", { "web/src/pages/a.tsx": `export function A() { return null; }` }, /沒有 export default/],
  ["假資料頁沒有 MockBanner", { "web/src/mock/a.tsx": page(`return <Page title="x" />;`) }, /沒有假資料標示/],
  ["假資料頁呼叫功能", { "web/src/mock/a.tsx": CLEAN_MOCK.replace("\n", `\nimport { act } from "../kit.ts";\n`) }, /是假資料頁卻呼叫功能/],
  ["正式頁有 MockBanner", { "web/src/pages/a.tsx": CLEAN_MOCK }, /是正式頁卻有假資料標示/],
  ["public 裡手寫 HTML", { "public/signup.html": `<!doctype html><button>報名</button>` }, /手寫的 HTML/],
  ["public 裡手寫 JS", { "public/app.js": `fetch("/api")` }, /手寫的程式或樣式/],
  ["缺少 ui/index.ts", { "web/src/ui/index.ts": "" }, /缺少 web\/src\/ui\/index\.ts/],
];

for (const [name, files, want] of broken) {
  test(`畫面守門會擋：${name}`, () => {
    const got = problems(files);
    assert.ok(got.some((r) => want.test(r)), `應該被擋（${want}），實際：${JSON.stringify(got)}`);
  });
}
