import { useState } from "react";
import { ResponsiveContainer, ComposedChart, BarChart, Bar, Line, XAxis, YAxis, Tooltip } from "recharts";
import { BLUE, BLACK, GREY, LIGHT, DARK, PALETTE, cr, useGet, Page, Note, Loading, Card, Cards, Table } from "./ui";
import { axis, Chart, Leg, Grid } from "./Dashboard";

const sum = (a) => a.reduce((s, v) => s + v, 0);
const r1 = (v) => (v == null || !isFinite(v) ? null : Math.round(v * 100) / 100);

/* ---------- Explore: any income / expense head ---------- */
export function Explore() {
  const s = useGet("/api/heads"); const [side, setSide] = useState("income"); const [head, setHead] = useState(null);
  if (!s.data) return <Loading s={s} />;
  const d = s.data, t = d[side], L = d.years.length - 1;
  const names = Object.keys(t).filter((h) => sum(t[h]) > 0).sort((a, b) => t[b][L] - t[a][L]);
  const sel = names.includes(head) ? head : names[0], v = t[sel], tot = d.years.map((_, i) => sum(names.map((h) => t[h][i])));
  const rows = d.years.map((y, i) => ({ y, value: r1(v[i]), share: r1((v[i] / tot[i]) * 100), yoy: i && v[i - 1] ? r1((v[i] / v[i - 1] - 1) * 100) : null }));
  const list = names.map((h) => ({ h, latest: r1(t[h][L]), share: r1((t[h][L] / tot[L]) * 100), yoy: t[h][L - 1] ? r1((t[h][L] / t[h][L - 1] - 1) * 100) : null, cagr: t[h][0] > 0 && t[h][L] > 0 ? r1(((t[h][L] / t[h][0]) ** (1 / L) - 1) * 100) : null }));
  const top = list.slice(0, 8);
  const pc = (x) => (x == null ? "–" : `${x > 0 ? "+" : ""}${x}%`);
  return (
    <Page title="Explore Data" sub="Pick any income or expense item and see its full story across the years.">
      <div className="controls">
        <div className="chips">{[["income", "Income items"], ["expense", "Expense items"]].map(([k, n]) => <button key={k} className={`chip ${side === k ? "on" : ""}`} onClick={() => { setSide(k); setHead(null); }}>{n}</button>)}</div>
        <select value={sel} onChange={(e) => setHead(e.target.value)}>{names.map((h) => <option key={h}>{h}</option>)}</select>
      </div>
      <Cards n={4}>
        <Card label={`${sel} · ${d.years[L]}`} value={cr(v[L], 2)} delta={v[L - 1] ? (v[L] / v[L - 1] - 1) * 100 : null} goodUp={side === "income"} />
        <Card label="Share of total" value={`${rows[L].share}%`} />
        <Card label="5-year change" value={v[0] > 0 ? `${(((v[L] / v[0]) - 1) * 100).toFixed(0)}%` : "–"} />
        <Card label="Highest year" value={d.years[v.indexOf(Math.max(...v))]} />
      </Cards>
      <h3>{sel}: amount and share of total</h3>
      <Chart h={320}><ComposedChart data={rows}>{Grid}<XAxis dataKey="y" {...axis} /><YAxis yAxisId="a" {...axis} /><YAxis yAxisId="b" orientation="right" unit="%" {...axis} /><Tooltip />{Leg}
        <Bar yAxisId="a" dataKey="value" name="Amount (₹ Cr)" fill={BLUE} radius={[4, 4, 0, 0]} /><Line yAxisId="b" dataKey="share" name="Share of total (%)" stroke={BLACK} strokeWidth={3} dot={{ r: 4 }} /></ComposedChart></Chart>
      <Table cols={[{ k: "y", h: "Year" }, { k: "value", h: "Amount (₹ Cr)", num: 1 }, { k: "share", h: "Share %", num: 1 }, { k: "yoy", h: "Change vs last year", num: 1, f: pc }]} rows={rows} />
      <h3>Biggest {side === "income" ? "income" : "expense"} items · {d.years[L]}</h3>
      <Chart h={Math.max(240, top.length * 38)}><BarChart data={top} layout="vertical" margin={{ left: 10, right: 20 }}>{Grid}<XAxis type="number" {...axis} /><YAxis type="category" dataKey="h" width={200} {...axis} /><Tooltip formatter={(x) => cr(x, 2)} />
        <Bar dataKey="latest" name="₹ Crore" fill={DARK} radius={[0, 4, 4, 0]} /></BarChart></Chart>
      <h3>All items (click a row to explore it)</h3>
      <Table onRow={(r) => setHead(r.h)} active={(r) => r.h === sel} cols={[{ k: "h", h: "Item" }, { k: "latest", h: `${d.years[L]} (₹ Cr)`, num: 1 }, { k: "share", h: "Share %", num: 1 }, { k: "yoy", h: "vs last year", num: 1, f: pc }, { k: "cagr", h: "Yearly growth (5 yrs)", num: 1, f: pc }]} rows={list} />
    </Page>
  );
}

