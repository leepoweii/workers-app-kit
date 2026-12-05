// 畫面呼叫功能只走 act()，不要自己寫 fetch（npm run check 會擋）。
// 用法：const r = await act("addSignup", { name: "王小明" });
export async function act(name, input = {}) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(`/api/actions/${name}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-app-password": localStorage.getItem("app-password") ?? "" },
      body: JSON.stringify(input),
    });
    if (res.status === 401 && attempt === 0) {
      const pw = prompt("這個 App 需要密碼");
      if (pw === null) break;
      localStorage.setItem("app-password", pw);
      continue;
    }
    const body = await res.json().catch(() => ({ ok: false, error: `伺服器錯誤（${res.status}）` }));
    if (!body.ok) {
      const detail = (body.issues ?? []).map((i) => `${i.path}：${i.message}`).join("\n");
      throw new Error(detail ? `${body.error}\n${detail}` : body.error);
    }
    return body.data;
  }
  throw new Error("需要密碼");
}

export async function listActions() {
  const res = await fetch("/api/actions", { headers: { "x-app-password": localStorage.getItem("app-password") ?? "" } });
  if (!res.ok) throw new Error("讀不到功能清單");
  return res.json();
}

// 把使用者輸入安全地放進 HTML（避免名字裡有 < > 弄壞畫面）
export function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
