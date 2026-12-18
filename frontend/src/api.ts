const KEY = "wq_token";
export const getToken = () => { try { return localStorage.getItem(KEY) || ""; } catch { return ""; } };
export const setToken = (t: string) => { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch {} };

export class ApiError extends Error { status: number; constructor(m: string, s: number) { super(m); this.status = s; } }

export async function api<T = any>(path: string, opts: { method?: string; body?: any; form?: FormData } = {}): Promise<T> {
  const h: Record<string, string> = {};
  const t = getToken();
  if (t) h.Authorization = "Bearer " + t;
  let body: any;
  if (opts.form) body = opts.form;
  else if (opts.body !== undefined) { h["Content-Type"] = "application/json"; body = JSON.stringify(opts.body); }
  const r = await fetch("/api" + path, { method: opts.method || (body ? "POST" : "GET"), headers: h, body });
  if (r.status === 401 && t) { setToken(""); location.href = "/login"; }
  if (!r.ok) {
    let msg = "تعذّر تنفيذ الطلب";
    try { const j = await r.json(); msg = typeof j.detail === "string" ? j.detail : msg; } catch {}
    throw new ApiError(msg, r.status);
  }
  const ct = r.headers.get("content-type") || "";
  return (ct.includes("json") ? r.json() : r.text()) as any;
}

/** تنزيل ملف بالتوثيق دون وضع الرمز في الرابط */
export async function download(path: string) {
  const r = await fetch("/api" + path, { headers: { Authorization: "Bearer " + getToken() } });
  if (!r.ok) { let m = "تعذّر التنزيل"; try { m = (await r.json()).detail || m; } catch {} throw new ApiError(m, r.status); }
  const cd = r.headers.get("content-disposition") || "";
  const m = cd.match(/filename\*=UTF-8''([^;]+)/);
  const name = m ? decodeURIComponent(m[1]) : "file";
  const url = URL.createObjectURL(await r.blob());
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