/* ---------- Assets (depreciation schedule) ---------- */
export function Assets() {
  const s = useGet("/api/assets"); const [metric, setMetric] = useState("wdv");
  if (!s.data) return <Loading s={s} />;
  const d = s.data, L = d.years.length - 1, M = { wdv: ["Closing book value", "wdv"], dep: ["Depreciation charged", "dep"], add: ["New additions", "add"] }[metric], src = d[M[1]];
  const rows = d.years.map((y, i) => ({ y, ...Object.fromEntries(d.blocks.map((b) => [b, src[b][i]])) }));
  const tot = (k) => sum(d.blocks.map((b) => d[k][b][L]));
  const latest = d.blocks.map((b) => ({ block: b, wdv: r1(d.wdv[b][L]), dep: r1(d.dep[b][L]), add: r1(d.add[b][L]), rate: d.wdv[b][L - 1] ? r1((d.dep[b][L] / d.wdv[b][L - 1]) * 100) : null }));
  return (
    <Page title="Assets & Depreciation" sub="The institution's buildings and equipment: what they are worth today, and how fast they lose value.">
      <Cards n={3}>
        <Card label={`Asset book value · ${d.years[L]}`} value={cr(tot("wdv"), 1)} delta={(tot("wdv") / sum(d.blocks.map((b) => d.wdv[b][L - 1])) - 1) * 100} />
        <Card label="Depreciation this year" value={cr(tot("dep"), 2)} />
        <Card label="New assets added" value={cr(tot("add"), 2)} />
      </Cards>
      <div className="controls"><div className="chips">{Object.entries({ wdv: "Book value", dep: "Depreciation", add: "Additions" }).map(([k, n]) => <button key={k} className={`chip ${metric === k ? "on" : ""}`} onClick={() => setMetric(k)}>{n}</button>)}</div></div>
      <h3>{M[0]} by asset type (₹ Crore)</h3>
      <Chart h={380}><BarChart data={rows}>{Grid}<XAxis dataKey="y" {...axis} /><YAxis {...axis} /><Tooltip formatter={(x) => cr(x, 2)} />{Leg}
        {d.blocks.map((b, i) => <Bar key={b} dataKey={b} stackId="a" fill={[DARK, BLUE, "#60a5fa", GREY, BLACK, "#bfdbfe", "#6b7280", LIGHT, "#d1d5db"][i % 9]} />)}</BarChart></Chart>
      <h3>By asset type · {d.years[L]}</h3>
      <Table cols={[{ k: "block", h: "Asset type" }, { k: "wdv", h: "Book value (₹ Cr)", num: 1 }, { k: "dep", h: "Depreciation (₹ Cr)", num: 1 }, { k: "add", h: "Additions (₹ Cr)", num: 1 }, { k: "rate", h: "Effective rate %", num: 1, f: (v) => (v == null ? "–" : v) }]} rows={latest} />
      <p className="sub">Source: depreciation schedule (anonymised). Book value is after depreciation.</p>
    </Page>
  );
}

/* ---------- Advances ---------- */
export function Advances() {
  const s = useGet("/api/advances"); const [metric, setMetric] = useState("closing");
  if (!s.data) return <Loading s={s} />;
  const d = s.data, L = d.years.length - 1, src = d[metric], f = (v) => `₹${v.toFixed(1)} L`;
  const rows = d.years.map((y, i) => ({ y, ...Object.fromEntries(d.types.map((t) => [t, src[t][i]])) }));
  const tot = (k, i) => sum(d.types.map((t) => d[k][t][i]));
  return (
    <Page title="Advances" sub="Money given in advance to departments, staff, vendors and related institutions.">
      <Cards n={3}>
        <Card label={`Still outstanding · ${d.years[L]}`} value={f(tot("closing", L))} />
        <Card label="Given during the year" value={f(tot("advanced", L))} />
        <Card label="Parties with advances" value={d.parties} />
      </Cards>
      <div className="controls"><div className="chips">{[["closing", "Outstanding at year end"], ["advanced", "Given during year"]].map(([k, n]) => <button key={k} className={`chip ${metric === k ? "on" : ""}`} onClick={() => setMetric(k)}>{n}</button>)}</div></div>
      <h3>{metric === "closing" ? "Outstanding balance" : "Advances given"} by type (₹ Lakh)</h3>
      <Chart h={340}><BarChart data={rows}>{Grid}<XAxis dataKey="y" {...axis} /><YAxis {...axis} /><Tooltip formatter={(x) => f(x)} />{Leg}
        {d.types.map((t, i) => <Bar key={t} dataKey={t} stackId="a" fill={PALETTE[i % PALETTE.length]} />)}</BarChart></Chart>
      <Table cols={[{ k: "t", h: "Type of party" }, ...d.years.map((y) => ({ k: y, h: y, num: 1 }))]} rows={d.types.map((t) => ({ t, ...Object.fromEntries(d.years.map((y, i) => [y, r1(src[t][i])])) }))} />
      <p className="sub">Amounts in ₹ Lakh (1 Cr = 100 Lakh). Source: advances schedule (anonymised).</p>
    </Page>
  );
}
