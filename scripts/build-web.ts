// npm run build：把 web/src 打包成瀏覽器用的檔案。
// 產物不進 git：npm run dev／deploy 由 wrangler 的 build 設定先跑這支，工作台與證據頁也會先呼叫它，
// 學員 clone 後不會拿到過期的打包檔，存檔時也不會混進一大串壓縮過的程式。
import { build, type Plugin } from "esbuild";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative } from "node:path";
import { pathToFileURL } from "node:url";

const root = join(import.meta.dirname, "..");
const pub = join(root, "public");
const assets = join(pub, "assets");
export const toolingTemplate = join(root, ".kit", "tooling.html");

// 產生的 HTML 帶這個記號；沒有記號的 HTML 是手寫的，gate-ui 會擋。
export const GENERATED = "<!-- 由 npm run build 從 web/src 產生，不要手改 -->";

// pages/ 每個檔案是一頁：index.tsx → /，signup.tsx → /signup。mock/ 同理，放在 /mock/ 底下。
const PAGE_DIRS = [
  { dir: "web/src/pages", url: "" },
  { dir: "web/src/mock", url: "mock" },
] as const;

type PageEntry = { key: string; file: string; html: string; title: string };

function listPages(): PageEntry[] {
  return PAGE_DIRS.flatMap(({ dir, url }) => {
    const abs = join(root, dir);
    if (!existsSync(abs)) return [];
    return readdirSync(abs)
      .filter((f) => f.endsWith(".tsx") && !f.startsWith("_"))
      .sort()
      .map((f) => {
        const name = basename(f, ".tsx");
        const file = join(abs, f);
        const title = /export const title\s*=\s*["'`]([^"'`]+)["'`]/.exec(readFileSync(file, "utf8"))?.[1] ?? "我的 App";
        return { key: `${url || "pages"}/${name}`, file, html: join(pub, url, `${name}.html`), title };
      });
  });
}

// 每頁的進入點都一樣（掛上主題、語系，再畫出頁面），由這裡產生，頁面檔只要 export default 一個元件。
function pageEntries(pages: PageEntry[]): Plugin {
  const mount = join(root, "web/src/ui/index.ts");
  return {
    name: "kit-pages",
    setup(b) {
      b.onResolve({ filter: /^kit-page:/ }, (a) => ({ path: a.path.slice("kit-page:".length), namespace: "kit-page" }));
      b.onLoad({ filter: /.*/, namespace: "kit-page" }, (a) => {
        const p = pages.find((x) => x.key === a.path)!;
        return {
          contents: `import Page from ${JSON.stringify(p.file)};\nimport { mount } from ${JSON.stringify(mount)};\nmount(Page);\n`,
          loader: "tsx",
          resolveDir: root,
        };
      });
    },
  };
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

// 打包進去的第三方套件都要附授權。Astryx、StyleX 的 npm 套件沒附 LICENSE 檔，改用 web/licenses/ 裡取自官方儲存庫的全文。
function licenses(inputs: string[]): string {
  const pkgs = new Map<string, string>();
  for (const f of inputs) {
    const m = /node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(f.replaceAll("\\", "/"));
    if (m) pkgs.set(m[1], join(root, f.slice(0, m.index! + m[0].length)));
  }
  return [...pkgs]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([name, dir]) => {
      const pkg = JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
      const own = readdirSync(dir).find((f) => /^(licen[cs]e|copying)/i.test(f));
      const fallback = join(root, "web/licenses", `${name.split("/")[0].replace("@", "")}.txt`);
      const text = own ? readFileSync(join(dir, own), "utf8") : existsSync(fallback) ? readFileSync(fallback, "utf8") : `授權：${pkg.license}`;
      const font = name === "@astryxdesign/theme-neutral" ? `\n\nFigtree 字型：\n${readFileSync(join(dir, "fonts/figtree.LICENSE.txt"), "utf8")}` : "";
      return `== ${name}@${pkg.version}（${pkg.license}）==\n${text.trim()}${font}`;
    })
    .join("\n\n");
}

function removeGenerated(dir: string) {
  if (!existsSync(dir)) return;
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) {
      removeGenerated(p);
      if (readdirSync(p).length === 0) rmSync(p, { recursive: true });
    } else if (f.endsWith(".html") && readFileSync(p, "utf8").includes(GENERATED)) rmSync(p);
  }
}

export async function buildWeb({ quiet = false } = {}) {
  const pages = listPages();
  rmSync(assets, { recursive: true, force: true });
  removeGenerated(pub);
  mkdirSync(pub, { recursive: true });

  const app = await build({
    absWorkingDir: root,
    entryPoints: Object.fromEntries(pages.map((p) => [p.key, `kit-page:${p.key}`])),
    plugins: [pageEntries(pages)],
    bundle: true,
    splitting: true,
    format: "esm",
    outdir: assets,
    entryNames: "[name]-[hash]",
    chunkNames: "chunks/[name]-[hash]",
    assetNames: "files/[name]-[hash]",
    loader: { ".woff2": "file", ".woff": "file", ".ttf": "file" },
    minify: true,
    legalComments: "none",
    metafile: true,
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "error",
  });

  const url = (abs: string) => "/" + relative(pub, abs).replaceAll("\\", "/");
  for (const p of pages) {
    const [out, meta] = Object.entries(app.metafile.outputs).find(([, m]) => m.entryPoint === `kit-page:${p.key}`)!;
    const js = url(join(root, out));
    const css = meta.cssBundle ? `<link rel="stylesheet" href="${url(join(root, meta.cssBundle))}">` : "";
    mkdirSync(dirname(p.html), { recursive: true });
    writeFileSync(
      p.html,
      `<!doctype html>\n${GENERATED}\n<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(p.title)}</title>${css}</head><body><div id="root"></div><script type="module" src="${js}"></script></body></html>\n`,
    );
  }

  writeFileSync(join(assets, "THIRD_PARTY_LICENSES.txt"), licenses(Object.keys(app.metafile.inputs)) + "\n");
  await buildTooling();
  if (!quiet) console.log(`畫面打包完成：${pages.length} 頁（${pages.map((p) => url(p.html)).join("、")}）`);
}

// 工作台與證據頁：同一套元件打包成單一 HTML（字型內嵌），證據頁直接用檔案打開也能看。
// 只重建這份、不動 public/，npm run dev 開著時跑證據頁也不會打斷它。
export async function buildTooling() {
  const tool = await build({
    absWorkingDir: root,
    entryPoints: ["web/src/tooling/main.tsx"],
    bundle: true,
    write: false,
    outdir: join(root, ".kit"),
    format: "iife",
    minify: true,
    legalComments: "none",
    metafile: true,
    loader: { ".woff2": "dataurl", ".woff": "dataurl", ".ttf": "dataurl" },
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "error",
  });
  const js = tool.outputFiles.find((f) => f.path.endsWith(".js"))!.text.replaceAll("</script", "<\\/script");
  const css = tool.outputFiles.find((f) => f.path.endsWith(".css"))?.text ?? "";
  const notices = licenses(Object.keys(tool.metafile.inputs)).replaceAll("</script", "<\\/script");
  mkdirSync(dirname(toolingTemplate), { recursive: true });
  writeFileSync(
    toolingTemplate,
    `<!doctype html><html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>/*__TITLE__*/</title><style>${css}</style></head><body><div id="root"></div><script id="third-party-licenses" type="text/plain">${notices}</script><script id="kit-data" type="application/json">/*__DATA__*/</script><script>${js}</script></body></html>\n`,
  );
}

// 把資料放進工作台／證據頁的 HTML。< 轉成 <，資料裡的文字就關不掉 <script>。
export function renderTooling(title: string, data: unknown): string {
  return readFileSync(toolingTemplate, "utf8")
    .replace("/*__TITLE__*/", () => esc(title))
    .replace("/*__DATA__*/", () => JSON.stringify(data).replace(/</g, "\\u003c"));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await buildWeb().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
