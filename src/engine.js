// Runs fully in the browser: cleaning, KPIs, forecast model, simulator, audit. Same logic as the Python backend.
import D from "./data.json";

const MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];
const FEE = "Tuition & Admission Fees", SAL = "Salaries & Staff Benefits";
const r2 = (x) => (x == null || !isFinite(x) ? null : Math.round(x * 100) / 100);
const sum = (a) => a.reduce((s, v) => s + v, 0);
const LS = "abcit_monthly_v1", LG = "abcit_log_v1";
const T95 = [0, 12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179];
const tcrit = (df) => (df < T95.length ? T95[df] : df < 30 ? 2.1 : 1.96);

/* ---------- storage (this browser) ---------- */
const rd = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
export const readLog = () => rd(LG).slice().reverse();
export const clearAll = () => { try { localStorage.removeItem(LS); localStorage.removeItem(LG); } catch {} return { cleared: true }; };

/* ---------- yearly table = audited history + monthly uploads ---------- */
function build(partial = true) {
  const years = [...D.years], inc = {}, ex = {}; let note = null;
  Object.entries(D.income).forEach(([h, v]) => (inc[h] = [...v])); Object.entries(D.expense).forEach(([h, v]) => (ex[h] = [...v]));
  const m = rd(LS);
  for (const fy of [...new Set(m.map((r) => r.FY))].sort()) {
    const mm = m.filter((r) => r.FY === fy), n = new Set(mm.map((r) => r.Month)).size;
    if (years.includes(fy) || (n < 12 && (!partial || n < 3))) continue;
    const k = n < 12 ? 12 / n : 1, prev = years.length;
    years.push(n === 12 ? fy : `${fy} (est.)`);
    for (const [side, obj] of [["Income", inc], ["Expenditure", ex]]) {
      const agg = {};
      mm.filter((r) => r.Side === side).forEach((r) => (agg[r.Standard_Head] = (agg[r.Standard_Head] || 0) + (r.Amount / 1e7) * k));
      for (const h of new Set([...Object.keys(obj), ...Object.keys(agg)])) { if (!obj[h]) obj[h] = Array(prev).fill(0); obj[h].push(agg[h] || 0); }
    }
    if (n < 12) note = `${fy} uses ${n} uploaded months scaled to a full year (estimate)`;
  }
  return { years, inc, ex, note };
}
const colTotals = (o, n) => Array.from({ length: n }, (_, i) => sum(Object.values(o).map((v) => v[i])));
const biggest = (o) => o[Object.keys(o).sort((a, b) => sum(o[b]) - sum(o[a]))[0]];
function series(partial = true) {
  const b = build(partial), n = b.years.length;
  return { ...b, ti: colTotals(b.inc, n), te: colTotals(b.ex, n), fee: b.inc[FEE] || biggest(b.inc), sal: b.ex[SAL] || biggest(b.ex) };
}
export const heads = () => { const b = build(true); return { years: b.years, income: b.inc, expense: b.ex }; };
export const assets = () => D.assets;
export const advances = () => D.advances;

/* ---------- forecast model: trend regression + 95% prediction interval ---------- */
export function forecast(y, h, method = "linear") {
  const n = y.length, log = method === "log" && y.every((v) => v > 0), t = log ? y.map(Math.log) : y;
  const xm = (n - 1) / 2, tm = sum(t) / n; let sxx = 0, sxy = 0;
  t.forEach((v, i) => { sxx += (i - xm) ** 2; sxy += (i - xm) * (v - tm); });
  const b = sxy / sxx, a = tm - b * xm, df = Math.max(n - 2, 1);
  const s = Math.sqrt(sum(t.map((v, i) => (v - (a + b * i)) ** 2)) / df), tc = tcrit(df), f = log ? Math.exp : (v) => v;
  const mean = [], lo = [], hi = [];
  for (let j = 0; j < h; j++) { const x = n + j, se = s * Math.sqrt(1 + 1 / n + (x - xm) ** 2 / sxx) * tc, m = a + b * x; mean.push(f(m)); lo.push(f(m - se)); hi.push(f(m + se)); }
  return { mean, lo, hi };
}
const nextFy = (fy, h) => { const s = parseInt(fy.slice(0, 4)); return Array.from({ length: h }, (_, i) => `${s + i + 1}-${String(s + i + 2).slice(2)}`); };

