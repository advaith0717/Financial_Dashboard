import { useState, useEffect } from "react";
import { ResponsiveContainer, ComposedChart, BarChart, Bar, Line, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, PieChart, Pie, Cell } from "recharts";
import { post } from "./api";
import { BLUE, BLACK, GREY, LIGHT, DARK, PALETTE, cr, useGet, Page, Note, Loading, Card, Cards, Slider, Table } from "./ui";

export const axis = { tick: { fontSize: 12, fill: "#4b5563" }, tickLine: false, axisLine: { stroke: "#d1d5db" } };
export const Chart = ({ h = 340, children }) => <div className="chart"><ResponsiveContainer width="100%" height={h}>{children}</ResponsiveContainer></div>;
export const Leg = <Legend verticalAlign="bottom" height={36} iconType="circle" />;
export const Grid = <CartesianGrid stroke="#eef0f4" vertical={false} />;

/* ---------------- Overview ---------------- */
export function Overview() {
  const s = useGet("/api/summary"); const [yr, setYr] = useState(null);
  if (!s.data) return <Loading s={s} />;
  const d = s.data, k = d.kpi, Y = yr || d.years[d.years.length - 1], mx = d.mix[Y];
  const rows = d.years.map((y, i) => ({ y, Income: d.income[i], Expense: d.expense[i], Surplus: d.surplus[i], Salaries: d.salary_pct[i], "Other costs": d.other_pct[i], "Surplus %": d.surplus_pct[i] }));
  return (
    <Page title="Financial Overview" sub="A one-page picture of income, spending and surplus.">
      <Note>{d.headline}</Note>
      {d.note && <Note kind="warn">{d.note}</Note>}
      <Cards n={5}>
        <Card label="Total income" value={cr(k.income)} delta={k.income_yoy} />
        <Card label="Total expense" value={cr(k.expense)} delta={k.expense_yoy} goodUp={false} />
        <Card label="Surplus" value={cr(k.surplus)} delta={k.surplus_yoy} />
        <Card label="Fee dependence" value={`${k.fee_share.toFixed(0)}%`} delta={k.fee_share_chg} goodUp={false} unit=" pts" />
        <Card label="Salary load" value={`${k.salary_share.toFixed(0)}%`} delta={k.salary_share_chg} goodUp={false} unit=" pts" />
      </Cards>
      <div className="two">
        <section><h3>Income vs expense (₹ Crore)</h3>
          <Chart><ComposedChart data={rows}>{Grid}<XAxis dataKey="y" {...axis} /><YAxis {...axis} /><Tooltip />{Leg}
            <Bar dataKey="Income" fill={BLUE} radius={[4, 4, 0, 0]} /><Bar dataKey="Expense" fill={GREY} radius={[4, 4, 0, 0]} />
            <Line dataKey="Surplus" stroke={BLACK} strokeWidth={3} dot={{ r: 4 }} /></ComposedChart></Chart></section>
        <section><h3>Where each ₹100 of income goes</h3>
          <Chart><BarChart data={rows}>{Grid}<XAxis dataKey="y" {...axis} /><YAxis {...axis} unit="%" /><Tooltip formatter={(v) => `${v}%`} />{Leg}
            <Bar dataKey="Salaries" stackId="a" fill={DARK} /><Bar dataKey="Other costs" stackId="a" fill={LIGHT} /><Bar dataKey="Surplus %" name="Surplus" stackId="a" fill={GREY} /></BarChart></Chart></section>
      </div>
      <div className="controls"><b>Look at year:</b><div className="chips">{d.years.map((y) => <button key={y} className={`chip ${y === Y ? "on" : ""}`} onClick={() => setYr(y)}>{y}</button>)}</div></div>
      <div className="two even">
        {[["Income sources", mx.income], ["Spending areas", mx.expense]].map(([t, m]) => (
          <section key={t}><h3>{t} · {Y}</h3>
            <Chart h={300}><PieChart><Pie data={m} dataKey="value" nameKey="name" innerRadius={60} outerRadius={105} paddingAngle={1}>{m.map((_, i) => <Cell key={i} fill={PALETTE[i % PALETTE.length]} />)}</Pie>
              <Tooltip formatter={(v) => cr(v, 2)} /><Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: 12 }} /></PieChart></Chart></section>))}
      </div>
      <h3>Year-by-year summary</h3>
      <Table cols={[{ k: "y", h: "Year" }, { k: "income", h: "Income (₹ Cr)", num: 1 }, { k: "expense", h: "Expense (₹ Cr)", num: 1 }, { k: "surplus", h: "Surplus (₹ Cr)", num: 1 }, { k: "margin", h: "Margin %", num: 1 }, { k: "fee", h: "Fee share %", num: 1 }, { k: "salary", h: "Salary share %", num: 1 }, { k: "growth", h: "Income growth %", num: 1, f: (v) => (v == null ? "–" : v) }]} rows={d.ratios} />
      <h3>Health check</h3>
      <Cards n={4}>{d.health.map((h) => <div key={h.title} className={`note ${h.level}`}><b>{h.title}: {h.value}</b><br />{h.text}</div>)}</Cards>
      <p className="sub">Surplus = income − expense as per the Income & Expenditure statement. Data: ABCIT audited statements (anonymised), FY2020-21 to FY2024-25.</p>
    </Page>
  );
}

