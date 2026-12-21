import { useState } from "react";
import {
  QrCode,
  Wallet,
  Layers,
  Search,
  ArrowRight,
  Inbox,
  Trash2,
  SlidersHorizontal,
} from "lucide-react";
import { networkOf } from "./payment.js";
export function Metrics({ data }) {
  const active = new Set(data.profiles.map(networkOf)).size;
  return (
    <div className="stats">
      {[
        ["Saved QR codes", data.history.length, QrCode],
        ["Saved accounts", data.profiles.length, Wallet],
        ["Networks in use", active + " / 3", Layers],
      ].map(([title, value, Icon]) => (
        <section key={title}>
          <span>
            <Icon />
          </span>
          <div>
            <small>{title}</small>
            <b>{value}</b>
          </div>
        </section>
      ))}
    </div>
  );
}
export function Ledger({ data, go, compact = false, onDelete }) {
  const [search, filter] = useState(""),
    [network, setNetwork] = useState("");
  const byId = new Map(data.profiles.map((p) => [p.id, p]));
  const rows = data.history.filter((x) => {
    const p = byId.get(x.profile);
    return (
      p &&
      (!network || networkOf(p) === network) &&
      [x.remarks, x.bill, x.amount, p.name, networkOf(p)]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase())
    );
  });
  return (
    <section className="ledger panel">
      <div className="between">
        {compact ? (
          <>
            <h2>Recent QR codes</h2>
            <button className="link" onClick={() => go("history")}>
              View history <ArrowRight />
            </button>
          </>
        ) : (
          <>
            <label className="search">
              <Search />
              <input
                type="search"
                aria-label="Search history"
                placeholder="Account, reference or remarks"
                value={search}
                onChange={(e) => filter(e.target.value)}
              />
            </label>
            <label>
              <SlidersHorizontal />
              <select
                aria-label="Filter network"
                value={network}
                onChange={(e) => setNetwork(e.target.value)}
              >
                <option value="">All networks</option>
                {["Fonepay", "NepalPay", "Personal"].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          </>
        )}
      </div>
      {!compact && onDelete && <button className="btn secondary" disabled={!rows.length} onClick={() => onDelete(rows)}>Clear matching history</button>}
      <table>
        <thead>
          <tr>
            {["Account", "Network", "Remarks", "Reference", "Amount (NPR)"].map(
              (x) => (
                <th key={x}>{x}</th>
              ),
            )}
            {!compact && onDelete && <th>Action</th>}
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, compact ? 4 : 100).map((x) => {
            const p = byId.get(x.profile);
            return (
              <tr key={x.bill} className="history-item">
                <td>{p.name}</td>
                <td>
                  <span className="tag">{networkOf(p)}</span>
                </td>
                <td>{x.remarks}</td>
                <td>{x.bill}</td>
                <td>{x.amount}</td>
                {!compact && onDelete && <td><button className="link" aria-label="Delete QR record" onClick={() => onDelete([x])}><Trash2 /></button></td>}
              </tr>
            );
          })}
        </tbody>
      </table>
      {!rows.length && (
        <div className="quiet">
          <Inbox />
          {data.history.length
            ? "No matching QR codes"
            : "Your generated QR codes will appear here."}
        </div>
      )}
      {!compact && (
        <p className="caption">
          Showing {rows.length} of {data.history.length} saved QR records.
          History stores the last 100 QR codes and does not confirm payment.
        </p>
      )}
    </section>
  );
}
