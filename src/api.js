// Same call style as the FastAPI version, but everything is answered inside the browser (no server needed).
import * as E from "./engine";
export const templateUrl = "/monthly_template.csv";
export const sampleUrl = "/sample_monthly_upload.csv";
export const getRole = () => "Demo";
export async function get(path) {
  const [p, qs] = path.split("?"), q = new URLSearchParams(qs || "");
  switch (p) {
    case "/api/summary": return E.summary(true);
    case "/api/forecast": return E.apiForecast((q.get("series") || "income,expense").split(","), Math.max(1, Math.min(+q.get("years") || 3, 5)), q.get("method") || "linear");
    case "/api/audit": return E.audit(+q.get("threshold") || 75, q.get("min_size") == null ? 0.2 : +q.get("min_size"));
    case "/api/monthly": return E.monthly();
    case "/api/uploads": return E.readLog();
    case "/api/system": return E.system();
    case "/api/heads": return E.heads();
    case "/api/assets": return E.assets();
    case "/api/advances": return E.advances();
    default: throw new Error("Unknown request " + p);
  }
}
export async function post(path, body) {
  if (path === "/api/simulate") return E.simulate({ years: 3, g_fee: 5, g_sal: 6, g_oi: 5, g_oc: 5, e_year: 1, e_drop: 0, e_save: 0, e_rec: 1, target: 10, ...body });
  throw new Error("Unknown request " + path);
}
export const del = async () => E.clearAll();
export async function upload(path, file, confirm) {
  try { return E.uploadMonthly(await file.text(), confirm); } catch (e) { throw new Error(e.message || "Could not read this file."); }
}
