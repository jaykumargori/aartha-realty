import React from "react";
import { Tiles } from "../packages/aartha-core/src/ui/Shell.jsx";
import { money, sum, round } from "../packages/aartha-core/src/domain.js";
import {
  activeBookings,
  bookingBalance,
  customerName,
  dashboardReminders,
  leadFunnel,
  leadStages,
  monthlyBookingsSeries,
  periodStats,
  projectPositions,
  unitCounts,
  unitStatuses,
  validPayments,
} from "./model.js";

export function Board({ d = {}, day, range, go }) {
  const stats = periodStats(d, range),
    counts = unitCounts(d.Units || []),
    positions = projectPositions(d),
    active = activeBookings(d),
    bookedValue = sum(active, (b) => b.value),
    collected = sum(validPayments(d), (p) => p.amount),
    outstanding = sum(active, (b) => bookingBalance(b)),
    collectedShare = bookedValue ? Math.min(100, (100 * collected) / bookedValue) : 0,
    avgProgress = positions.length ? Math.round(sum(positions, (p) => p.progress) / positions.length) : 0,
    reminders = dashboardReminders(d, day).slice(0, 6),
    funnel = leadFunnel(d.Leads || []),
    series = monthlyBookingsSeries(d, range.to),
    seriesPeak = Math.max(1, ...series.map((m) => Math.max(m.bookings, m.collected))),
    recentCollections = validPayments(d)
      .slice()
      .sort((a, b) => String(b.date).localeCompare(String(a.date)))
      .slice(0, 6);
  const tiles = [
    ["Collections", money(stats.collections), `${(d.Payments || []).filter((p) => !p.reversed && p.date >= range.from && p.date <= range.to).length} receipt(s) · ${range.label}`, collectedShare],
    ["Bookings value", money(stats.bookedValue), `${stats.bookings} booking(s) in period`, bookedValue ? Math.min(100, (100 * stats.bookedValue) / bookedValue) : 0],
    ["Outstanding", money(outstanding), `${active.length} active booking(s)`, bookedValue ? 100 - collectedShare : 0, false],
    ["Units available", `${counts.Available} / ${counts.total}`, `${counts.Booked} booked · ${counts.Sold} sold · ${counts["Handed Over"]} handed over`, counts.total ? (100 * counts.Available) / counts.total : 0],
    ["Site progress", `${avgProgress}%`, `${positions.length} project(s) · ${(d.Construction || []).length} milestone(s)`, avgProgress],
  ];
  return (
    <>
      <div className="info-strip period-scope-note">
        Showing {range.label} ({range.from} to {range.to}). Portfolio cards and unit counts reflect the current portfolio through {day}.
      </div>
      <Tiles items={tiles} />
      <div className="dashboard-grid">
        <section className="card panel">
          <div className="panel-head">
            <div>
              <h3>Follow-ups &amp; collections</h3>
              <p>Lead follow-ups, booking dues and open maintenance within the next week</p>
            </div>
            <span className={"pill " + (reminders.some((r) => r.state === "overdue") ? "unpaid" : "paid")}>{reminders.length} pending</span>
          </div>
          {reminders.length ? (
            <div className="reminder-list">
              {reminders.map((item, index) => (
                <div className="reminder-row" key={`${item.type}-${index}`}>
                  <span className={`reminder-date ${item.state}`}>
                    {item.state === "overdue" ? `${Math.abs(item.days)}d overdue` : item.state === "today" ? "Today" : item.date}
                  </span>
                  <div className="reminder-main">
                    <b>{item.title}</b>
                    <small>{item.detail}</small>
                  </div>
                  <button className="btn sm" type="button" onClick={() => go(item.page)}>
                    {item.what}
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="empty">No pending follow-ups, dues or maintenance in the next week.</p>
          )}
        </section>
        <section className="card panel">
          <div className="panel-head">
            <div>
              <h3>Sales funnel</h3>
              <p>Lead stages across the sales team</p>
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
      <section className="card panel">
        <div className="panel-head">
          <div>
            <h3>Project portfolio</h3>
            <p>Unit availability, agreement value and collections by project</p>
          </div>
          <button className="btn sm" type="button" onClick={() => go("Projects")}>
            Open projects
          </button>
        </div>
        {positions.length ? (
          <div className="project-grid">
            {positions.map((p) => (
              <article className="card project-card" key={p.id}>
                <div className="panel-head" style={{ marginBottom: 0 }}>
                  <div>
                    <h3>{p.name}</h3>
                    <p>
                      {p.code} · {p.type} · {p.city || p.location || "Location not set"}
                    </p>
                  </div>
                  <span className="pill">{p.status}</span>
                </div>
                <div className="progress-line">
                  <span>Site progress</span>
                  <div className="track">
                    <i style={{ width: `${p.progress}%` }} />
                  </div>
                  <b>{p.progress}%</b>
                </div>
                <div className="project-stats">
                  <span>
                    Units<b>{p.units}</b>
                  </span>
                  <span>
                    Available<b>{p.available}</b>
                  </span>
                  <span>
                    Booked / sold<b>{p.booked + p.sold}</b>
                  </span>
                  <span>
                    Handed over<b>{p.handedOver}</b>
                  </span>
                  <span>
                    Agreement value<b>{money(p.bookedValue)}</b>
                  </span>
                  <span>
                    Collected<b>{money(p.collected)}</b>
                  </span>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="empty">Create a project and add units to see the portfolio position.</p>
        )}
      </section>
      <div className="dashboard-grid">
        <section className="card panel">
          <div className="panel-head">
            <div>
              <h3>Unit availability</h3>
              <p>{counts.total} unit(s) in the inventory</p>
            </div>
            <span className="pill">{counts.Available} available</span>
          </div>
          <div className="stage-bars">
            {unitStatuses.map((status) => (
              <div className="stage-row" key={status}>
                <span>{status}</span>
                <div className="track">
                  <i style={{ width: `${counts.total ? Math.max(2, (100 * counts[status]) / counts.total) : 0}%` }} />
                </div>
                <b>{counts[status]}</b>
              </div>
            ))}
          </div>
        </section>
        <section className="card panel">
          <div className="panel-head">
            <div>
              <h3>Bookings vs collections</h3>
              <p>Last 6 months</p>
            </div>
            <span className="pill">{range.label}</span>
          </div>
          <div className="mix-list">
            {series.map((m) => (
              <div className="mix-row" key={m.key}>
                <span className="mix-name">{m.label}</span>
                <div className="mix-track">
                  <i style={{ width: `${Math.max(2, (100 * m.bookings) / seriesPeak)}%`, background: "linear-gradient(90deg,#93c5f4,#2874c8)" }} />
                </div>
                <b>{money(m.bookings)}</b>
                <small>{money(m.collected)}</small>
              </div>
            ))}
          </div>
          <p className="report-note">Bookings value (bars) compared with actual collections in the same month.</p>
        </section>
      </div>
      <section className="card panel">
        <div className="panel-head">
          <div>
            <h3>Recent collections</h3>
            <p>Latest receipts recorded across all projects</p>
          </div>
          <button className="btn sm" type="button" onClick={() => go("Payments")}>
            Open collections
          </button>
        </div>
        {recentCollections.length ? (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Receipt</th>
                  <th>Customer</th>
                  <th>Mode</th>
                  <th>Amount</th>
                </tr>
              </thead>
              <tbody>
                {recentCollections.map((p) => (
                  <tr key={p.id}>
                    <td>{p.date}</td>
                    <td>#{p.number}</td>
                    <td>{customerName(d, p.customer)}</td>
                    <td>{p.mode}</td>
                    <td>{money(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty">Record a collection against a booking to see it here.</p>
        )}
      </section>
    </>
  );
}
