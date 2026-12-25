import React, { useEffect, useRef, useState } from "react";
import { logo, mark } from "./brand.js";
import { LicenseReactivate } from "./LicenseReactivate.jsx";
import { reportPeriods, money, round } from "../domain.js";

export function PeriodControl({ period, setPeriod, day, setDay, from, setFrom, limit }) {
  return (
    <div className="financial-period-control" role="group" aria-label="Period filter">
      <span>Period</span>
      <select
        aria-label="Report period"
        value={period}
        onChange={(e) => {
          const next = e.target.value;
          setPeriod(next);
          if (next === "range" && (!from || from > day)) setFrom(day.slice(0, 8) + "01");
        }}
      >
        {reportPeriods.map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
      {period === "range" ? (
        <div className="period-dates">
          <input type="date" aria-label="From date" max={day} value={from} onChange={(e) => { const v = e.target.value; if (v && v <= day) setFrom(v); }} />
          <span>to</span>
          <input type="date" aria-label="To date" max={limit} min={from} value={day} onChange={(e) => { const v = e.target.value; if (v && v <= limit) { setDay(v); if (v < from) setFrom(v); } }} />
        </div>
      ) : (
        <div className="period-dates">
          <span>Through</span>
          <input type="date" aria-label="Through date" max={limit} value={day} onChange={(e) => { const v = e.target.value; if (v && v <= limit) { setDay(v); if (v < from) setFrom(v.slice(0, 8) + "01"); } }} />
        </div>
      )}
    </div>
  );
}

export function Tiles({ items }) {
  return (
    <div className={"stat-grid" + (items.length === 5 ? " five" : "")}>
      {items.map(([label, value, foot, pct, negative], i) => (
        <div key={label} className="card stat-card" style={{ "--tone": ["#2476cb", "#129987", "#e98930", "#695dcc"][i % 4] }}>
          <div className="stat-top">
            <span className="stat-label">{label}</span>
            <span className="mini" style={{ "--p": Math.max(0, Math.min(100, pct || 0)) + "%" }}>
              <i>{Math.round(pct || 0)}%</i>
            </span>
          </div>
          <div className={"stat-value" + (negative ? " negative" : "")}>{value}</div>
          <div className="stat-foot">{foot}</div>
        </div>
      ))}
    </div>
  );
}

export function AuthScreen({ edition, d, err, busy, folder, folderBusy, onChooseFolder, setupKey, onSubmit, license, onLicense }) {
  const desktop = typeof window !== "undefined" && window[edition.bridgeKey];
  const directSetup = Boolean(d.setup && d.directSetup);
  return (
    <div className="auth-screen">
      <div className="auth-brand">
        <img src={logo} alt="AARTHA" />
      </div>
      <LicenseReactivate bridge={desktop?.license} status={license} onStatus={onLicense} appEdition={edition.editionLabel} />
      <form className="auth-card" onSubmit={onSubmit}>
        <div className="eyebrow">{edition.authEyebrow}</div>
        <h2>{d.setup ? (directSetup ? "Set up your workspace" : "Set up owner") : "Welcome back"}</h2>
        {directSetup && <p>Create your company workspace and administrator login.</p>}
        {desktop && (
          <div className="auth-data-path">
            <b>Computer data folder</b>
            <p>{folder ? folder.name : "No folder connected"}</p>
            <button className="btn sm" type="button" disabled={folderBusy} onClick={onChooseFolder}>
              {folderBusy ? "Opening…" : folder ? "Reconnect / change folder" : "Choose data folder"}
            </button>
          </div>
        )}
        {desktop && !folder && <p className="module-note">Select a folder on this computer to open your local {edition.editionLabel} workspace.</p>}
        {d.setup && !directSetup && (
          <label>
            Owner setup code
            <input required name="key" defaultValue={setupKey} readOnly={Boolean(setupKey)} />
          </label>
        )}
        {directSetup && (
          <>
            <label>
              Company name
              <input name="companyName" required maxLength={160} autoComplete="organization" />
            </label>
            <div className="auth-row">
              <label>
                City (optional)
                <input name="city" maxLength={160} autoComplete="address-level2" />
              </label>
              <label>
                Phone (optional)
                <input name="phone" maxLength={40} autoComplete="tel" />
              </label>
            </div>
          </>
        )}
        <label>
          Username
          <input name="login" required autoComplete="off" />
        </label>
        <label>
          Password
          <input type="password" name="password" required minLength={10} autoComplete={d.setup ? "new-password" : "current-password"} />
        </label>
        {directSetup && (
          <label>
            Confirm password
            <input type="password" name="confirm" required minLength={10} autoComplete="new-password" />
          </label>
        )}
        <p>{err}</p>
        <button className="btn primary" disabled={busy || (desktop && !folder)}>
          {busy ? "Signing in…" : directSetup ? "Create workspace & open" : "Continue"}
        </button>
        {desktop && (
          <p className="module-note">
            Your company data stays in the selected folder on this computer.{!directSetup && " Keep the setup code private."}
          </p>
        )}
      </form>
    </div>
  );
}

export function Workspace({ edition, d, pages, page, go, day, setDay, period, setPeriod, from, setFrom, logout, children, actions, limit, searchItems, license, periodPages = edition.periodPages }) {
  const [menu, toggle] = useState(false),
    [query, Q] = useState(""),
    search = useRef();
  useEffect(() => {
    function keys(e) {
      if ((e.metaKey || e.ctrlKey) && e.key === "k" && !document.querySelector("dialog[open]")) {
        e.preventDefault();
        search.current?.focus();
      }
      if (e.key === "Escape") {
        toggle(false);
        Q("");
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);
  const [icon, title, desc] = edition.pageInfo[page] || ["", "Access", "Ask your administrator to assign modules."],
    initials = d.user.login.slice(0, 2).toUpperCase();
  function navigate(m, s = "") {
    toggle(false);
    Q("");
    go(m, s);
    window.scrollTo(0, 0);
  }
  const matches = (searchItems ? searchItems(d, pages, query) : []).slice(0, 9);
  const periodEnabled = (periodPages || ["Dashboard", "Reports"]).includes(page);
  return (
    <div className="app-shell">
      {menu && <button aria-label="Dismiss navigation" className="veil" onClick={() => toggle(false)} />}
      <aside className={"sidebar " + (menu ? "open" : "")}>
        <div className="brand">
          <img src={mark} alt="" />
          <div>
            <b>AARTHA</b>
            <small>{edition.sideTitle}</small>
          </div>
        </div>
        <div className="company-switch">
          <span className="company-dot" />
          <div>
            <strong>{d.name || "AARTHA"}</strong>
            <small>{d.mode || "Owner"} workspace</small>
          </div>
        </div>
        <nav id="nav">
          {edition.navGroups.map(([label, ...all]) => {
            const links = all.filter((m) => pages.includes(m));
            return links.length ? (
              <React.Fragment key={label}>
                <div className="nav-label">{label.toUpperCase()}</div>
                {links.map((m) => (
                  <button className={"nav-item " + (m === page ? "active" : "")} key={m} onClick={() => navigate(m)}>
                    <span>{edition.pageInfo[m]?.[0] || "•"}</span>
                    {m}
                  </button>
                ))}
              </React.Fragment>
            ) : null;
          })}
        </nav>
        <div className="sidebar-bottom">
          <div className="user-avatar">{initials}</div>
          <div className="user-meta">
            <b>{d.user.login}</b>
            <small>{d.user.role}</small>
          </div>
          <button className="icon-button" onClick={logout} aria-label="Sign out">
            ↪
          </button>
        </div>
      </aside>
      <main className="main-area">
        <header className="topbar">
          <button className="mobile-menu" aria-label="Open navigation" onClick={() => toggle(true)}>
            ☰
          </button>
          <div className="breadcrumb">
            <span>Workspace</span>
            <b>/</b>
            <strong>{page}</strong>
          </div>
          <div className="topbar-right">
            {periodEnabled && <PeriodControl period={period} setPeriod={setPeriod} day={day} setDay={setDay} from={from} setFrom={setFrom} limit={limit} />}
            <div className="global-search-wrap">
              <span className="global-search-icon">⌕</span>
              <input ref={search} className="global-search-input" aria-label={`Search all ${edition.searchNoun || "edition"} records`} placeholder="Search anything…" value={query} onChange={(e) => Q(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") { e.preventDefault(); Q(""); return; } if (e.key === "Enter") { e.preventDefault(); if (matches.length) { const [m, x] = matches[0]; navigate(m, typeof x === "string" ? "" : x.filter); } } }} />
              <kbd className="global-search-shortcut">⌘ K</kbd>
              {query && (
                <div className="results" role="status">
                  <small className="module-note">Results for “{query.trim()}”</small>
                  {matches.length ? (
                    matches.map(([m, x], i) => {
                      const name = typeof x === "string" ? x : x.name;
                      return (
                        <button key={i} onClick={() => navigate(m, typeof x === "string" ? "" : x.filter)}>
                          <b>{name}</b>
                          <small>{typeof x === "string" ? m : x.detail}</small>
                        </button>
                      );
                    })
                  ) : (
                    <p className="empty">No matches for “{query.trim()}”</p>
                  )}
                </div>
              )}
            </div>
            <span className="local-indicator">
              <i />
              {d.mode === "Local" ? "Live · this computer" : d.mode || "Directory"}
            </span>
            <div className="top-avatar">{initials}</div>
            <button className="btn sm logout-top" onClick={logout}>
              ↪ Logout
            </button>
          </div>
        </header>
        <div className="content">
          <div className="page-head">
            <div>
              <div className="eyebrow">{title}</div>
              <h1>
                {page === "Dashboard"
                  ? "Good " + (new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening")
                  : page}
              </h1>
              <p>{desc}</p>
            </div>
            <div className="tools">{actions}</div>
          </div>
          {license?.locked && (
            <div className="license-lock-banner" role="alert">
              <b>{license.label || "License locked"}</b>
              <span>{license.reason}</span>
              <span>Changes are locked. Viewing, backup and export remain available. Open Settings → License &amp; activation to sync or activate.</span>
            </div>
          )}
          {children}
        </div>
        <footer className="app-footer">
          <span>{edition.tagline || "AARTHA · CLARITY · CONTROL · GROWTH"}</span>
          <span>
            {edition.editionLabel} · {d.mode || "Client directory"}
          </span>
        </footer>
      </main>
    </div>
  );
}

export function formatCell(value, format) {
  if (typeof format === "function") return format(value);
  if (format === "money") return money(value);
  if (format === "number") return typeof value === "number" ? round(value) : value ?? "—";
  if (format === "pill") return <span className="pill">{value ?? "—"}</span>;
  if (format === "docnumber") return "#" + value;
  if (format === "datetime") return String(value || "").replace("T", " ");
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "number") return round(value);
  return value;
}

export function Register({ page, data, rows, search, S, tools, details, columns, summary, includeView = true, dateFilterEnabled, dateFrom, setDateFrom, dateTo, setDateTo }) {
  const [sort, order] = useState(["", 1]),
    [key, dir] = sort;
  const cols = columns[page] || [];
  const rawVal = (row, col) => (col.value ? col.value(row) : row[col.key]);
  const list = key
    ? [...rows].sort((a, b) => {
        const col = cols.find((c) => c.key === key);
        const left = col?.sortValue ? col.sortValue(a) : rawVal(a, col);
        const right = col?.sortValue ? col.sortValue(b) : rawVal(b, col);
        return dir * String(left ?? "").localeCompare(String(right ?? ""), "en", { numeric: true });
      })
    : rows;
  if (!cols.length) return null;
  const exportCsv = () => {
    const escape = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
    const csv = [cols.map((c) => escape(c.label)).join(","), ...list.map((r) => cols.map((c) => escape(rawVal(r, c))).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = page.toLowerCase() + "-register.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <>
      <div className="card panel strip">
        <span>
          Records <b>{data.length}</b>
        </span>
        {summary ? summary(data) : null}
      </div>
      <section className="card panel">
        <div className="panel-head">
          <div>
            <h3>{page} register</h3>
            <p>
              {rows.length} of {data.length} records
            </p>
          </div>
          <div className="register-tools">
            {dateFilterEnabled && (
              <>
                <label className="date-filter">
                  From <input type="date" aria-label="Register date from" value={dateFrom || ""} onChange={(e) => setDateFrom(e.target.value)} />
                </label>
                <label className="date-filter">
                  To <input type="date" aria-label="Register date to" value={dateTo || ""} onChange={(e) => setDateTo(e.target.value)} />
                </label>
                {(dateFrom || dateTo) && (
                  <button className="btn sm" type="button" onClick={() => { setDateFrom(""); setDateTo(""); }}>
                    Clear dates
                  </button>
                )}
              </>
            )}
            <button className="btn sm" type="button" onClick={exportCsv}>
              Export CSV
            </button>
            <button className="btn sm" type="button" onClick={() => window.print()}>
              Print
            </button>
            <input type="search" className="lookup" placeholder="Search register" aria-label="Search register" value={search} onChange={(e) => S(e.target.value)} />
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table register-table">
            <thead>
              <tr>
                {cols.map((col) => (
                  <th key={col.key}>
                    <button className="sort" onClick={() => order([col.key, key === col.key ? -dir : 1])}>
                      {col.label} {key === col.key ? (dir === 1 ? "↑" : "↓") : ""}
                    </button>
                  </th>
                ))}
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {list.map((r) => (
                <tr key={r.id}>
                  {cols.map((col) => (
                    <td key={col.key} data-label={col.label}>{col.render ? col.render(rawVal(r, col), r) : formatCell(rawVal(r, col), col.format)}</td>
                  ))}
                  <td className="ops">
                    {includeView && (
                      <button className="btn sm" onClick={() => details(r)}>
                        View
                      </button>
                    )}
                    {tools(r)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!rows.length && <p className="empty">{search ? "No matching records" : "No entries yet"}</p>}
      </section>
    </>
  );
}

export function Drawer({ f, close, company, children, submit, err, busy, save, danger, saveLabel, closeLabel }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.showModal();
    el.querySelector(".modal-body input, .modal-body select")?.focus();
    return () => el.close();
  }, []);
  return (
    <dialog id="modalBackdrop" ref={ref} aria-labelledby="drawerTitle" onCancel={close}>
      <form className="modal" onSubmit={submit}>
        <header className="modal-head">
          <span className="drawer-icon">▤</span>
          <div>
            <h2 id="drawerTitle">
              {f.action === "View"
                ? f.record.name || f.record.login || f.record.title || (f.record.number ? (f.numberPrefix || "No. ") + f.record.number : "Details")
                : f.action}
            </h2>
            <small>{company}</small>
          </div>
          <button type="button" className="modal-close" aria-label="Close" onClick={close}>
            ×
          </button>
        </header>
        <div className="modal-body">
          {err && (
            <p className="form-error" role="alert">
              {err}
            </p>
          )}
          <div className="fields">{children}</div>
        </div>
        <footer className="modal-foot">
          <div className="actions">
            <button className="btn" type="button" onClick={close}>
              {closeLabel || (save ? "Cancel" : "Close")}
            </button>
            {save && (
              <button className={"btn " + (danger ? "danger" : "primary")} disabled={busy}>
                {busy ? "Saving…" : saveLabel || "Save · " + f.action}
              </button>
            )}
          </div>
        </footer>
      </form>
    </dialog>
  );
}
