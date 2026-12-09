import { useState } from "react";
import { Overview, Forecast, Simulator, Audit, Monthly } from "./Dashboard";
import { Explore, Assets, Advances } from "./Analysis";
import { UploadMonthly, System } from "./Data";

const GROUPS = [
  ["Analytics", { Overview, "Explore Data": Explore, "Audit Analytics": Audit }],
  ["Planning", { "AI Forecast": Forecast, "What-if Simulator": Simulator }],
  ["Balance sheet", { "Assets & Depreciation": Assets, Advances }],
  ["Monthly data", { "Monthly Trend": Monthly, "Upload Monthly Data": UploadMonthly, "Data & Reset": System }],
];
const ALL = Object.assign({}, ...GROUPS.map((g) => g[1]));

export default function App() {
  const [page, setPage] = useState("Overview"); const [open, setOpen] = useState(false);
  const View = ALL[page];
  return (
    <div className="shell">
      <aside className={open ? "open" : ""}>
        <div className="brand">Finance Dashboard</div>
        <nav>{GROUPS.map(([g, items]) => <div key={g}><div className="navlabel">{g}</div>{Object.keys(items).map((n) => <button key={n} className={n === page ? "on" : ""} onClick={() => { setPage(n); setOpen(false); window.scrollTo(0, 0); }}>{n}</button>)}</div>)}</nav>
        <div className="foot">Financial planning &amp; forecasting for higher education institutions</div>
      </aside>
      <main>
        <button className="menu" onClick={() => setOpen(!open)}>☰ Menu</button>
        <View key={page} />
      </main>
    </div>
  );
}