export function apiForecast(keys, h, method) {
  const s = series(true), S = { income: ["Total income", s.ti], fee: ["Tuition & fees", s.fee], expense: ["Total expense", s.te], salary: ["Salaries", s.sal] };
  const out = keys.filter((k) => S[k]).map((k) => { const [name, v] = S[k], f = forecast(v, h, method);
    return { key: k, name, actual: v.map(r2), mean: f.mean.map(r2), lo: f.lo.map((x) => r2(Math.max(x, 0))), hi: f.hi.map(r2) }; });
  return { years: s.years, future: nextFy(s.years[s.years.length - 1], h), series: out, note: s.note };
}

/* ---------- summary ---------- */
export function summary(partial = true) {
  const s = series(partial), fy = s.years, n = fy.length, L = n - 1;
  const sur = s.ti.map((v, i) => v - s.te[i]), pct = (a, b) => a.map((v, i) => (v / b[i]) * 100), yo = (a) => r2((a[L] / a[L - 1] - 1) * 100);
  const fs = pct(s.fee, s.ti), ss = pct(s.sal, s.ti), mg = pct(sur, s.ti), cagr = ((s.ti[L] / s.ti[0]) ** (1 / L) - 1) * 100;
  const top = (o, i) => { const l = Object.entries(o).map(([name, v]) => ({ name, value: r2(v[i]) })).filter((x) => x.value > 0).sort((a, b) => b.value - a.value);
    const rest = sum(l.slice(6).map((x) => x.value)); return l.slice(0, 6).concat(rest > 0 ? [{ name: "Others", value: r2(rest) }] : []); };
  const mix = {}; fy.forEach((y, i) => (mix[y] = { income: top(s.inc, i), expense: top(s.ex, i) }));
  const lv = (v, a, b, hi = true) => (hi ? (v >= a ? "ok" : v >= b ? "warn" : "bad") : (v < a ? "ok" : v < b ? "warn" : "bad"));
  const health = [
    { title: "Surplus margin", value: `${mg[L].toFixed(0)}%`, level: lv(mg[L], 20, 5), text: mg[L] >= 20 ? "Healthy cushion" : mg[L] >= 5 ? "Thin cushion" : "Close to a deficit" },
    { title: "Fee dependence", value: `${fs[L].toFixed(0)}%`, level: lv(fs[L], 70, 90, false), text: fs[L] < 70 ? "Diversified" : fs[L] < 90 ? "Moderate" : "High: a fall in admissions hits hard" },
    { title: "Salary load", value: `${ss[L].toFixed(0)}%`, level: lv(ss[L], 55, 70, false), text: ss[L] < 55 ? "Under control" : ss[L] < 70 ? "Watch salary growth" : "Too high" },
    { title: "Income growth (CAGR)", value: `${cagr.toFixed(1)}%`, level: lv(cagr, 5, 0), text: cagr > 5 ? "Growing" : cagr > 0 ? "Flat" : "Shrinking" }];
  return { years: fy, income: s.ti.map(r2), expense: s.te.map(r2), surplus: sur.map(r2), salary_pct: ss.map(r2), other_pct: pct(s.te.map((v, i) => v - s.sal[i]), s.ti).map(r2), surplus_pct: mg.map(r2),
    ratios: fy.map((y, i) => ({ y, income: r2(s.ti[i]), expense: r2(s.te[i]), surplus: r2(sur[i]), margin: r2(mg[i]), fee: r2(fs[i]), salary: r2(ss[i]), growth: i ? r2((s.ti[i] / s.ti[i - 1] - 1) * 100) : null })),
    kpi: { income: r2(s.ti[L]), expense: r2(s.te[L]), surplus: r2(sur[L]), fee_share: r2(fs[L]), salary_share: r2(ss[L]), income_yoy: yo(s.ti), expense_yoy: yo(s.te), surplus_yoy: sur[L - 1] > 0 ? yo(sur) : null, fee_share_chg: r2(fs[L] - fs[L - 1]), salary_share_chg: r2(ss[L] - ss[L - 1]) },
    headline: `In FY ${fy[L]}, the institution earned ₹${s.ti[L].toFixed(1)} Cr and spent ₹${s.te[L].toFixed(1)} Cr, leaving a surplus of ₹${sur[L].toFixed(1)} Cr (${mg[L].toFixed(0)}% of income). Fees bring ${fs[L].toFixed(0)}% of income and salaries take ${ss[L].toFixed(0)}%.`,
    mix, health, note: s.note };
}