/* ---------------- Forecast ---------------- */
const SERIES = [["income", "Total income"], ["expense", "Total expense"], ["fee", "Tuition & fees"], ["salary", "Salaries"]];
export function Forecast() {
  const [keys, setKeys] = useState(["income", "expense"]); const [years, setYears] = useState(3); const [method, setMethod] = useState("linear");
  const s = useGet(`/api/forecast?series=${keys.join(",") || "income"}&years=${years}&method=${method}`);
  const toggle = (k) => setKeys((x) => x.includes(k) ? x.filter((v) => v !== k) : [...x, k]);
  let body = <Loading s={s} />;
  if (s.data) {
    const d = s.data, all = [...d.years, ...d.future], n = d.years.length;
    const rows = all.map((y, i) => {
      const r = { y };
      d.series.forEach((x) => {
        if (i < n) r[`${x.key}_a`] = x.actual[i];
        if (i === n - 1) r[`${x.key}_f`] = x.actual[i];
        if (i >= n) { r[`${x.key}_f`] = x.mean[i - n]; r[`${x.key}_b`] = [x.lo[i - n], x.hi[i - n]]; }
      });
      return r;
    });
    const tbl = d.series.flatMap((x) => d.future.map((y, i) => ({ item: x.name, y, mean: x.mean[i], lo: x.lo[i], hi: x.hi[i] })));
    const csv = () => { const t = "Item,Year,Forecast,Lower 95%,Upper 95%\n" + tbl.map((r) => [r.item, r.y, r.mean, r.lo, r.hi].join(",")).join("\n"); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([t], { type: "text/csv" })); a.download = "forecast.csv"; a.click(); };
    body = (<>
      {d.note && <Note kind="warn">{d.note}</Note>}
      <Note>{d.series.map((x) => <div key={x.key}><b>{x.name}</b> in FY {d.future[d.future.length - 1]}: about <b>{cr(x.mean[x.mean.length - 1])}</b> (likely between {cr(x.lo[x.lo.length - 1])} and {cr(x.hi[x.hi.length - 1])})</div>)}</Note>
      <Chart h={400}><ComposedChart data={rows}>{Grid}<XAxis dataKey="y" {...axis} /><YAxis {...axis} /><Tooltip formatter={(v) => Array.isArray(v) ? `${v[0]} to ${v[1]}` : v} />{Leg}
        {d.series.map((x, i) => { const c = PALETTE[i * 2 % PALETTE.length]; return [
          <Area key={x.key + "b"} dataKey={`${x.key}_b`} stroke="none" fill={c} fillOpacity={0.15} legendType="none" name={`${x.name} range`} />,
          <Line key={x.key + "a"} dataKey={`${x.key}_a`} name={`${x.name} (actual)`} stroke={c} strokeWidth={3} dot={{ r: 3 }} />,
          <Line key={x.key + "f"} dataKey={`${x.key}_f`} name={`${x.name} (forecast)`} stroke={c} strokeWidth={2} strokeDasharray="6 4" dot={{ r: 3 }} />]; })}
      </ComposedChart></Chart>
      <Table cols={[{ k: "item", h: "Item" }, { k: "y", h: "Year" }, { k: "mean", h: "Forecast (₹ Cr)", num: 1 }, { k: "lo", h: "Lower 95%", num: 1 }, { k: "hi", h: "Upper 95%", num: 1 }]} rows={tbl} />
      <button className="btn secondary" onClick={csv}>Download forecast (CSV)</button>
      <p className="sub">Built on a small number of yearly records, so ranges are wide. Every monthly upload makes the model better.</p>
    </>);
  }
  return (
    <Page title="AI Forecast" sub="Where income and expenses are heading, with a 95% confidence range.">
      <div className="controls">
        <div className="chips">{SERIES.map(([k, n]) => <button key={k} className={`chip ${keys.includes(k) ? "on" : ""}`} onClick={() => toggle(k)}>{n}</button>)}</div>
        <label>Years ahead <select value={years} onChange={(e) => setYears(+e.target.value)}>{[2, 3, 4, 5].map((y) => <option key={y}>{y}</option>)}</select></label>
        <label>Method <select value={method} onChange={(e) => setMethod(e.target.value)}><option value="linear">Linear trend</option><option value="log">Steady % growth</option></select></label>
      </div>
      {body}
    </Page>
  );
}

