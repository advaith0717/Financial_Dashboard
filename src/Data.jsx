import { useState } from "react";
import { upload, del, templateUrl, sampleUrl } from "./api";
import { cr, useGet, Page, Note, Loading, Card, Cards, Table } from "./ui";

const LogTable = ({ k }) => {
  const s = useGet("/api/uploads?" + k);
  if (!s.data) return null;
  return (<><h3>Upload history</h3>{s.data.length ? <Table cols={[{ k: "Uploaded", h: "When" }, { k: "By", h: "By" }, { k: "Period", h: "Period" }, { k: "Rows", h: "Rows", num: 1 }]} rows={s.data} /> : <p className="sub">No uploads yet.</p>}</>);
};

function Steps({ n }) {
  return <div className="steps">{["Choose file", "Review", "Confirm"].map((t, i) => <div key={t} className={i < n ? "done" : i === n ? "now" : ""}><span>{i + 1}</span>{t}</div>)}</div>;
}

export function UploadMonthly() {
  const [file, setFile] = useState(null), [pv, setPv] = useState(null), [err, setErr] = useState(null), [ok, setOk] = useState(null), [busy, setBusy] = useState(false), [k, setK] = useState(0);
  const pick = async (f) => {
    setFile(f); setPv(null); setOk(null); setErr(null); if (!f) return; setBusy(true);
    try { setPv(await upload("/api/upload/monthly", f, false)); } catch (e) { setErr(e.message); } setBusy(false);
  };
  const sample = async () => pick(new File([await (await fetch(sampleUrl)).text()], "sample_monthly_upload.csv"));
  const confirm = async () => {
    setBusy(true);
    try { const r = await upload("/api/upload/monthly", file, true); setOk(`Saved ${r.rows} rows for ${r.months.join(", ")}. Forecasts now include this data.`); setPv(null); setFile(null); setK(k + 1); } catch (e) { setErr(e.message); } setBusy(false);
  };
  return (
    <Page title="Upload Monthly Data" sub="Upload this month's income and expenditure. It is checked and cleaned automatically, then used in the dashboard and forecasts.">
      <Steps n={ok ? 3 : pv ? 2 : file ? 1 : 0} />
      <div className="panel">
        <p><b>Step 1.</b> Use our template so the columns are right.</p>
        <a className="btn secondary" href={templateUrl} download="monthly_template.csv">Download blank template</a> <button className="btn secondary" onClick={sample}>Try with sample data</button>
        <p><b>Step 2.</b> Choose your filled CSV file.</p>
        <label className="drop"><input type="file" accept=".csv" onChange={(e) => pick(e.target.files[0])} />{file ? `Selected: ${file.name}` : "Click here to choose a CSV file"}</label>
      </div>
      {busy && <p className="sub">Checking file…</p>}
      {err && <Note kind="bad">{err}</Note>}
      {ok && <Note kind="ok">✓ {ok}</Note>}
      {pv && (<>
        <h3>Review</h3>
        <Note>{pv.report.map((r, i) => <div key={i}>• {r}</div>)}</Note>
        <Cards n={3}><Card label="Income in file" value={cr(pv.income, 2)} /><Card label="Expense in file" value={cr(pv.expense, 2)} /><Card label="Months" value={pv.months.join(", ")} /></Cards>
        <Table cols={[{ k: "FY", h: "Year" }, { k: "Month", h: "Month" }, { k: "Side", h: "Side" }, { k: "Standard_Head", h: "Item" }, { k: "Amount", h: "Amount (₹)", num: 1, f: (v) => v.toLocaleString("en-IN") }]} rows={pv.preview} />
        <p className="sub">Showing the first 40 rows.</p>
        <button className="btn" onClick={confirm} disabled={busy || !pv.rows}>Confirm and add to dashboard</button>
      </>)}
      <LogTable k={k} />
    </Page>
  );
}

export function System() {
  const [k, setK] = useState(0); const s = useGet("/api/system?" + k); const [msg, setMsg] = useState(null);
  if (!s.data) return <Loading s={s} />;
  const d = s.data, cols = [{ k: "item", h: "Item" }, ...d.years.map((y) => ({ k: y, h: y, num: 1 }))];
  return (
    <Page title="Data & Reset" sub="Everything stored in this browser, and a reset button.">
      <Cards n={4}><Card label="Storage" value={d.storage} /><Card label="Yearly records" value={d.years.length} /><Card label="Monthly rows" value={d.monthly_rows} /><Card label="Months uploaded" value={d.months} /></Cards>
      <h3>Income by year (₹ Cr)</h3><Table cols={cols} rows={d.income} />
      <h3>Expenditure by year (₹ Cr)</h3><Table cols={cols} rows={d.expense} />
      <h3>Reset</h3>
      {msg && <Note kind="ok">{msg}</Note>}
      <button className="btn danger" onClick={async () => { if (window.confirm("Delete all monthly uploads? This cannot be undone.")) { await del("/api/monthly"); setMsg("All monthly uploads deleted."); setK(k + 1); } }}>Delete all monthly uploads</button>
    </Page>
  );
}
