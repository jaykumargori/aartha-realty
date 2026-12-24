import React, { useState } from "react";

// Reactivation on the sign-in screen, so a locked installation never needs a
// login to be renewed. Shown only while the desktop license is locked.
export function LicenseReactivate({ bridge, status, onStatus, appEdition }) {
  const [code, setCode] = useState(""),
    [error, setError] = useState(""),
    [notice, setNotice] = useState(""),
    [busy, setBusy] = useState(false);
  if (!bridge) return null;
  if (!status?.locked) return notice ? <p className="auth-license-done" role="status">{notice}</p> : null;
  const id = status.installation_id || "";
  const extra = { local_config: { app_edition: appEdition, local_license_state: status.state || "" } };
  async function run(work) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await work();
      if (result?.status) onStatus(result.status);
      if (!result?.ok) throw Error(result?.error || "License activation failed.");
      if (result.status?.locked) throw Error(result.status.reason || "The license is still locked. Contact AARTHA.");
      setCode("");
      setNotice("License activated. Sign in to continue.");
    } catch (exception) {
      setError(exception.message);
    } finally {
      setBusy(false);
    }
  }
  function copyId() {
    navigator.clipboard?.writeText(id).then(() => setNotice("Installation ID copied.")).catch(() => setError("Select the installation ID and copy it."));
  }
  return (
    <form
      className="auth-license"
      onSubmit={(event) => {
        event.preventDefault();
        run(() => bridge.enroll(code.trim(), extra));
      }}
    >
      <b>{status.label || "License locked"}</b>
      <p>Enter the activation code issued by AARTHA to reactivate. Your data is safe.</p>
      <label>
        Activation code
        <input required autoComplete="off" spellCheck={false} placeholder="AAR-XXXX-XXXX-XXXX" value={code} onChange={(event) => setCode(event.target.value)} />
      </label>
      <p className="auth-license-id">
        Installation ID: <span>{id || "—"}</span>{" "}
        {id && <button className="btn sm" type="button" onClick={copyId}>Copy</button>}
      </p>
      {error && <p className="auth-license-error" role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <div className="actions">
        <button className="btn primary" disabled={busy}>{busy ? "Working…" : "Reactivate license"}</button>
        {status.state !== "invalid" && (
          <button className="btn" type="button" disabled={busy} onClick={() => run(() => bridge.sync("manual", extra))}>Check for renewal</button>
        )}
      </div>
    </form>
  );
}