/* ---------------- Simulator ---------------- */
const PRE = { "Business as usual": [5, 6, 5, 5], "Raise fees 10%": [10, 6, 5, 5], "Big salary revision (15%)": [5, 15, 5, 5], "Cost control": [5, 3, 5, 0] };
const EVT = { "No event": [1, 0, 0, 1], "Pandemic / campus closure": [1, 40, 5, 2], "Admissions crash": [1, 20, 0, 3], "Fee regulation cap": [1, 10, 0, 5], "Cost surge (new compliance)": [1, 0, -15, 2] };
export function Simulator() {
  const [p, setP] = useState({ years: 3, g_fee: 5, g_sal: 6, g_oi: 5, g_oc: 5, e_year: 1, e_drop: 0, e_save: 0, e_rec: 1, target: 10 });
  const [res, setRes] = useState(null); const [err, setErr] = useState(null);
  const set = (o) => setP((x) => ({ ...x, ...o }));
  useEffect(() => { const t = setTimeout(() => post("/api/simulate", p).then((r) => { setRes(r); setErr(null); }).catch((e) => setErr(e.message)), 200); return () => clearTimeout(t); }, [p]);
  const r = res;
  const rows = r && [{ y: r.base_year, a: r.base_surplus, b: r.base_surplus }, ...r.years.map((y, i) => ({ y, a: r.surplus_no_event[i], b: r.surplus[i], t: r.trend_surplus[i] }))];
  return (
    <Page title="What-if Simulator" sub="Test a decision, or an unexpected event like a closure, and see the effect on income, expenses and surplus.">
      <h3>1 · Normal yearly growth</h3>
      <select className="full" onChange={(e) => { const v = PRE[e.target.value]; set({ g_fee: v[0], g_sal: v[1], g_oi: v[2], g_oc: v[3] }); }} defaultValue="Business as usual">{Object.keys(PRE).map((k) => <option key={k}>{k}</option>)}</select>
      <Cards n={4}>
        <Slider label="Fee growth / yr " value={p.g_fee} min={-20} max={30} suffix="%" onChange={(v) => set({ g_fee: v })} />
        <Slider label="Salary growth / yr " value={p.g_sal} min={-10} max={30} suffix="%" onChange={(v) => set({ g_sal: v })} />
        <Slider label="Other income growth " value={p.g_oi} min={-20} max={30} suffix="%" onChange={(v) => set({ g_oi: v })} />
        <Slider label="Other cost growth " value={p.g_oc} min={-20} max={30} suffix="%" onChange={(v) => set({ g_oc: v })} />
      </Cards>
      <h3>2 · One-time event (optional)</h3>
      <Note>For shocks like COVID: fee income drops sharply for a while, salaries and fixed costs continue, then income recovers step by step.</Note>
      <select className="full" onChange={(e) => { const v = EVT[e.target.value]; set({ e_year: Math.min(v[0], p.years), e_drop: v[1], e_save: v[2], e_rec: v[3] }); }} defaultValue="No event">{Object.keys(EVT).map((k) => <option key={k}>{k}</option>)}</select>
      <Cards n={4}>
        <Slider label="Year it hits " value={p.e_year} min={1} max={p.years} onChange={(v) => set({ e_year: v })} />
        <Slider label="Income lost " value={p.e_drop} min={0} max={100} suffix="%" onChange={(v) => set({ e_drop: v })} />
        <Slider label="Cost savings " value={p.e_save} min={-30} max={50} suffix="%" onChange={(v) => set({ e_save: v })} />
        <Slider label="Years to recover " value={p.e_rec} min={1} max={5} onChange={(v) => set({ e_rec: v })} />
      </Cards>
      <label className="inline">Years to simulate <select value={p.years} onChange={(e) => { const y = +e.target.value; set({ years: y, e_year: Math.min(p.e_year, y) }); }}>{[2, 3, 4, 5].map((y) => <option key={y}>{y}</option>)}</select></label>
      <h3>Result</h3>
      {err && <Note kind="bad">{err}</Note>}
      {r && (<>
        <Cards n={4}>
          <Card label={`Income in ${r.years[r.years.length - 1]}`} value={cr(r.income[r.income.length - 1])} delta={r.income_change} unit="% vs today" />
          <Card label="Surplus lost to event" value={cr(r.lost)} />
          <Card label={`Lowest surplus (${r.lowest.year})`} value={cr(r.lowest.value)} />
          <Card label="Peak salary load" value={`${Math.max(...r.salary_load).toFixed(0)}%`} />
        </Cards>
        <h3>Yearly surplus (₹ Crore)</h3>
        <Chart><ComposedChart data={rows}>{Grid}<XAxis dataKey="y" {...axis} /><YAxis {...axis} /><Tooltip />{Leg}
          <Bar dataKey="a" name="Without event" fill={GREY} radius={[4, 4, 0, 0]} /><Bar dataKey="b" name="With event" fill={BLUE} radius={[4, 4, 0, 0]} />
          <Line dataKey="t" name="Trend forecast" stroke={BLACK} strokeDasharray="6 4" strokeWidth={2} dot={{ r: 3 }} /></ComposedChart></Chart>
        <Note kind={r.verdict.level}>{r.verdict.level === "bad" ? "⚠ " : r.verdict.level === "warn" ? "⚠ " : "✓ "}{r.verdict.text}</Note>
        <Table cols={[{ k: "y", h: "Year" }, { k: "inc", h: "Income (₹ Cr)", num: 1 }, { k: "exp", h: "Expense (₹ Cr)", num: 1 }, { k: "sur", h: "Surplus (₹ Cr)", num: 1 }, { k: "load", h: "Salary load %", num: 1 }]}
          rows={r.years.map((y, i) => ({ y, inc: r.income[i], exp: r.expense[i], sur: r.surplus[i], load: r.salary_load[i] }))} />
        <div className="note"><b>How much fee growth do we need?</b>
          <Slider label="Target surplus margin " value={p.target} min={0} max={40} suffix="%" onChange={(v) => set({ target: v })} />
          {r.needed_fee_growth == null ? "Not reachable with fee growth alone. Reduce cost growth." : <>Fees must grow about <b>{r.needed_fee_growth.toFixed(1)}% per year</b> to keep a {p.target}% margin by {r.years[r.years.length - 1]}.</>}</div>
      </>)}
    </Page>
  );
}