/* ---------- audit ---------- */
export function audit(thr, mat) {
  const s = series(false), fy = s.years, rows = [];
  for (const [side, o] of [["Income", s.inc], ["Expense", s.ex]]) for (const [item, v] of Object.entries(o)) for (let i = 1; i < fy.length; i++) {
    const p = v[i - 1], q = v[i], size = (Math.max(p, q) / s.ti[i]) * 100;
    if (p <= 0 || size < mat) continue;
    const ch = (q / p - 1) * 100;
    if (Math.abs(ch) >= thr) rows.push({ year: fy[i], type: side, item, prev: r2(p), curr: r2(q), change: r2(ch), priority: Math.abs(ch) >= 150 || size >= 2 ? "High" : "Medium" });
  }
  rows.sort((a, b) => (a.priority !== "High") - (b.priority !== "High") || Math.abs(b.change) - Math.abs(a.change));
  return { flags: rows, high: rows.filter((r) => r.priority === "High").length, checks: D.checks, pairs: fy.length - 1 };
}

/* ---------- monthly ---------- */
export function monthly() {
  const m = rd(LS); if (!m.length) return { rows: [], forecast: null };
  const g = {};
  m.forEach((r) => { const k = `${r.FY}|${r.Month}`; g[k] = g[k] || { o: parseInt(r.FY) * 100 + MONTHS.indexOf(r.Month), label: `${r.Month} ${r.FY.slice(2, 4)}`, income: 0, expense: 0 };
    g[k][r.Side === "Income" ? "income" : "expense"] += r.Amount / 1e7; });
  const l = Object.values(g).sort((a, b) => a.o - b.o);
  const rows = l.map((x) => ({ label: x.label, income: r2(x.income), expense: r2(x.expense), surplus: r2(x.income - x.expense) }));
  let fc = null;
  if (l.length >= 4) { const a = forecast(l.map((x) => x.income), 3), b = forecast(l.map((x) => x.expense), 3), av = (z) => sum(z) / 3;
    fc = { income: r2(av(a.mean)), lo: r2(Math.max(av(a.lo), 0)), hi: r2(av(a.hi)), expense: r2(av(b.mean)) }; }
  return { rows, forecast: fc };
}

export function system() {
  const m = rd(LS), b = build(false), f = (o) => Object.entries(o).filter(([, v]) => sum(v) > 0).map(([item, v]) => ({ item, ...Object.fromEntries(b.years.map((y, i) => [y, r2(v[i])])) }));
  return { monthly_rows: m.length, months: new Set(m.map((r) => r.FY + r.Month)).size, years: b.years, income: f(b.inc), expense: f(b.ex), storage: "This browser" };
}

