import React from "react";
import { money, round, sum } from "../packages/aartha-core/src/domain.js";
import {
  activeBookings,
  bookingBalance,
  leadFunnel,
  leadStages,
  monthlyBookingsSeries,
  periodStats,
  projectPositions,
  validPayments,
} from "./model.js";

export const rangeLabel = (range) =>
  range?.preset === "quarter"
    ? "Last 3 months"
    : range?.preset === "half"
      ? "Last 6 months"
      : range?.preset === "range"
        ? `${range.from} to ${range.to}`
        : "This month";

function RankRow({ label, detail, value, share, color }) {
  return (
    <div className="rank-row">
      <div className="rank-main">
        <b>{label}</b>
        <small>{detail}</small>
      </div>
      <div className="rank-track" aria-hidden="true">
        <i style={{ width: `${Math.max(2, Math.min(100, share || 0))}%`, background: color || undefined }} />
      </div>
      <div className="rank-amount">
        {money(value)}
        <small>{Math.round(share || 0)}%</small>
      </div>
    </div>
  );
}

export function Reports({ d = {}, range }) {
  const stats = periodStats(d, range),
    positions = projectPositions(d),
    active = activeBookings(d),
    bookedValue = sum(active, (b) => b.value),
    collected = sum(validPayments(d), (p) => p.amount),
    outstanding = sum(active, (b) => bookingBalance(b)),
    payments = validPayments(d).filter((p) => p.date >= range.from && p.date <= range.to),
    expenses = (d.Expenses || []).filter((e) => e.date >= range.from && e.date <= range.to),
    purchases = (d.Purchase || []).filter((p) => p.date >= range.from && p.date <= range.to),
    netCash = round(stats.collections - stats.expenses - stats.purchases),
    modeTotals = Object.entries(
      payments.reduce((acc, p) => {
        acc[p.mode] = (acc[p.mode] || 0) + p.amount;
        return acc;
      }, {}),
    ).sort((a, b) => b[1] - a[1]),
    categoryTotals = Object.entries(
      expenses.reduce((acc, e) => {
        acc[e.category] = (acc[e.category] || 0) + e.amount;
        return acc;
      }, {}),
    ).sort((a, b) => b[1] - a[1]),
    funnel = leadFunnel(d.Leads || []),
    series = monthlyBookingsSeries(d, range.to),
    stock = d.Stock || [],
    stockValue = sum(stock, (s) => s.qty * s.cost),
    construction = d.Construction || [],
    selectedMonths = new Set(series.filter((m) => m.key >= range.from.slice(0, 7) && m.key <= range.to.slice(0, 7)).map((m) => m.key));

  const statement = [
    ["Booking value in period", stats.bookedValue],
    ["Collections in period", stats.collections],
    ["Material purchases in period", -stats.purchases],
    ["Business expenses in period", -stats.expenses],
    ["Registration cost in period", -stats.registrationCost],
    ["Net cash flow in period", netCash],
    ["Outstanding on active bookings", outstanding],
  ];

  function exportCsv() {
    const escape = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
    const rows = [
      ["Metric", "Amount"],
      ...statement,
      [],
      ["Project", "Type", "Status", "Progress %", "Units", "Available", "Booked", "Sold", "Handed over", "Booked value", "Collected", "Outstanding"],
      ...positions.map((p) => [p.name, p.type, p.status, p.progress, p.units, p.available, p.booked, p.sold, p.handedOver, p.bookedValue, p.collected, p.outstanding]),
      [],
      ["Month", "Bookings value", "Collections"],
      ...series.map((m) => [m.key, m.bookings, m.collected]),
    ];
    const csv = rows.map((row) => row.map(escape).join(",")).join("\r\n"),
      url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })),
      a = document.createElement("a");
    a.href = url;
    a.download = "realty-reports.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="reports-page">
      <div className="info-strip report-actions-strip">
        <span>
          Showing {rangeLabel(range)} · {range.from} to {range.to}. Collections, expenses, purchases and registrations follow their dates. Project portfolio values and outstanding dues are current balances.
        </span>
        <div className="register-tools">
          <button className="btn sm" type="button" onClick={exportCsv}>
            Export report CSV
          </button>
          <button className="btn sm" type="button" onClick={() => window.print()}>
            Print
          </button>
        </div>
      </div>
      <section className="card panel report-panel">
        <div className="panel-head">
          <div>
            <h3>Sales &amp; collections summary</h3>
            <p>
              {range.from} to {range.to} · {rangeLabel(range)}
            </p>
          </div>
          <span className={"pill" + (netCash < 0 ? " unpaid" : "")}>Net cash {money(netCash)}</span>
        </div>
        <div className="report-metrics">
          <div className="report-metric accent">
            <span>Collections in period</span>
            <b>{money(stats.collections)}</b>
            <small>{payments.length} receipt{payments.length === 1 ? "" : "s"}</small>
          </div>
          <div className="report-metric">
            <span>Bookings in period</span>
            <b>{money(stats.bookedValue)}</b>
            <small>{stats.bookings} booking{stats.bookings === 1 ? "" : "s"}</small>
          </div>
          <div className="report-metric">
            <span>Outstanding now</span>
            <b>{money(outstanding)}</b>
            <small>On {active.length} active booking{active.length === 1 ? "" : "s"} · {bookedValue ? Math.round((100 * collected) / bookedValue) : 0}% collected</small>
          </div>
          <div className={"report-metric " + (netCash < 0 ? "bad" : "good")}>
            <span>Net cash flow</span>
            <b>{money(netCash)}</b>
            <small>Collections less purchases and expenses</small>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table report-table">
            <tbody>
              {statement.map(([label, value], index) => (
                <tr key={label} className={index === 5 || index === 6 ? `total ${value < 0 ? "neg" : ""}` : ""}>
                  <td>{label}</td>
                  <td>
                    {value < 0 ? "−" : ""}
                    {money(Math.abs(value))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="report-note">Expenses are counted from the expense register dates. Material purchases use purchase order totals in the period; receipt-level extras are included when received.</p>
      </section>
      <section className="card panel report-panel">
        <div className="panel-head">
          <div>
            <h3>Project performance</h3>
            <p>Current inventory, agreement value, collections and site progress</p>
          </div>
          <span className="pill">{positions.length} project{positions.length === 1 ? "" : "s"}</span>
        </div>
        {positions.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Project</th>
                  <th>Type</th>
                  <th>Progress</th>
                  <th>Units</th>
                  <th>Available</th>
                  <th>Booked / sold</th>
                  <th>Booked value</th>
                  <th>Collected</th>
                  <th>Outstanding</th>
                </tr>
              </thead>
              <tbody>
                {positions.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {p.name} <small>{p.code}</small>
                    </td>
                    <td>{p.type}</td>
                    <td>{p.progress}%</td>
                    <td>{p.units}</td>
                    <td>{p.available}</td>
                    <td>{p.booked + p.sold}</td>
                    <td>{money(p.bookedValue)}</td>
                    <td>{money(p.collected)}</td>
                    <td>{money(p.outstanding)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">Add projects and units to see project performance.</p>
        )}
      </section>
      <div className="insight-grid">
        <section className="card panel">
          <div className="panel-head">
            <div>
              <h3>Collections by mode</h3>
              <p>{rangeLabel(range)} · {payments.length} receipt{payments.length === 1 ? "" : "s"}</p>
            </div>
            <span className="pill">{money(stats.collections)}</span>
          </div>
          {modeTotals.length ? (
            <div className="rank-list">
              {modeTotals.map(([mode, amount]) => (
                <RankRow key={mode} label={mode} detail="Receipts in selected period" value={amount} share={stats.collections ? (100 * amount) / stats.collections : 0} color="linear-gradient(90deg,#7bc6be,#129987)" />
              ))}
            </div>
          ) : (
            <p className="empty">No collections recorded in this period.</p>
          )}
        </section>
        <section className="card panel">
          <div className="panel-head">
            <div>
              <h3>Expenses by category</h3>
              <p>{rangeLabel(range)} · {expenses.length} expense{expenses.length === 1 ? "" : "s"}</p>
            </div>
            <span className="pill">{money(stats.expenses)}</span>
          </div>
          {categoryTotals.length ? (
            <div className="rank-list">
              {categoryTotals.map(([category, amount]) => (
                <RankRow key={category} label={category} detail="Business expense category" value={amount} share={stats.expenses ? (100 * amount) / stats.expenses : 0} color="linear-gradient(90deg,#f8c27b,#e98930)" />
              ))}
            </div>
          ) : (
            <p className="empty">No expenses recorded in this period.</p>
          )}
        </section>
      </div>
      <div className="dashboard-grid">
        <section className="card panel">
          <div className="panel-head">
            <div>
              <h3>Booking value &amp; collections · month by month</h3>
              <p>Last 6 months through {range.to}</p>
            </div>
          </div>
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Bookings value</th>
                  <th>Collections</th>
                </tr>
              </thead>
              <tbody>
                {series.map((m) => (
                  <tr key={m.key} className={selectedMonths.has(m.key) ? "" : ""}>
                    <td>
                      {m.label} {m.key.slice(0, 4)}
                    </td>
                    <td>{money(m.bookings)}</td>
                    <td>{money(m.collected)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section className="card panel">
          <div className="panel-head">
            <div>
              <h3>Lead funnel</h3>
              <p>All leads by current stage</p>
            </div>
            <span className="pill">{funnel.total} leads</span>
          </div>
          <div className="stage-bars">
            {leadStages.map((stage) => (
              <div className="stage-row" key={stage}>
                <span>{stage}</span>
                <div className="track">
                  <i style={{ width: `${funnel.total ? Math.max(2, (100 * funnel[stage]) / funnel.total) : 0}%` }} />
                </div>
                <b>{funnel[stage]}</b>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="insight-grid stack">
        <section className="card panel">
          <div className="panel-head">
            <div>
              <h3>Site progress</h3>
              <p>Milestones by status and recorded cost</p>
            </div>
            <span className="pill">{money(sum(construction, (c) => c.cost || 0))} recorded cost</span>
          </div>
          {construction.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Milestone</th>
                    <th>Project</th>
                    <th>Planned end</th>
                    <th>Progress</th>
                    <th>Status</th>
                    <th>Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {construction.map((m) => (
                    <tr key={m.id}>
                      <td>{m.title}</td>
                      <td>{(d.Projects || []).find((p) => p.id === m.project)?.name || "—"}</td>
                      <td>{m.plannedEnd || "—"}</td>
                      <td>{m.progress ?? 0}%</td>
                      <td>
                        <span className="pill">{m.status}</span>
                      </td>
                      <td>{money(m.cost || 0)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty">No construction milestones recorded.</p>
          )}
        </section>
        <section className="card panel">
          <div className="panel-head">
            <div>
              <h3>Material stock value</h3>
              <p>Site store at weighted landed cost</p>
            </div>
            <span className="pill">Total {money(stockValue)}</span>
          </div>
          {stock.length ? (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Material</th>
                    <th>Quantity</th>
                    <th>Cost</th>
                    <th>Value</th>
                  </tr>
                </thead>
                <tbody>
                  {stock.map((s) => (
                    <tr key={s.id}>
                      <td>{s.name}</td>
                      <td>{round(s.qty)}</td>
                      <td>{money(s.cost)}</td>
                      <td>{money(s.qty * s.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty">Receive material purchases to build site stock.</p>
          )}
        </section>
      </div>
    </div>
  );
}

export default Reports;