/* ---------------- Audit ---------------- */
export function Audit() {
  const [thr, setThr] = useState(75); const [mat, setMat] = useState(0.2);
  const s = useGet(`/api/audit?threshold=${thr}&min_size=${mat}`, 150); const d = s.data;
  return (
    <Page title="Audit Analytics" sub="Spots items that jumped or fell sharply compared with last year, and checks that the accounts add up.">
      <Note><b>How to read this:</b> every item (for example Tuition Fees or Salaries) is compared with the same item last year. If it changed by more than the % you choose, it is listed so management can ask “why did this change?”</Note>
      <Cards n={2}>
        <Slider label="Show items that changed by more than " value={thr} min={25} max={300} step={5} suffix="%" onChange={setThr} />
        <Slider label="Hide items below (% of income) " value={mat} min={0} max={2} step={0.1} suffix="%" onChange={setMat} />
      </Cards>
      {!d ? <Loading s={s} /> : (<>
        <Cards n={3}><Card label="Items flagged" value={d.flags.length} /><Card label="High priority" value={d.high} /><Card label="Year pairs compared" value={d.pairs} /></Cards>
        <h3>Items that changed sharply</h3>
        <p className="sub">High priority = changed by 150% or more, or the item is 2% or more of total income.</p>
        {d.flags.length ? <Table cols={[{ k: "year", h: "Year" }, { k: "type", h: "Type" }, { k: "item", h: "Item" }, { k: "prev", h: "Last year (₹ Cr)", num: 1 }, { k: "curr", h: "This year (₹ Cr)", num: 1 }, { k: "change", h: "Change", num: 1, f: (v) => `${v > 0 ? "+" : ""}${v.toFixed(0)}%` }, { k: "priority", h: "Priority", f: (v) => <span className={`tag ${v}`}>{v}</span> }]} rows={d.flags} /> : <Note kind="ok">No unusual items at these settings. Try lowering the percentage.</Note>}
        <h3>Do the accounts add up?</h3>
        <p className="sub">Adds up every item and compares with the total printed in the statement. ✓ means no calculation error.</p>
        <Table cols={[{ k: "year", h: "Year" }, { k: "side", h: "Side" }, { k: "sum", h: "Sum of items (₹ Cr)", num: 1 }, { k: "total", h: "Printed total (₹ Cr)", num: 1 }, { k: "ok", h: "Status", f: (v) => (v ? "✓ Matches" : "⚠ Mismatch") }]} rows={d.checks} />
      </>)}
    </Page>
  );
}