/* ---------- simulator ---------- */
export function simulate(p) {
  const s = series(true), H = +p.years, last = s.years[s.years.length - 1], nf = nextFy(last, H), L = s.ti.length - 1, N = Array.from({ length: H }, (_, i) => i + 1);
  const bf = s.fee[L], bs = s.sal[L], boi = s.ti[L] - bf, boc = s.te[L] - bs;
  const bi = N.map((n) => bf * (1 + p.g_fee / 100) ** n + boi * (1 + p.g_oi / 100) ** n), be = N.map((n) => bs * (1 + p.g_sal / 100) ** n + boc * (1 + p.g_oc / 100) ** n), ssal = N.map((n) => bs * (1 + p.g_sal / 100) ** n);
  const ey = Math.min(+p.e_year, H), er = Math.max(+p.e_rec, 1), fac = N.map((n) => (n < ey ? 0 : Math.max(0, 1 - (n - ey) / er)));
  const ei = bi.map((v, i) => v * (1 - (p.e_drop / 100) * fac[i])), ee = be.map((v, i) => v * (1 - (p.e_save / 100) * fac[i]));
  const sb = bi.map((v, i) => v - be[i]), se = ei.map((v, i) => v - ee[i]);
  const t1 = forecast(s.ti, H).mean, t2 = forecast(s.te, H).mean, lost = sum(sb.map((v, i) => v - se[i])), low = se.indexOf(Math.min(...se)), load = ssal.map((v, i) => (v / ei[i]) * 100), pk = Math.max(...load);
  let lvl, msg;
  if (se.some((v) => v < 0)) { lvl = "bad"; msg = `This scenario leads to a deficit in ${nf[se.findIndex((v) => v < 0)]}. Reserves would be needed.`; }
  else if (lost > 0.05) { lvl = pk > 60 ? "warn" : "ok"; msg = `The event reduces surplus by ₹${lost.toFixed(1)} Cr in total, but the institution stays in surplus every year.`; }
  else if (pk > 60) { lvl = "warn"; msg = "Salaries stay above 60% of income, which limits flexibility."; }
  else { lvl = "ok"; msg = `Surplus stays positive; total surplus over ${H} years is ₹${sum(se).toFixed(1)} Cr.`; }
  const tgt = p.target ?? 10, mar = (g) => { const i = bf * (1 + g / 100) ** H + boi * (1 + p.g_oi / 100) ** H, e = bs * (1 + p.g_sal / 100) ** H + boc * (1 + p.g_oc / 100) ** H; return ((i - e) / i) * 100; };
  let need = null; for (let g = -20; g <= 60; g += 0.5) if (mar(g) >= tgt) { need = g; break; }
  const A = (a) => a.map(r2);
  return { base_year: last, base_surplus: r2(s.ti[L] - s.te[L]), years: nf, income: A(ei), expense: A(ee), surplus: A(se), surplus_no_event: A(sb), trend_surplus: A(t1.map((v, i) => v - t2[i])), salary_load: A(load),
    lost: r2(lost), lowest: { year: nf[low], value: r2(se[low]) }, income_change: r2((ei[H - 1] / s.ti[L] - 1) * 100), verdict: { level: lvl, text: msg }, needed_fee_growth: need };
}

/* ---------- upload + cleaning ---------- */
function parseCSV(text) {
  text = text.replace(/^\uFEFF/, ""); const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cur); cur = ""; if (row.some((x) => x !== "")) rows.push(row); row = []; }
    else cur += c; }
  row.push(cur); if (row.some((x) => x !== "")) rows.push(row); return rows;
}
const lev = (a, b) => { const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]); for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
const sim = (a, b) => 1 - lev(a, b) / Math.max(a.length, b.length, 1);

