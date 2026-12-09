import { useEffect, useState } from "react";
import { get } from "./api";

export const BLUE = "#1d4ed8", BLACK = "#111827", GREY = "#9ca3af", LIGHT = "#93c5fd", DARK = "#1e3a8a";
export const PALETTE = [BLUE, BLACK, "#60a5fa", GREY, DARK, "#bfdbfe", "#6b7280"];
export const cr = (v, d = 1) => (v == null ? "–" : `₹${Number(v).toFixed(d)} Cr`);

export function useGet(path, delay = 0) {
  const [s, set] = useState({ data: null, err: null, loading: true });
  useEffect(() => {
    let live = true;
    set((x) => ({ ...x, loading: true, err: null }));
    const t = setTimeout(() => {
      get(path).then((data) => live && set({ data, err: null, loading: false }))
        .catch((e) => live && set({ data: null, err: e.message, loading: false }));
    }, delay);
    return () => { live = false; clearTimeout(t); };
  }, [path]);
  return s;
}

export const Page = ({ title, sub, children }) => (
  <div>
    <h1>{title}</h1>
    {sub && <p className="sub">{sub}</p>}
    {children}
  </div>
);
export const Note = ({ kind = "", children }) => <div className={`note ${kind}`}>{children}</div>;
export const Loading = ({ s }) => s.err ? <Note kind="bad">{s.err}</Note> : <p className="sub">Loading…</p>;

export function Card({ label, value, delta, goodUp = true, unit = "% vs last year" }) {
  let d = null;
  if (delta != null) {
    const cls = Math.abs(delta) < 0.05 ? "flat" : (delta > 0) === goodUp ? "up" : "down";
    d = <div className={`delta ${cls}`}>{delta > 0 ? "▲" : "▼"} {Math.abs(delta).toFixed(1)}{unit}</div>;
  }
  return <div className="card"><div className="label">{label}</div><div className="value">{value}</div>{d}</div>;
}
export const Cards = ({ children, n = 4 }) => <div className="grid" style={{ "--n": n }}>{children}</div>;

export function Slider({ label, value, min, max, step = 1, onChange, suffix = "" }) {
  return (
    <label className="slider">
      <span>{label}<b>{value}{suffix}</b></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

export function Table({ cols, rows, onRow, active }) {
  return (
    <div className="tablewrap"><table>
      <thead><tr>{cols.map((c) => <th key={c.k} className={c.num ? "num" : ""}>{c.h}</th>)}</tr></thead>
      <tbody>{rows.map((r, i) => <tr key={i} className={onRow ? (active && active(r) ? "click active" : "click") : ""} onClick={onRow ? () => onRow(r) : undefined}>{cols.map((c) => <td key={c.k} className={c.num ? "num" : ""}>{c.f ? c.f(r[c.k], r) : r[c.k]}</td>)}</tr>)}</tbody>
    </table></div>
  );
}