/* ---------------- Monthly trend ---------------- */
export function Monthly() {
  const s = useGet("/api/monthly");
  if (!s.data) return <Loading s={s} />;
  const d = s.data;
  return (
    <Page title="Monthly Trend" sub="Month-by-month income and expense from the Accounts section's uploads.">
      {!d.rows.length ? <Note kind="warn">No monthly data yet. The Accounts section can add it from “Upload Monthly Data”.</Note> : (<>
        {d.forecast && <Note>Next 3 months (trend): income about <b>{cr(d.forecast.income, 2)}</b> per month (range {cr(d.forecast.lo, 2)} to {cr(d.forecast.hi, 2)}), expense about <b>{cr(d.forecast.expense, 2)}</b> per month.</Note>}
        <Chart h={360}><ComposedChart data={d.rows}>{Grid}<XAxis dataKey="label" {...axis} /><YAxis {...axis} /><Tooltip />{Leg}
          <Bar dataKey="income" name="Income" fill={BLUE} radius={[4, 4, 0, 0]} /><Bar dataKey="expense" name="Expense" fill={GREY} radius={[4, 4, 0, 0]} />
          <Line dataKey="surplus" name="Surplus" stroke={BLACK} strokeWidth={3} dot={{ r: 4 }} /></ComposedChart></Chart>
        <Table cols={[{ k: "label", h: "Month" }, { k: "income", h: "Income (₹ Cr)", num: 1 }, { k: "expense", h: "Expense (₹ Cr)", num: 1 }, { k: "surplus", h: "Surplus (₹ Cr)", num: 1 }]} rows={d.rows} />
      </>)}
    </Page>
  );
}