export function cleanUpload(text) {
  const grid = parseCSV(text); if (grid.length < 2) throw new Error("The file is empty or not a CSV.");
  const map = { fy: "FY", month: "Month", side: "Side", type: "Side", amount: "Amount", head: "Standard_Head", category: "Standard_Head", standard_head: "Standard_Head" };
  const cols = grid[0].map((c) => map[c.trim().replace(/\s+/g, "_").toLowerCase()] || c), need = ["FY", "Month", "Side", "Standard_Head", "Amount"], miss = need.filter((c) => !cols.includes(c));
  if (miss.length) throw new Error(`Missing columns: ${miss.join(", ")}`);
  const rep = [], n0 = grid.length - 1, ok = [], known = [...Object.keys(D.income), ...Object.keys(D.expense)], low = Object.fromEntries(known.map((k) => [k.toLowerCase(), k])), mapped = {};
  let bad = 0;
  for (const r of grid.slice(1)) {
    const o = Object.fromEntries(cols.map((c, i) => [c, (r[i] ?? "").trim()]));
    const fy = o.FY.replace(/^(\d{4})-\d{2}(\d{2})$/, "$1-$2"), sd = o.Side.toLowerCase(), side = ["income", "receipt", "revenue"].includes(sd) ? "Income" : ["expenditure", "expense", "expenses"].includes(sd) ? "Expenditure" : null;
    const mo = o.Month.slice(0, 3), month = mo ? mo[0].toUpperCase() + mo.slice(1).toLowerCase() : "", amt = Number(o.Amount.replace(/[,₹\s]/g, "")), head = o.Standard_Head.replace(/\s+/g, " ");
    if (!/^\d{4}-\d{2}$/.test(fy) || !side || !MONTHS.includes(month) || o.Amount === "" || !isFinite(amt) || !head) { bad++; continue; }
    let h = head; const key = head.toLowerCase();
    if (low[key]) h = low[key]; else { let best = null, bs = 0.82; for (const k of Object.keys(low)) { const v = sim(key, k); if (v >= bs) { bs = v; best = k; } } if (best) { h = low[best]; mapped[head] = h; } }
    ok.push({ FY: fy, Month: month, Side: side, Standard_Head: h, Amount: amt });
  }
  if (bad) rep.push(`Removed ${bad} invalid rows (bad month, side, year or amount)`);
  Object.entries(mapped).slice(0, 5).forEach(([a, b]) => rep.push(`Matched '${a}' to standard head '${b}'`));
  const newH = [...new Set(ok.map((r) => r.Standard_Head))].filter((h) => !known.includes(h)); if (newH.length) rep.push(`${newH.length} new head(s) kept as is: ${newH.slice(0, 4).join(", ")}`);
  const seen = new Set(), dedup = []; ok.forEach((r) => { const k = JSON.stringify(r); if (!seen.has(k)) { seen.add(k); dedup.push(r); } });
  if (ok.length - dedup.length) rep.push(`Removed ${ok.length - dedup.length} duplicate rows`);
  const g = {}; dedup.forEach((r) => { const k = [r.FY, r.Month, r.Side, r.Standard_Head].join("|"); g[k] = g[k] ? { ...g[k], Amount: g[k].Amount + r.Amount } : { ...r }; });
  const rows = Object.values(g); if (rows.some((r) => r.Amount < 0)) rep.push(`${rows.filter((r) => r.Amount < 0).length} negative amounts kept (check refunds)`);
  rep.push(`${rows.length} of ${n0} rows accepted`); return { rows, rep };
}

export function uploadMonthly(text, confirm) {
  const { rows, rep } = cleanUpload(text), c = (s) => r2(sum(rows.filter((r) => r.Side === s).map((r) => r.Amount)) / 1e7), months = [...new Set(rows.map((r) => r.Month))].sort((a, b) => MONTHS.indexOf(a) - MONTHS.indexOf(b));
  if (confirm && rows.length) {
    const keys = new Set(rows.map((r) => r.FY + "|" + r.Month)), old = rd(LS).filter((r) => !keys.has(r.FY + "|" + r.Month));
    wr(LS, old.concat(rows)); const per = [...keys].map((k) => k.replace("|", " ")).join(", ");
    wr(LG, rd(LG).concat([{ Uploaded: new Date().toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }), By: "Demo user", Period: per, Rows: rows.length }]));
  }
  return { report: rep, saved: !!(confirm && rows.length), income: c("Income"), expense: c("Expenditure"), months, rows: rows.length, preview: rows.slice(0, 40) };
}
