import React, { useEffect, useState } from "react";

const categories = [
  ["workspace", "▦", "Local workspace", "Storage, company isolation and installation status"],
  ["backup", "⤓", "Backup & recovery", "Export and restore a validated company backup"],
  ["updates", "↥", "Software updates", "Version information, releases and update history"],
];

export default function Settings({ d, edition, transport }) {
  const { release } = edition;
  const desktop = typeof window !== "undefined" ? window[edition.bridgeKey] : null;
  const [section, setSection] = useState("workspace"),
    [query, setQuery] = useState(""),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [checked, setChecked] = useState(""),
    [file, setFile] = useState(null),
    [history, setHistory] = useState([]),
    [offer, setOffer] = useState(null);
  useEffect(() => {
    try {
      const key = `aartha-${edition.key}-updates-${d.user.id}`;
      const saved = JSON.parse(localStorage.getItem(key) || "[]");
      const next = saved[0]?.version === release.version ? saved : [{ version: release.version, when: new Date().toISOString() }, ...saved].slice(0, 20);
      localStorage.setItem(key, JSON.stringify(next));
      setHistory(next);
    } catch {
      setHistory([{ version: release.version, when: new Date().toISOString() }]);
    }
  }, [d.user.id]);
  const notify = (message) => {
    setNotice(message);
    setError("");
  };
  const fail = (message) => {
    setError(message);
    setNotice("");
  };
  async function backup() {
    setBusy(true);
    try {
      const data = desktop ? await desktop.backup() : await transport("backup", {}, "", d.version);
      if (!data || data.error) throw Error(data?.error || "Backup could not be created");
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })),
        link = document.createElement("a");
      link.href = url;
      link.download = `${edition.name.replace(/\s+/g, "-")}-${(d.name || "company").replace(/[^a-z0-9]+/gi, "-")}.${edition.backupExtension}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 3000);
      notify("Backup downloaded. Keep it in a separate, private folder.");
    } catch (exception) {
      fail(exception.message);
    } finally {
      setBusy(false);
    }
  }
  async function restore() {
    if (!file) return fail(`Choose an ${edition.name} backup file first.`);
    if (!confirm("Restore this backup? The current company will be replaced. Download a backup first if needed.")) return;
    setBusy(true);
    try {
      const backup = JSON.parse(await file.text());
      if (backup.schema !== edition.backupSchema || backup.format !== 1 || !backup.company)
        throw Error(`This is not an ${edition.name} company backup.`);
      const result = await transport("restore", backup, "", d.version);
      if (result.error) throw Error(result.error);
      notify("Backup restored. Reopen the application to use the restored workspace.");
      setTimeout(() => location.reload(), 1200);
    } catch (exception) {
      fail(exception.message);
    } finally {
      setBusy(false);
    }
  }
  async function checkUpdates() {
    if (!desktop?.updates) {
      setChecked(`${edition.name} ${release.version} is installed. Signed update installation is available in packaged desktop builds.`);
      return;
    }
    setBusy(true);
    setChecked("Checking signed releases…");
    try {
      setOffer(await desktop.updates.check());
      setChecked("Signed update metadata verified.");
    } catch (exception) {
      setOffer(null);
      setChecked(exception.message);
    } finally {
      setBusy(false);
    }
  }
  async function chooseUpdate() {
    try {
      setOffer(await desktop.updates.choose());
      setChecked("Signed update metadata verified.");
    } catch (exception) {
      setChecked(exception.message);
    }
  }
  async function installUpdate() {
    if (!offer || d.user.role !== "Admin") return;
    setBusy(true);
    try {
      const folder = await desktop?.folder();
      if (!folder) throw Error(`Reconnect the local ${edition.editionLabel} workspace before updating.`);
      const bytes = await desktop.record(folder.id, edition.dbFile);
      if (!bytes) throw Error(`Could not read the local ${edition.name} workspace.`);
      const digest = await crypto.subtle.digest("SHA-256", bytes);
      const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const proof = { name: edition.dbFile, hash };
      const installed = await desktop.updates.install(offer.version, proof);
      if (!installed) setChecked("Update cancelled. Your workspace was not changed.");
    } catch (exception) {
      setChecked(exception.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <div className="settings-index">
        {categories
          .filter(([, , title, description]) => `${title} ${description}`.toLowerCase().includes(query.toLowerCase()))
          .map(([key, icon, title, description]) => (
            <button
              className={`card pref-card ${section === key ? "selected" : ""}`}
              key={key}
              onClick={() => {
                setSection(key);
                setNotice("");
                setError("");
              }}
            >
              <span className="pref-symbol">{icon}</span>
              <strong>{title}</strong>
              <span>{description}</span>
              <span className="pref-arrow">→</span>
            </button>
          ))}
      </div>
      <div className="settings-toolbar">
        <label className="pref-search">
          ⌕
          <input type="search" aria-label="Search settings" placeholder="Search settings" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
      </div>
      {section === "workspace" && (
        <section className="card settings-company-panel">
          <div className="settings-license-copy">
            <div className="eyebrow">INSTALLATION</div>
            <h2>{d.mode === "Local" ? "Local mode · this computer" : "Cloud workspace"}</h2>
            <p>
              {d.mode === "Local"
                ? `Your ${edition.editionLabel.toLowerCase()} runs on this computer without cloud credentials. Business data stays in the local installation database; there is no automatic background sync.`
                : "Your company data is stored in the configured cloud workspace. Local backup downloads are available below."}
            </p>
            <div className="license-facts">
              <span>
                <b>Company</b>
                {d.name}
              </span>
              <span>
                <b>Storage</b>
                {d.mode === "Local" ? `${edition.dbFile} · local` : edition.cloudStorage || "Cloud D1"}
              </span>
              <span>
                <b>Signed in as</b>
                {d.user.login} · {d.user.role}
              </span>
              <span>
                <b>Data isolation</b>Separate company workspace
              </span>
            </div>
            <div className="settings-license-actions">
              <button className="btn" onClick={() => setSection("backup")}>
                Open backup & recovery
              </button>
            </div>
            <p className="module-note">The Local label describes this installation, not a client-only cache. Do not publish the local preview or share its database file.</p>
          </div>
        </section>
      )}
      {section === "backup" && (
        <section className="card settings-company-panel">
          <div className="settings-license-copy">
            <div className="eyebrow">PORTABLE COMPANY DATA</div>
            <h2>Backup & recovery</h2>
            <p>Download one validated snapshot of this company, including its records, users and settings. It does not include other companies.</p>
            <div className="settings-license-actions">
              <button className="btn primary" disabled={busy} onClick={backup}>
                {busy ? "Working…" : "Download company backup"}
              </button>
            </div>
            <div className="field restore-field">
              <label>
                Restore an {edition.name} backup
                <input type="file" accept={`.json,.${edition.backupExtension},application/json`} onChange={(event) => setFile(event.target.files[0])} />
              </label>
            </div>
            <div className="settings-license-actions">
              <button className="btn" disabled={busy} onClick={restore}>
                Validate & restore backup
              </button>
            </div>
            <p className="module-note">Restoration is restricted to this company and requires confirmation. Keep a separate copy before restoring. This is not a cloud migration or automatic replication feature.</p>
          </div>
        </section>
      )}
      {section === "updates" && (
        <>
          <section className="card settings-company-panel update-hero">
            <div className="settings-license-copy">
              <div className="eyebrow">SOFTWARE UPDATES</div>
              <h2>
                {edition.name} {release.version}
                {offer ? ` → ${offer.version}` : ""}
              </h2>
              <p>
                {edition.editionLabel} · {d.mode === "Local" ? "Local installation" : "Cloud workspace"}
              </p>
              <div className="settings-license-actions">
                <button className="btn primary" disabled={busy} onClick={checkUpdates}>
                  {busy ? "Working…" : "Check for updates"}
                </button>
                <a className="btn" href={release.releasesUrl} target="_blank" rel="noreferrer">
                  View releases ↗
                </a>
              </div>
              {checked && (
                <p className="update-status" role="status">
                  {checked}
                </p>
              )}
              {offer && d.user.role === "Admin" && (
                <div className="update-offer">
                  <h3>Signed version {offer.version}</h3>
                  <p>{(offer.size / 1048576).toFixed(1)} MB · installer verified before opening</p>
                  <button className="btn primary" disabled={busy} onClick={installUpdate}>
                    {offer.local ? "Verify & open installer" : "Download & open installer"}
                  </button>
                </div>
              )}
              {desktop?.updates && (
                <div className="settings-license-actions">
                  <button className="btn" onClick={chooseUpdate}>
                    Choose signed update.json
                  </button>
                  <button className="btn" onClick={() => desktop.updates.backups()}>
                    Open recovery folder
                  </button>
                </div>
              )}
              <p className="module-note">
                Signed release metadata and installer SHA-256 are verified. A recovery copy of `{edition.dbFile}` is created before the installer opens. No company data is replaced automatically. Browser and unbundled development sessions cannot install desktop updates.
              </p>
            </div>
          </section>
          <section className="card settings-company-panel">
            <div className="eyebrow">CHANGELOG & INSTALLATION HISTORY</div>
            {release.releaseNotes.map((item) => (
              <details key={item.version} open={item.version === release.version}>
                <summary>
                  Version {item.version} <span className="pill">{item.version === release.version ? "Installed" : "Previous"}</span>
                  <small>{item.date}</small>
                </summary>
                {item.notes.map((note) => (
                  <p className="update-change" key={note}>
                    {note}
                  </p>
                ))}
              </details>
            ))}
            <div className="update-history">
              {history.map((item, index) => (
                <p key={`${item.version}-${item.when}`}>
                  Version {item.version} · {index ? "Previously opened" : "First opened on this device"} · {new Date(item.when).toLocaleDateString("en-GB")}
                </p>
              ))}
            </div>
          </section>
        </>
      )}
      {(notice || error) && (
        <p className={`settings-notice ${error ? "error" : ""}`} role="alert">
          {notice || error}
        </p>
      )}
    </>
  );
}
