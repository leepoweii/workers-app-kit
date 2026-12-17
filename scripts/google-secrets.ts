// 從 Google Cloud 下載的 OAuth JSON 讀出用戶端 ID 與密鑰，連同 ADMIN_EMAILS 存成 Worker secret。
// 值只經 stdin 交給 wrangler，不印出來：agent 跑這支時，密鑰不會出現在對話或終端機紀錄裡。
// 用法：npm run secrets:google -- <JSON 檔路徑> <email1,email2>
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";

const [file, emails] = process.argv.slice(2);
if (!file || !emails) {
  console.error("用法：npm run secrets:google -- <JSON 檔路徑> <email1,email2>");
  process.exit(1);
}

const json = JSON.parse(readFileSync(file, "utf8"));
// 選錯應用程式類型（電腦版）時，JSON 最外層是 installed 不是 web，redirect URI 也不能設，要回去重建
const web = json.web;
if (!web?.client_id || !web?.client_secret) {
  console.error("這不是「網頁應用程式」的憑證：回 Google Cloud 重建一組，應用程式類型選「網頁應用程式」。");
  process.exit(1);
}
console.log("憑證的重新導向 URI：" + (web.redirect_uris ?? []).join(", "));

const secrets: Record<string, string> = {
  GOOGLE_CLIENT_ID: web.client_id,
  GOOGLE_CLIENT_SECRET: web.client_secret,
  ADMIN_EMAILS: emails,
};
for (const [name, value] of Object.entries(secrets)) {
  // Windows 的 npx 是 npx.cmd，要經過 shell 才找得到
  const r = spawnSync("npx", ["wrangler", "secret", "put", name], {
    input: value,
    stdio: ["pipe", "inherit", "inherit"],
    shell: process.platform === "win32",
  });
  if (r.status !== 0) process.exit(r.status ?? 1);
}
console.log("完成。打開 <App 網址>/authorize，不再顯示「還沒設定 Google 登入」就對了。");
