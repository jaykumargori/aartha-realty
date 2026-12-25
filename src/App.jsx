import React, { useState, useEffect } from "react";
import { AuthScreen, Workspace, Register, Drawer } from "../packages/aartha-core/src/ui/Shell.jsx";
import { createTransport } from "../packages/aartha-core/src/transport.js";
import { money, round, sum, periodRange, today as todayDate, addDays } from "../packages/aartha-core/src/domain.js";
import Settings from "../packages/aartha-core/src/ui/Settings.jsx";
import { edition as baseEdition } from "./edition.js";
import { release } from "./release.js";
import { Board } from "./Dashboard.jsx";
import { Reports } from "./Reports.jsx";
import * as model from "./model.js";

const edition = { ...baseEdition, release };
const request = createTransport({ bridgeKey: edition.bridgeKey, headerName: edition.headerName });

const titles = {
  Masters: "New master",
  Projects: "New project",
  Units: "New unit",
  Leads: "New lead",
  Customers: "New customer",
  Bookings: "New booking",
  Payments: "Record payment",
  Construction: "New milestone",
  Purchase: "Purchase order",
  Stock: "Stock adjustment",
  Expenses: "New expense",
  Vehicles: "Vehicle expense",
  Maintenance: "Maintenance job",
  Employees: "New employee",
  Users: "Add user",
  Clients: "Onboard company",
};

const labels = {
  number: "No.",
  code: "Code",
  reraNo: "RERA number",
  landArea: "Land area",
  startDate: "Start date",
  endDate: "Target end",
  unitNo: "Unit no.",
  carpetArea: "Carpet area sqft",
  builtUpArea: "Built-up area sqft",
  pricePerSqft: "Rate per sqft",
  basePrice: "Base price",
  blockReason: "Block reason",
  blockedUntil: "Blocked until",
  budgetMin: "Budget from",
  budgetMax: "Budget to",
  unitType: "Unit preference",
  assignedTo: "Assigned to",
  followUp: "Next follow-up",
  lostReason: "Lost reason",
  paymentPlan: "Payment plan",
  salesAgent: "Sales agent",
  brokeragePercent: "Brokerage %",
  nextDueDate: "Next due date",
  nextDueAmount: "Next due amount",
  agreementNo: "Agreement no.",
  agreementDate: "Agreement date",
  registryNo: "Registry no.",
  registryDate: "Registry date",
  registrationCost: "Registration cost",
  handoverDate: "Handover date",
  handoverNote: "Handover note",
  cancelReason: "Cancel reason",
  cancelledOn: "Cancelled on",
  reversed: "Reversed",
  reversedOn: "Reversed on",
  reverseReason: "Reversal reason",
  plannedStart: "Planned start",
  plannedEnd: "Planned end",
  actualEnd: "Actual end",
  supplier: "Supplier",
  material: "Material",
  charges: "Charges",
  received: "Received qty",
  reference: "Reference",
  voucher: "Voucher",
  paidOn: "Paid on",
  dueDate: "Due date",
  completed: "Completed",
  vendor: "Vendor",
  job: "Role",
  bank: "Bank",
  account: "Account",
  ifsc: "IFSC",
  exit: "Last working day",
  exitReason: "Exit reason",
  gstin: "GSTIN",
  rera: "RERA number",
  invoicePrefix: "Invoice prefix",
  state: "State",
  address: "Address",
  notes: "Notes",
  note: "Note",
  created: "Created",
  mode: "Mode",
  users: "Users",
  aadhaar: "Aadhaar",
  pan: "PAN",
  city: "City",
  location: "Location",
  phone: "Phone",
  email: "Email",
  title: "Milestone",
  category: "Category",
  progress: "Progress %",
  cost: "Cost",
  qty: "Quantity",
  rate: "Rate",
  total: "Total",
  paid: "Paid",
  value: "Agreement value",
  date: "Date",
};

const searchMoneyKeys = new Set(["value", "paid", "amount", "total", "rate", "cost", "registrationCost", "budget", "basePrice", "pricePerSqft", "nextDueAmount", "charges"]);

function LookupSelect({ label, value, choices, onChange, optional = false }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const selected = choices.find(([id]) => String(id) === String(value ?? ""));
  const matches = choices.filter(([id, name]) => !q || String(name).toLowerCase().includes(q));
  const shown = q ? matches : choices;
  const list = selected && !shown.some(([id]) => String(id) === String(selected[0])) ? [selected, ...shown] : shown;
  function commit(id) {
    onChange(id);
    setQuery("");
  }
  return (
    <label>
      {label}
      <input
        type="search"
        className="lookup"
        aria-label={`Search ${label.toLowerCase()}`}
        placeholder={`Search ${label.toLowerCase()}…`}
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            setQuery("");
            return;
          }
          if (e.key !== "Enter") return;
          e.preventDefault();
          if (!matches.length) return;
          commit(matches[0][0]);
          const next = e.currentTarget.closest("label")?.nextElementSibling?.querySelector?.("input,select,textarea");
          next?.focus();
        }}
      />
      <span className="module-note" role="status">
        {q ? (matches.length ? `${matches.length} match${matches.length === 1 ? "" : "es"} for “${query.trim()}”` : `No matches for “${query.trim()}”`) : ""}
      </span>
      <select required={!optional} value={value ?? ""} onChange={(e) => commit(e.target.value)}>
        <option value="">{optional ? "None" : "Select…"}</option>
        {list.map(([id, name]) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function App() {
  const [d, D] = useState(null),
    [page, P] = useState(""),
    [f, F] = useState(null),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [folder, setFolder] = useState(typeof window !== "undefined" && window[edition.bridgeKey] ? null : {}),
    [setupKey, setSetupKey] = useState(""),
    [folderBusy, setFolderBusy] = useState(false),
    [day, setDay] = useState(todayDate()),
    [period, setPeriod] = useState("month"),
    [from, setFrom] = useState(todayDate().slice(0, 8) + "01"),
    [search, S] = useState(""),
    [dateFrom, setDateFrom] = useState(""),
    [dateTo, setDateTo] = useState(""),
    [lic, setLic] = useState(null);

  async function refreshLicense() {
    const bridge = typeof window !== "undefined" ? window[edition.bridgeKey] : null;
    if (!bridge?.license) return null;
    try {
      const status = await bridge.license.status();
      setLic(status);
      return status;
    } catch {
      return null;
    }
  }

  async function send(action, x = {}, k = page) {
    B(true);
    E("");
    try {
      const v = await request(action, x, k, d?.version);
      if (v.error) throw Error(v.error);
      if (action === "restore") return v;
      D(v);
      F(null);
      if (action !== "post")
        P(
          v.Clients
            ? "Clients"
            : v.user?.role === "Admin"
              ? "Dashboard"
              : model.modules.find((m) => ["Read", "Write"].includes(v.user?.rights?.[m])) || "No modules",
        );
      return v;
    } catch (e) {
      E(e.message);
    } finally {
      B(false);
    }
  }

  useEffect(() => {
    (async () => {
      if (window[edition.bridgeKey]) {
        try {
          const selected = await window[edition.bridgeKey].folder();
          setFolder(selected || null);
          setSetupKey(selected ? await window[edition.bridgeKey].setupCode() : null);
        } catch (e) {
          E(e.message);
          return;
        }
      }
      await send("read");
    })();
  }, []);

  useEffect(() => {
    const bridge = typeof window !== "undefined" ? window[edition.bridgeKey] : null;
    if (!bridge?.license) return;
    let active = true;
    const load = async () => {
      try {
        const status = await bridge.license.status();
        if (active) setLic(status);
      } catch {}
    };
    load();
    const off = bridge.license.onChanged?.((status) => {
      if (active && status) setLic(status);
    });
    const timer = setInterval(load, 60000);
    const onFocus = () => load();
    window.addEventListener("focus", onFocus);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("focus", onFocus);
      if (typeof off === "function") off();
    };
  }, []);

  async function chooseFolder() {
    setFolderBusy(true);
    E("");
    try {
      const bridge = window[edition.bridgeKey];
      const selected = await bridge.folder(true);
      if (selected) {
        setFolder(selected);
        setSetupKey(await bridge.setupCode());
        await send("read");
      }
    } catch (e) {
      E(e.message);
    } finally {
      setFolderBusy(false);
    }
  }

  if (!d) return <p>{err || "Opening AARTHA…"}</p>;
  if (!d.user)
    return (
      <AuthScreen
        edition={edition}
        d={d}
        err={err}
        busy={busy}
        folder={folder}
        folderBusy={folderBusy}
        onChooseFolder={chooseFolder}
        setupKey={setupKey}
        license={lic}
        onLicense={setLic}
        onSubmit={(e) => {
          e.preventDefault();
          const form = Object.fromEntries(new FormData(e.target));
          if (d.setup && d.directSetup) {
            if (form.password !== form.confirm) {
              E("Passwords do not match.");
              return;
            }
            delete form.confirm;
          }
          send(d.setup ? "setup" : "login", form);
        }}
      />
    );

  const admin = d.user.role !== "Staff",
    write = admin || d.user.rights?.[page] === "Write",
    canWrite = (m) => admin || d.user.rights?.[m] === "Write",
    pages = d.Clients
      ? ["Clients"]
      : [
          ...model.modules.filter((m) => admin || ["Read", "Write"].includes(d.user.rights?.[m])),
          ...(admin ? ["Users"] : []),
          "Settings",
        ],
    todayStr = todayDate(),
    range = periodRange(period, day, from),
    ms = d.Masters || [],
    projects = d.Projects || [],
    units = d.Units || [],
    customers = d.Customers || [],
    bookings = d.Bookings || [],
    employees = d.Employees || [],
    stock = d.Stock || [],
    mastersOf = (type) => ms.filter((m) => m.type === type && m.active !== false),
    masterName = (id) => ms.find((m) => m.id === id)?.name || "—",
    projectLabel = (id) => projects.find((p) => p.id === id)?.name || "—",
    customerLabel = (id) => customers.find((c) => c.id === id)?.name || "—",
    unitLabelLocal = (id) => {
      const u = units.find((x) => x.id === id);
      if (!u) return "—";
      const p = projects.find((x) => x.id === u.project);
      return `${p?.name || ""} · ${u.tower ? u.tower + " / " : ""}${u.unitNo}`;
    },
    expenseCategories = mastersOf("Expense").map((m) => m.name),
    unitTypes = mastersOf("UnitType").map((m) => m.name),
    leadSources = mastersOf("LeadSource").map((m) => m.name),
    materialMasters = mastersOf("Material"),
    vehicleMasters = mastersOf("Vehicle").map((m) => m.name),
    set = (k, v) => F((prev) => ({ ...prev, [k]: v }));

  function open(action, row = {}) {
    E("");
    const defaults = {
      "New master": { type: "Supplier", amount: 0 },
      "New project": { type: "Residential", status: "Planning", startDate: todayStr, budget: 0, landArea: 0 },
      "New unit": { type: unitTypes[0] || "2BHK", status: "Available" },
      "New lead": { source: leadSources[0] || "Website", stage: "New", budgetMin: 0, budgetMax: 0, followUp: addDays(todayStr, 2) },
      "New customer": {},
      "New booking": { paymentPlan: "Construction Linked", brokeragePercent: 0, nextDueAmount: 0 },
      "Record payment": { mode: "Bank Transfer" },
      "New milestone": { category: "Structure", status: "Planned", progress: 0, plannedStart: todayStr, plannedEnd: addDays(todayStr, 7), cost: 0 },
      "Purchase order": { charges: 0, paid: 0 },
      "Stock adjustment": { adjustment: "Write-off", qty: 1 },
      "New expense": { type: "Fixed", paidStatus: "Paid", category: expenseCategories[0] || "Other" },
      "Vehicle expense": { type: "Diesel", litres: 0, distance: 0, name: vehicleMasters[0] || "" },
      "Maintenance job": { type: "Service", dueDate: addDays(todayStr, 7), cost: 0 },
      "New employee": { amount: 0 },
      "Pay salary": { month: todayStr.slice(0, 7) },
      "Add user": { rights: {} },
      "Onboard company": { mode: "Local" },
      Receive: { extra: 0 },
    };
    const extra = action === "Update" && page === "Expenses" ? { paidStatus: (row.paid || 0) >= row.amount ? "Paid" : "Unpaid" } : {};
    F({ action, date: todayStr, month: todayStr.slice(0, 7), ...(defaults[action] || {}), ...row, ...extra });
  }

  function field(k, label, type = "text", optional = false, initial) {
    return (
      <label key={k}>
        {label}
        <input
          type={type}
          required={!optional}
          min={type === "number" ? 0 : undefined}
          step="any"
          value={f[k] ?? initial ?? ""}
          onChange={(e) => set(k, e.target.value)}
        />
      </label>
    );
  }
  const num = (k, l, optional = false, initial) => field(k, l, "number", optional, initial);
  function select(k, l, choices, optional = false, onChange) {
    const choose = (v) => {
      if (onChange) onChange(v);
      else set(k, v);
    };
    const searchable = ["supplier", "material", "customer", "unit", "booking", "project"].includes(k) && choices.length > 1;
    if (searchable)
      return (
        <LookupSelect
          key={k}
          label={l}
          value={f[k] ?? ""}
          choices={choices.map((v) => (Array.isArray(v) ? v : [v, v]))}
          optional={optional}
          onChange={choose}
        />
      );
    return (
      <label key={k}>
        {l}
        <select
          required={!optional}
          value={f[k] ?? ""}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">{optional ? "None" : "Select…"}</option>
          {choices.map((v) => {
            const [id, name] = Array.isArray(v) ? v : [v, v];
            return (
              <option value={id} key={id}>
                {name}
              </option>
            );
          })}
        </select>
      </label>
    );
  }

  const authFields = (
    <>
      <label>
        Username
        <input name="login" required autoComplete="off" />
      </label>
      <label>
        Password
        <input type="password" name="password" required minLength={10} autoComplete="new-password" />
      </label>
    </>
  );

  function fields() {
    const a = f.action;
    if (a === "Deactivate master" || a === "Reactivate master")
      return (
        <p>
          {a === "Deactivate master" ? "Deactivate" : "Reactivate"} <b>{f.name}</b> in <b>{f.type}</b> masters? Deactivated masters stay on
          existing records but cannot be selected for new entries.
        </p>
      );
    if (a === "Delete master")
      return (
        <p>
          Delete <b>{f.name}</b> from <b>{f.type}</b> masters? This cannot be undone. Masters already used by transactions, stock, bookings or
          records cannot be deleted — deactivate them instead.
        </p>
      );
    if (a === "Unblock")
      return (
        <p>
          Release the block on unit <b>{f.unitNo}</b>? It will become available for booking again.
        </p>
      );
    if (a === "Reactivate")
      return (
        <p>
          Reactivate <b>{f.name}</b> as an active employee?
        </p>
      );
    if (a === "Convert to customer")
      return (
        <p>
          Convert <b>{f.name}</b> ({f.phone}) into a customer? An existing customer with the same phone number is reused and the lead moves to
          Negotiation.
        </p>
      );
    if (a === "Business details")
      return (
        <>
          <p>Used on booking documents, receipts and printed reports.</p>
          {field("gstin", "GSTIN · 15 letters or numbers", "text", true)}
          {field("state", "State", "text", true)}
          {field("rera", "RERA registration number", "text", true)}
          {field("invoicePrefix", "Invoice / receipt prefix", "text", true, "INV")}
          {field("address", "Business address", "text", true)}
          {field("phone", "Business phone", "text", true)}
          {field("email", "Business email", "text", true)}
        </>
      );
    if (a === "Bank details")
      return (
        <section>
          <b>{f.name}</b>
          <p>{f.bank}</p>
          <p>Account {f.account || "••••"}</p>
          {f.ifsc && <p>IFSC {f.ifsc}</p>}
        </section>
      );
    if (a === "Directory record")
      return (
        <>
          <p>Copy this record into Register offline company in the central owner directory. Repeat to refresh the recorded user count.</p>
          <textarea
            readOnly
            rows={8}
            style={{ width: "100%" }}
            onFocus={(e) => e.target.select()}
            value={JSON.stringify({
              id: f.id,
              name: f.name,
              city: f.city || "",
              phone: f.phone || "",
              created: f.created,
              mode: "Local",
              users: f.users,
            })}
          />
        </>
      );
    if (a === "Register offline company") return field("record", "Paste directory record from local owner");
    if (a === "Mark paid" || a === "Mark unpaid")
      return (
        <p>
          {a === "Mark paid" ? "Mark this expense as paid?" : "Mark this expense as unpaid?"} <b>{f.name}</b> · {money(f.amount)}
        </p>
      );
    if (a === "Complete" && page === "Maintenance") {
      return (
        <>
          <p>
            Complete <b>{f.asset}</b> · {f.type}
            {f.vendor ? " · " + f.vendor : ""}
          </p>
          {field("completed", "Completed date", "date", true, todayStr)}
          {num("cost", "Final cost ₹", true, f.cost ?? 0)}
          {field("note", "Completion note", "text", true)}
        </>
      );
    }
    if (a === "Receive") {
      const remaining = round((f.qty || 0) - (f.received || 0));
      const previewLanded = f.qty ? round((f.rate || 0) + (f.charges || 0) / f.qty + (Number(f.extra) || 0) / (Number(f.receiveQty) || 1)) : 0;
      return (
        <>
          <p>
            Remaining <b>{remaining}</b> {f.unit || "units"} on {f.poNumber || "this purchase order"} from <b>{masterName(f.supplier)}</b>.
          </p>
          {num("receiveQty", "Received quantity", false, remaining)}
          {num("extra", "Additional delivery / other ₹")}
          <p>
            Base {money(f.rate)} · Landed <b>{money(previewLanded)}</b> per unit for this receipt. Order charges are allocated across the ordered
            quantity.
          </p>
        </>
      );
    }
    if (a === "Pay supplier") {
      const due = round((f.total || 0) - (f.paid || 0));
      return (
        <>
          <p>
            Outstanding payable <b>{money(due)}</b> to <b>{masterName(f.supplier)}</b>.
          </p>
          {num("amount", "Payment ₹", false, due)}
          {select("mode", "Method", ["Bank Transfer", "Cheque", "NEFT", "RTGS", "UPI", "Cash", "Card"])}
          {field("reference", "Reference", "text", true)}
        </>
      );
    }
    if (a === "Pay salary")
      return (
        <>
          {select(
            "employee",
            "Employee",
            employees.filter((e) => e.active !== false).map((e) => [e.id, `${e.name} · ${money(e.amount)}/month`]),
            false,
            (v) => {
              const emp = employees.find((e) => e.id === v);
              F((prev) => ({ ...prev, employee: v, amount: emp?.amount ?? prev.amount }));
            },
          )}
          {field("month", "Salary month", "month")}
          {num("amount", "Amount ₹")}
          {field("note", "Note", "text", true)}
        </>
      );
    if (a === "Record exit")
      return (
        <>
          <p>
            Stop including <b>{f.name}</b> in monthly salary commitments after the exit month.
          </p>
          {field("exit", "Last working day", "date")}
          {field("exitReason", "Reason", "text", true)}
        </>
      );
    if (a === "Reverse receipt") {
      return (
        <>
          <p>
            Reverse receipt <b>#{f.number}</b> of <b>{money(f.amount)}</b> recorded on {f.date}? The booking's paid amount and outstanding balance
            will be recalculated. The receipt stays in history as reversed.
          </p>
          {field("reverseReason", "Reason for reversal")}
        </>
      );
    }
    if (a === "Sign agreement")
      return (
        <>
          <p>
            Booking <b>#{f.number}</b> · {customerLabel(f.customer)} · agreement value <b>{money(f.value)}</b>
          </p>
          {field("agreementNo", "Agreement number")}
          {field("agreementDate", "Agreement date", "date", false, todayStr)}
        </>
      );
    if (a === "Register" && page === "Bookings")
      return (
        <>
          <p>
            Register booking <b>#{f.number}</b> for {customerLabel(f.customer)} · {unitLabelLocal(f.unit)}. The unit will be marked Sold.
          </p>
          {field("registryNo", "Registry / sale deed number")}
          {field("registryDate", "Registry date", "date", false, todayStr)}
          {num("registrationCost", "Registration & stamp duty cost ₹", true, 0)}
        </>
      );
    if (a === "Handover")
      return (
        <>
          <p>
            Hand over unit {unitLabelLocal(f.unit)} to {customerLabel(f.customer)}? The booking and unit will be marked Handed Over.
          </p>
          {field("handoverDate", "Handover date", "date", false, todayStr)}
          {field("handoverNote", "Handover note", "text", true)}
        </>
      );
    if (a === "Cancel booking")
      return (
        <>
          <p>
            Cancel booking <b>#{f.number}</b> for {customerLabel(f.customer)}? The unit will be released as Available. Recorded receipts remain in
            the payment register for audit.
          </p>
          {field("cancelReason", "Cancellation reason")}
        </>
      );
    if (a === "Block")
      return (
        <>
          <p>
            Block unit <b>{f.unitNo}</b> · {projectLabel(f.project)} ({f.type}) to hold it for a buyer.
          </p>
          {field("blockReason", "Blocking reason")}
          {field("blockedUntil", "Blocked until", "date", true)}
        </>
      );
    if (a === "Log follow-up")
      return (
        <>
          <p>
            Follow-up for <b>{f.name}</b> · current stage {f.stage || "New"}
          </p>
          {select("stage", "Stage", model.leadStages)}
          {field("followUp", "Next follow-up", "date", true)}
          {field("note", "Follow-up note")}
        </>
      );
    if (a === "Mark lost") {
      return (
        <>
          <p>
            Mark <b>{f.name}</b> as lost? Lost leads cannot be converted unless reopened by logging a new follow-up.
          </p>
          {field("lostReason", "Reason")}
        </>
      );
    }
    if (a === "Complete milestone")
      return (
        <>
          <p>
            Complete <b>{f.title}</b> · {projectLabel(f.project)}. Completion sets progress to 100%.
          </p>
          {field("actualEnd", "Actual end date", "date", false, todayStr)}
          {num("cost", "Final cost ₹", true, f.cost ?? 0)}
          {field("notes", "Notes", "text", true)}
        </>
      );
    if (a === "Update progress") {
      return (
        <>
          <p>
            Update site progress for <b>{f.title}</b> · {projectLabel(f.project)}
          </p>
          {num("progress", "Progress %")}
          {select("status", "Status", model.constructionStatuses)}
          {num("cost", "Cost incurred ₹", true, f.cost ?? 0)}
          {field("actualEnd", "Actual end date", "date", true, f.actualEnd || "")}
          {field("notes", "Notes", "text", true)}
        </>
      );
    }

    switch (page) {
      case "Clients":
        return (
          <>
            {field("name", "Company name")}
            {field("phone", "Contact phone")}
            {field("city", "City")}
            {select("mode", "Installation", ["Local", "Cloud"])}
            <h3>Company administrator</h3>
            {authFields}
          </>
        );
      case "Users":
        return (
          <>
            {!f.id && authFields}
            {f.id && <p>Set module access for <b>{f.login}</b>. Write includes read.</p>}
            {model.modules.map((m) => (
              <label key={m}>
                {m}
                <select value={f.rights?.[m] || "None"} onChange={(e) => set("rights", { ...(f.rights || {}), [m]: e.target.value })}>
                  <option>None</option>
                  <option>Read</option>
                  <option>Write</option>
                </select>
              </label>
            ))}
          </>
        );
      case "Masters": {
        const type = f.id ? f.type : f.type || "Supplier";
        return (
          <>
            {!f.id && select("type", "Master category", model.masterTypes, false, (v) => F((prev) => ({ ...prev, type: v, amount: 0, unit: v === "Material" ? prev.unit || "nos" : prev.unit })))}
            {f.id && (
              <p>
                Category <b>{type}</b>
              </p>
            )}
            {field("name", "Name")}
            {type === "Rate" && num("amount", "Rate / default value")}
            {type === "Material" && select("unit", "Stock unit", model.materialUnits, false, (v) => set("unit", v))}
            {type === "Supplier" && (
              <>
                {field("gstin", "GSTIN (optional)", "text", true)}
                {field("state", "State (optional)", "text", true)}
                {field("phone", "Phone (optional)", "text", true)}
                {field("address", "Address (optional)", "text", true)}
              </>
            )}
            {type === "UnitType" && <p>Unit types are used for inventory and lead preferences.</p>}
            {type === "LeadSource" && <p>Lead sources are used to classify sales enquiries.</p>}
            {type === "Expense" && <p>Expense categories group business expenses and reports.</p>}
            {type === "Vehicle" && <p>Vehicles are available for fleet expenses and maintenance tracking.</p>}
          </>
        );
      }
      case "Projects":
        return (
          <>
            {field("name", "Project name")}
            {field("code", "Project code")}
            {select("type", "Project type", model.projectTypes)}
            {select("status", "Status", model.projectStatuses)}
            {field("location", "Location / address", "text", true)}
            {field("city", "City", "text", true)}
            {field("state", "State", "text", true)}
            {field("reraNo", "RERA registration (optional)", "text", true)}
            {field("startDate", "Start date", "date")}
            {field("endDate", "Target completion", "date", true)}
            {num("landArea", "Land area (sqft / acre)", true, 0)}
            {num("budget", "Project budget ₹", true, 0)}
            {field("notes", "Notes", "text", true)}
          </>
        );
      case "Units": {
        const built = Number(f.builtUpArea || f.carpetArea || 0),
          base = round(Number(f.pricePerSqft || 0) * built);
        return (
          <>
            {!projects.length && <p>Add a project in Projects before creating units.</p>}
            {select("project", "Project", projects.map((p) => [p.id, `${p.name} · ${p.code}`]))}
            {field("unitNo", "Unit number")}
            {field("tower", "Tower / block", "text", true)}
            {field("floor", "Floor", "text", true)}
            {select("type", "Unit type", unitTypes)}
            {num("carpetArea", "Carpet area sqft")}
            {num("builtUpArea", "Built-up area sqft (optional)", true)}
            {num("pricePerSqft", "Rate per sqft ₹")}
            {field("facing", "Facing", "text", true)}
            {field("parking", "Parking", "text", true)}
            {field("notes", "Notes", "text", true)}
            {built > 0 && Number(f.pricePerSqft) > 0 && (
              <p>
                Base price <b>{money(base)}</b> ({built} sqft × {money(f.pricePerSqft)})
              </p>
            )}
          </>
        );
      }
      case "Leads":
        return (
          <>
            {field("name", "Lead name")}
            {field("phone", "Phone")}
            {field("email", "Email (optional)", "text", true)}
            {select("source", "Lead source", leadSources)}
            {select("project", "Interested project", projects.map((p) => [p.id, p.name]), true)}
            {select("unitType", "Unit preference", unitTypes, true)}
            {num("budgetMin", "Budget from ₹", true, 0)}
            {num("budgetMax", "Budget to ₹", true, 0)}
            {select("stage", "Stage", model.leadStages)}
            {field("assignedTo", "Assigned to (optional)", "text", true)}
            {field("followUp", "Next follow-up", "date", true)}
            {field("notes", "Notes", "text", true)}
          </>
        );
      case "Customers":
        return (
          <>
            {field("name", "Customer name")}
            {field("phone", "Phone")}
            {field("email", "Email (optional)", "text", true)}
            {field("pan", "PAN (optional)", "text", true)}
            {field("aadhaar", "Aadhaar (optional)", "text", true)}
            {field("address", "Address (optional)", "text", true)}
            {field("city", "City (optional)", "text", true)}
            {field("state", "State (optional)", "text", true)}
            {field("notes", "Notes (optional)", "text", true)}
          </>
        );
      case "Bookings": {
        if (f.action === "New booking") {
          const openUnits = units.filter((u) => ["Available", "Blocked"].includes(u.status));
          return (
            <>
              {!openUnits.length && <p>No available unit is ready for booking. Add units in Unit inventory first.</p>}
              {!customers.length && <p>No customer is set up yet. Add a customer or convert a lead first.</p>}
              {select(
                "unit",
                "Unit",
                openUnits.map((u) => [
                  u.id,
                  `${projectLabel(u.project)} · ${u.tower ? u.tower + " / " : ""}${u.unitNo} · ${u.type} · ${money(u.basePrice)} · ${u.status}`,
                ]),
                false,
                (v) => {
                  const u = units.find((x) => x.id === v);
                  F((prev) => ({ ...prev, unit: v, value: u?.basePrice ?? prev.value ?? 0 }));
                },
              )}
              {select("customer", "Customer", customers.map((c) => [c.id, `${c.name} · ${c.phone}`]))}
              {field("date", "Booking date", "date")}
              {num("value", "Agreement value ₹")}
              {select("paymentPlan", "Payment plan", model.paymentPlans)}
              {field("salesAgent", "Sales agent (optional)", "text", true)}
              {num("brokeragePercent", "Brokerage %", true, 0)}
              {field("nextDueDate", "Next due date", "date", true)}
              {num("nextDueAmount", "Next due amount ₹", true, 0)}
              {field("notes", "Notes", "text", true)}
            </>
          );
        }
        return (
          <>
            <p>
              Booking <b>#{f.number}</b> · {customerLabel(f.customer)} · {unitLabelLocal(f.unit)}
            </p>
            {field("date", "Booking date", "date")}
            {num("value", "Agreement value ₹")}
            {select("paymentPlan", "Payment plan", model.paymentPlans)}
            {field("salesAgent", "Sales agent (optional)", "text", true)}
            {num("brokeragePercent", "Brokerage %", true, 0)}
            {field("nextDueDate", "Next due date", "date", true)}
            {num("nextDueAmount", "Next due amount ₹", true, 0)}
            {field("notes", "Notes", "text", true)}
          </>
        );
      }
      case "Payments": {
        const openBookings = bookings.filter((b) => ["Booked", "Agreement Signed", "Registered"].includes(b.status) && model.bookingBalance(b) > 0),
          selected = bookings.find((b) => b.id === f.booking);
        return (
          <>
            {!openBookings.length && <p>No booking has an outstanding balance. Create a booking first.</p>}
            {select(
              "booking",
              "Booking",
              openBookings.map((b) => [b.id, `#${b.number} · ${customerLabel(b.customer)} · ${unitLabelLocal(b.unit)} · Due ${money(model.bookingBalance(b))}`]),
              false,
              (v) => {
                const b = bookings.find((x) => x.id === v);
                F((prev) => ({ ...prev, booking: v, amount: b ? model.bookingBalance(b) : prev.amount }));
              },
            )}
            {selected && (
              <p className="module-note">
                Outstanding {money(model.bookingBalance(selected))} · agreement value {money(selected.value)} · already received {money(selected.paid)}
              </p>
            )}
            {field("date", "Payment date", "date")}
            {num("amount", "Amount received ₹")}
            {select("mode", "Payment mode", model.paymentModes)}
            {field("reference", "Reference / UTR / cheque no.", "text", true)}
            {field("note", "Note", "text", true)}
          </>
        );
      }
      case "Construction":
        return (
          <>
            {select("project", "Project", projects.map((p) => [p.id, `${p.name} · ${p.code}`]))}
            {field("title", "Milestone title")}
            {select("category", "Category", model.constructionCategories)}
            {field("plannedStart", "Planned start", "date")}
            {field("plannedEnd", "Planned end", "date", true)}
            {select("status", "Status", model.constructionStatuses)}
            {num("progress", "Progress %", true, 0)}
            {num("cost", "Budget / cost ₹", true, 0)}
            {field("notes", "Notes", "text", true)}
          </>
        );
      case "Purchase": {
        const total = round(Number(f.qty || 0) * Number(f.rate || 0) + Number(f.charges || 0));
        return (
          <>
            {!mastersOf("Supplier").length && <p>No supplier is set up yet. Add a Supplier in Masters before creating a purchase order.</p>}
            {!mastersOf("Material").length && <p>No material is set up yet. Add a Material in Masters before creating a purchase order.</p>}
            {select("supplier", "Supplier", mastersOf("Supplier").map((m) => [m.id, m.name]))}
            {select(
              "material",
              "Material",
              materialMasters.map((m) => [m.id, `${m.name} · ${m.unit || "nos"} · stock ${round(stock.find((s) => s.id === m.id)?.qty || 0)}`]),
            )}
            {select("project", "Project / site", projects.map((p) => [p.id, p.name]), true)}
            {field("date", "Order date", "date")}
            {num("qty", "Quantity")}
            {num("rate", "Rate per unit ₹")}
            {num("charges", "Freight / other charges ₹", true, 0)}
            {num("paid", "Advance paid ₹", true, 0)}
            {field("notes", "Notes", "text", true)}
            {Number(f.qty) > 0 && (
              <p>
                Order total <b>{money(total)}</b>
              </p>
            )}
          </>
        );
      }
      case "Stock":
        return (
          <>
            {select(
              "item",
              "Material",
              materialMasters.map((m) => [m.id, `${m.name} · ${round(stock.find((s) => s.id === m.id)?.qty || 0)} ${m.unit || "nos"} available`]),
            )}
            {select("adjustment", "Adjustment", ["Add stock", "Write-off", "Issue to site"])}
            {num("qty", "Quantity", false, 1)}
            {f.adjustment === "Add stock" && num("cost", "Cost ₹ per unit (optional)", true)}
            {f.adjustment === "Issue to site" && select("project", "Project / site", projects.map((p) => [p.id, p.name]))}
            {field("reason", "Reason")}
            {field("note", "Note", "text", true)}
            <p>Write-offs and site issues reduce stock with a reason. Added stock is valued at the entered cost or the current weighted cost.</p>
          </>
        );
      case "Expenses": {
        return (
          <>
            {field("name", "Description")}
            {select("category", "Category", expenseCategories)}
            {select("type", "Type", ["Fixed", "EMI", "Extra"])}
            {f.type === "EMI" && field("loan", "Lender, loan reference and principal", "text", true)}
            {f.type !== "Extra" && field("until", "Recurring through (month)", "month", true)}
            {num("amount", "Amount ₹")}
            {select("paidStatus", "Payment status", ["Paid", "Unpaid"])}
            {field("voucher", "Voucher reference (optional)", "text", true)}
          </>
        );
      }
      case "Vehicles": {
        const kmpl = Number(f.litres) > 0 ? round(Number(f.distance || 0) / Number(f.litres)) : 0;
        return (
          <>
            {!vehicleMasters.length && <p>No vehicle is set up yet. Add a Vehicle in Masters before adding vehicle expenses.</p>}
            {select("name", "Vehicle", vehicleMasters)}
            {select("type", "Category", model.vehicleCategories)}
            {f.type === "Diesel" && (
              <>
                {num("litres", "Litres")}
                {num("distance", "Distance since last refill (km)", true, 0)}
                {Number(f.litres) > 0 && (
                  <p>
                    {money((Number(f.amount) || 0) / Number(f.litres))}/litre · {kmpl} km/litre
                  </p>
                )}
              </>
            )}
            {num("amount", "Expense ₹")}
            {field("note", "Details", "text", true)}
          </>
        );
      }
      case "Maintenance":
        return (
          <>
            {field("asset", "Vehicle, machine or site asset")}
            {select("type", "Job type", model.maintenanceTypes)}
            {field("dueDate", "Due date", "date")}
            {num("cost", "Estimated / actual cost ₹", true, 0)}
            {field("vendor", "Vendor / technician", "text", true)}
            {field("note", "Notes", "text", true)}
          </>
        );
      case "Employees":
        return (
          <>
            {field("name", "Employee name")}
            {field("job", "Role")}
            {field("phone", "Phone")}
            {num("amount", "Monthly salary ₹")}
            {field("bank", "Bank", "text", true)}
            {field("account", "Account number", "text", true)}
            {field("ifsc", "IFSC", "text", true)}
          </>
        );
      default:
        return null;
    }
  }

  const columns = {
    Projects: [
      { key: "code", label: "Code" },
      { key: "name", label: "Project" },
      { key: "type", label: "Type" },
      { key: "status", label: "Status", format: "pill" },
      { key: "location", label: "Location", value: (p) => [p.location, p.city].filter(Boolean).join(", ") || "—" },
      { key: "units", label: "Units", value: (p) => units.filter((u) => u.project === p.id).length },
      { key: "available", label: "Available", value: (p) => units.filter((u) => u.project === p.id && u.status === "Available").length },
      { key: "progress", label: "Progress", value: (p) => model.projectProgress(d, p.id), format: (v) => `${v}%` },
      { key: "budget", label: "Budget", format: "money" },
    ],
    Units: [
      { key: "project", label: "Project", value: (u) => projectLabel(u.project) },
      { key: "unitNo", label: "Unit" },
      { key: "tower", label: "Tower / floor", value: (u) => [u.tower, u.floor ? "Floor " + u.floor : ""].filter(Boolean).join(" · ") || "—" },
      { key: "type", label: "Type" },
      { key: "carpetArea", label: "Carpet sqft", format: "number" },
      { key: "builtUpArea", label: "Built-up sqft", format: "number" },
      { key: "pricePerSqft", label: "Rate/sqft", format: "money" },
      { key: "basePrice", label: "Base price", format: "money" },
      { key: "status", label: "Status", format: "pill" },
    ],
    Leads: [
      { key: "number", label: "No.", format: "docnumber" },
      { key: "name", label: "Lead" },
      { key: "phone", label: "Phone" },
      { key: "source", label: "Source" },
      { key: "project", label: "Project", value: (l) => (l.project ? projectLabel(l.project) : "—") },
      { key: "unitType", label: "Preference", value: (l) => l.unitType || "—" },
      {
        key: "budget",
        label: "Budget",
        value: (l) => (l.budgetMin || l.budgetMax ? `${l.budgetMin ? money(l.budgetMin) : "—"} – ${l.budgetMax ? money(l.budgetMax) : "—"}` : "—"),
      },
      { key: "stage", label: "Stage", format: "pill" },
      { key: "assignedTo", label: "Assigned", value: (l) => l.assignedTo || "—" },
      { key: "followUp", label: "Follow-up", value: (l) => l.followUp || "—" },
    ],
    Customers: [
      { key: "number", label: "No.", format: "docnumber" },
      { key: "name", label: "Customer" },
      { key: "phone", label: "Phone" },
      { key: "email", label: "Email", value: (c) => c.email || "—" },
      { key: "city", label: "City", value: (c) => c.city || "—" },
      { key: "pan", label: "PAN", value: (c) => c.pan || "—" },
    ],
    Bookings: [
      { key: "number", label: "No.", format: "docnumber" },
      { key: "date", label: "Date" },
      { key: "project", label: "Project", value: (b) => projectLabel(b.project) },
      { key: "unit", label: "Unit", value: (b) => unitLabelLocal(b.unit) },
      { key: "customer", label: "Customer", value: (b) => customerLabel(b.customer) },
      { key: "value", label: "Value", format: "money" },
      { key: "paid", label: "Received", format: "money" },
      { key: "balance", label: "Balance", value: (b) => model.bookingBalance(b), format: "money" },
      { key: "status", label: "Status", format: "pill" },
      { key: "nextDueDate", label: "Next due", value: (b) => b.nextDueDate || "—" },
    ],
    Payments: [
      { key: "number", label: "No.", format: "docnumber" },
      { key: "date", label: "Date" },
      { key: "customer", label: "Customer", value: (p) => customerLabel(p.customer) },
      { key: "booking", label: "Booking", value: (p) => "#" + (bookings.find((b) => b.id === p.booking)?.number || "—") },
      { key: "unit", label: "Unit", value: (p) => unitLabelLocal(p.unit) },
      { key: "amount", label: "Amount", format: "money" },
      { key: "mode", label: "Mode" },
      { key: "reference", label: "Reference", value: (p) => p.reference || "—" },
      { key: "status", label: "Status", value: (p) => (p.reversed ? "Reversed" : "Received"), format: "pill" },
    ],
    Construction: [
      { key: "project", label: "Project", value: (c) => projectLabel(c.project) },
      { key: "title", label: "Milestone" },
      { key: "category", label: "Category" },
      { key: "plannedStart", label: "Planned start" },
      { key: "plannedEnd", label: "Planned end", value: (c) => c.plannedEnd || "—" },
      { key: "progress", label: "Progress", value: (c) => c.progress ?? 0, format: (v) => `${v}%` },
      { key: "cost", label: "Cost", format: "money" },
      { key: "status", label: "Status", format: "pill" },
    ],
    Purchase: [
      { key: "number", label: "No.", format: "docnumber" },
      { key: "date", label: "Date" },
      { key: "supplier", label: "Supplier", value: (p) => masterName(p.supplier) },
      { key: "material", label: "Material", value: (p) => masterName(p.material) },
      { key: "project", label: "Project", value: (p) => (p.project ? projectLabel(p.project) : "—") },
      { key: "qty", label: "Qty", format: "number" },
      { key: "rate", label: "Rate", format: "money" },
      { key: "total", label: "Total", format: "money" },
      { key: "paid", label: "Paid", format: "money" },
      { key: "balance", label: "Payable", value: (p) => round((p.total || 0) - (p.paid || 0)), format: "money" },
      {
        key: "status",
        label: "Status",
        value: (p) => (p.received >= p.qty ? "Received" : p.received > 0 ? "Part received" : "Ordered"),
        format: "pill",
      },
    ],
    Stock: [
      { key: "name", label: "Material" },
      { key: "unit", label: "Unit", value: (s) => materialMasters.find((m) => m.id === s.id)?.unit || "nos" },
      { key: "qty", label: "Available", format: "number" },
      { key: "cost", label: "Cost / unit", format: "money" },
      { key: "valuation", label: "Value", value: (s) => round((s.cost || 0) * (s.qty || 0)), format: "money" },
    ],
    Expenses: [
      { key: "name", label: "Description" },
      { key: "date", label: "Date" },
      { key: "type", label: "Type" },
      { key: "category", label: "Category" },
      { key: "until", label: "Through", value: (e) => e.until || "—" },
      { key: "amount", label: "Amount", format: "money" },
      { key: "paid", label: "Paid", format: "money" },
      { key: "voucher", label: "Voucher", value: (e) => e.voucher || "—" },
      { key: "status", label: "Status", value: (e) => (e.paid >= e.amount ? "Paid" : "Unpaid"), format: "pill" },
    ],
    Vehicles: [
      { key: "name", label: "Vehicle" },
      { key: "date", label: "Date" },
      { key: "type", label: "Category" },
      { key: "litres", label: "Litres", format: "number" },
      { key: "distance", label: "Distance", format: "number" },
      { key: "amount", label: "Expense", format: "money" },
      { key: "note", label: "Details", value: (v) => v.note || "—" },
    ],
    Maintenance: [
      { key: "asset", label: "Asset" },
      { key: "type", label: "Type" },
      { key: "dueDate", label: "Due", value: (m) => m.dueDate || "—" },
      { key: "cost", label: "Cost", format: "money" },
      { key: "vendor", label: "Vendor", value: (m) => m.vendor || "—" },
      { key: "status", label: "Status", format: "pill" },
      { key: "completed", label: "Completed", value: (m) => m.completed || "—" },
    ],
    Employees: [
      { key: "name", label: "Employee" },
      { key: "job", label: "Role" },
      { key: "phone", label: "Phone" },
      { key: "bank", label: "Bank", value: (e) => e.bank || "—" },
      { key: "amount", label: "Monthly salary", format: "money" },
      { key: "status", label: "Status", value: (e) => (e.active === false ? "Exited" : "Active"), format: "pill" },
    ],
    Masters: [
      { key: "name", label: "Name" },
      { key: "type", label: "Category" },
      { key: "amount", label: "Rate / value", value: (m) => (m.type === "Rate" ? m.amount : "—"), format: (v) => (typeof v === "number" ? money(v) : v) },
      { key: "unit", label: "Unit", value: (m) => (m.type === "Material" ? m.unit || "nos" : "—") },
      { key: "status", label: "Status", value: (m) => (m.active === false ? "Inactive" : "Active"), format: "pill" },
    ],
    Users: [
      { key: "login", label: "Username" },
      { key: "role", label: "Role" },
      {
        key: "grants",
        label: "Access",
        value: (u) => (u.role === "Admin" ? "All modules" : Object.values(u.rights || {}).filter((x) => x !== "None" && x !== "").length + " modules"),
      },
    ],
    Clients: [
      { key: "name", label: "Company" },
      { key: "city", label: "City", value: (c) => c.city || "—" },
      { key: "phone", label: "Contact", value: (c) => c.phone || "—" },
      { key: "mode", label: "Installation" },
      { key: "created", label: "Onboarded" },
      { key: "users", label: "Users" },
      { key: "channel", label: "Record", value: (c) => (c.offline ? "Offline directory record" : "Online account") },
    ],
  };

  function summaryFor(p, data) {
    if (p === "Projects")
      return (
        <>
          Projects <b>{data.length}</b> Active <b>{data.filter((x) => x.status === "Ongoing").length}</b> Completed <b>{data.filter((x) => x.status === "Completed").length}</b>
        </>
      );
    if (p === "Units") {
      const c = model.unitCounts(data);
      return (
        <>
          Available <b>{c.Available}</b> Blocked <b>{c.Blocked}</b> Booked <b>{c.Booked}</b> Sold <b>{c.Sold}</b> Handed over <b>{c["Handed Over"]}</b>
        </>
      );
    }
    if (p === "Leads") {
      const f = model.leadFunnel(data);
      return (
        <>
          Open leads <b>{data.filter((l) => !["Booked", "Lost"].includes(l.stage)).length}</b> Site visits <b>{f["Site Visit"]}</b> Negotiation <b>{f.Negotiation}</b> Booked{" "}
          <b>{f.Booked}</b> Lost <b>{f.Lost}</b>
        </>
      );
    }
    if (p === "Customers") return <><span>Customers <b>{data.length}</b></span></>;
    if (p === "Bookings") {
      const active = model.activeBookings({ Bookings: data });
      return (
        <>
          Active <b>{active.length}</b> Agreement value <b>{money(sum(active, (b) => b.value))}</b> Received <b>{money(sum(active, (b) => b.paid))}</b> Outstanding{" "}
          <b>{money(sum(active, (b) => model.bookingBalance(b)))}</b>
        </>
      );
    }
    if (p === "Payments") {
      const valid = data.filter((x) => !x.reversed);
      return (
        <>
          Receipts <b>{valid.length}</b> Collected <b>{money(sum(valid, (x) => x.amount))}</b> Reversed <b>{data.filter((x) => x.reversed).length}</b>
        </>
      );
    }
    if (p === "Construction")
      return (
        <>
          Milestones <b>{data.length}</b> Completed <b>{data.filter((x) => x.status === "Completed").length}</b> Cost <b>{money(sum(data, (x) => x.cost || 0))}</b>
        </>
      );
    if (p === "Purchase")
      return (
        <>
          Orders <b>{data.length}</b> Outstanding payable <b>{money(sum(data, (x) => Math.max(0, (x.total || 0) - (x.paid || 0))))}</b>
        </>
      );
    if (p === "Stock") return <><span>Stock value <b>{money(sum(data, (x) => (x.qty || 0) * (x.cost || 0)))}</b></span></>;
    if (p === "Expenses")
      return (
        <>
          Total <b>{money(sum(data, (x) => x.amount || 0))}</b> Unpaid <b>{money(sum(data.filter((x) => (x.paid || 0) < x.amount), (x) => x.amount - (x.paid || 0)))}</b> Unpaid count{" "}
          <b>{data.filter((x) => (x.paid || 0) < x.amount).length}</b>
        </>
      );
    if (p === "Vehicles") return <><span>Total spend <b>{money(sum(data, (x) => x.amount || 0))}</b></span></>;
    if (p === "Maintenance")
      return (
        <>
          Open jobs <b>{data.filter((x) => x.status !== "Completed").length}</b> Completed <b>{data.filter((x) => x.status === "Completed").length}</b> Open cost{" "}
          <b>{money(sum(data.filter((x) => x.status !== "Completed"), (x) => x.cost || 0))}</b>
        </>
      );
    if (p === "Employees")
      return (
        <>
          Monthly payroll <b>{money(sum(data, (x) => x.amount || 0))}</b> Active <b>{data.filter((x) => x.active !== false).length}</b> Exited{" "}
          <b>{data.filter((x) => x.active === false).length}</b>
        </>
      );
    if (p === "Masters")
      return (
        <>
          Active <b>{data.filter((x) => x.active !== false).length}</b> Inactive <b>{data.filter((x) => x.active === false).length}</b>
        </>
      );
    if (p === "Users") return <><span>Accounts <b>{data.length}</b></span></>;
    if (p === "Clients")
      return (
        <>
          Local <b>{data.filter((x) => x.mode === "Local").length}</b> Cloud <b>{data.filter((x) => x.mode === "Cloud").length}</b>
        </>
      );
    return null;
  }

  const dateFilterPages = ["Bookings", "Payments", "Purchase", "Construction", "Expenses", "Vehicles", "Maintenance"],
    dateFilterEnabled = dateFilterPages.includes(page),
    rowDate = (r) => String((page === "Maintenance" ? r.dueDate || r.completed : page === "Construction" ? r.plannedStart : r.date) || "").slice(0, 10),
    isPeriodScoped = ["Expenses", "Vehicles"].includes(page),
    data = d[page] || [],
    periodScoped = isPeriodScoped ? data.filter((r) => !r.date || (r.date >= range.from && r.date <= range.to)) : data,
    scoped = dateFilterEnabled && (dateFrom || dateTo)
      ? periodScoped.filter((r) => {
          const dt = rowDate(r);
          return (!dateFrom || dt >= dateFrom) && (!dateTo || dt <= dateTo);
        })
      : periodScoped,
    searchText = (r) => {
      let extra = "";
      if (page === "Units") extra = projectLabel(r.project);
      else if (page === "Leads") extra = r.project ? projectLabel(r.project) : "";
      else if (page === "Bookings") extra = `${customerLabel(r.customer)} ${unitLabelLocal(r.unit)} ${projectLabel(r.project)} ${r.status}`;
      else if (page === "Payments") extra = `${customerLabel(r.customer)} ${unitLabelLocal(r.unit)} ${r.reversed ? "Reversed" : "Received"}`;
      else if (page === "Purchase") extra = `${masterName(r.supplier)} ${masterName(r.material)} ${r.project ? projectLabel(r.project) : ""}`;
      else if (page === "Construction") extra = projectLabel(r.project);
      else if (page === "Employees") extra = r.active === false ? "Exited" : "Active";
      else if (page === "Expenses") extra = (r.paid || 0) >= r.amount ? "Paid" : "Unpaid";
      else if (page === "Masters") extra = r.active === false ? "Inactive" : "Active";
      return `${JSON.stringify({ ...r, number: r.number ? `#${r.number}` : undefined })} ${extra}`.toLowerCase();
    },
    rows = scoped.filter((r) => searchText(r).includes(search.toLowerCase()));

  function action(label, row = {}, primary = false) {
    return (
      <button className={"btn sm" + (primary ? " primary" : "")} key={label} type="button" onClick={() => open(label, row)}>
        {label}
      </button>
    );
  }

  function rowTools(r) {
    if (!write) return null;
    if (page === "Projects") return action("Update project", r);
    if (page === "Units")
      return (
        <>
          {r.status === "Available" && action("Block", { id: r.id, unitNo: r.unitNo, project: r.project, type: r.type })}
          {r.status === "Blocked" && action("Unblock", r)}
          {["Available", "Blocked"].includes(r.status) && action("Update unit", r)}
        </>
      );
    if (page === "Leads")
      return (
        <>
          {r.stage !== "Lost" && action("Update lead", r)}
          {r.stage !== "Lost" && action("Log follow-up", { id: r.id, name: r.name, stage: r.stage, followUp: r.followUp })}
          {r.stage !== "Lost" && action("Mark lost", { id: r.id, name: r.name })}
          {r.stage !== "Lost" && !r.customer && action("Convert to customer", r)}
        </>
      );
    if (page === "Customers") return action("Update customer", r);
    if (page === "Bookings") {
      if (r.status === "Booked")
        return (
          <>
            {action("Update", r)}
            {action("Sign agreement", r)}
            {action("Cancel booking", { id: r.id, number: r.number, customer: r.customer })}
          </>
        );
      if (r.status === "Agreement Signed")
        return (
          <>
            {action("Update", r)}
            {action("Register", { id: r.id, number: r.number, customer: r.customer, unit: r.unit })}
            {action("Cancel booking", { id: r.id, number: r.number, customer: r.customer })}
          </>
        );
      if (r.status === "Registered")
        return (
          <>
            {action("Handover", { id: r.id, unit: r.unit, customer: r.customer })}
            {action("Cancel booking", { id: r.id, number: r.number, customer: r.customer })}
          </>
        );
      return null;
    }
    if (page === "Payments") return !r.reversed ? action("Reverse receipt", r) : null;
    if (page === "Construction")
      return (
        <>
          {action("Update milestone", r)}
          {r.status !== "Completed" && action("Update progress", { id: r.id, title: r.title, project: r.project, progress: r.progress ?? 0, status: r.status, cost: r.cost ?? 0, actualEnd: r.actualEnd || "", notes: r.notes || "" })}
          {r.status !== "Completed" && action("Complete milestone", r)}
        </>
      );
    if (page === "Purchase")
      return (
        <>
          {r.received < r.qty &&
            action("Receive", {
              id: r.id,
              supplier: r.supplier,
              qty: r.qty,
              received: r.received || 0,
              rate: r.rate,
              charges: r.charges,
              unit: materialMasters.find((m) => m.id === r.material)?.unit || "units",
              poNumber: "PO-" + String(r.number).padStart(4, "0"),
              receiveQty: round(r.qty - (r.received || 0)),
            })}
          {(r.total || 0) > (r.paid || 0) && action("Pay supplier", { ...r, amount: round((r.total || 0) - (r.paid || 0)), mode: "Bank Transfer" })}
        </>
      );
    if (page === "Expenses")
      return (
        <>
          {action("Update", r)}
          {(r.paid || 0) >= r.amount ? action("Mark unpaid", r) : action("Mark paid", r)}
        </>
      );
    if (page === "Maintenance")
      return (
        <>
          {action("Update", r)}
          {r.status !== "Completed" && action("Complete", r)}
        </>
      );
    if (page === "Employees")
      return (
        <>
          {admin && action("Bank details", r)}
          {r.active !== false && action("Update", r)}
          {r.active !== false && action("Pay salary", { employee: r.id, amount: r.amount, month: todayStr.slice(0, 7) })}
          {r.active !== false && action("Record exit", r)}
          {r.active === false && action("Reactivate", r)}
          {r.active === false && action("Update", r)}
        </>
      );
    if (page === "Masters")
      return (
        <>
          {action("Update", r)}
          {r.active === false ? action("Reactivate master", r) : action("Deactivate master", r)}
          {action("Delete master", r)}
        </>
      );
    if (page === "Users") return r.role === "Staff" ? action("Permissions", r) : null;
    if (page === "Clients") return r.mode === "Local" && !r.offline ? action("Directory record", r) : null;
    return null;
  }

  function searchItems(data, allowedPages, query) {
    if (!query.trim()) return [];
    const q = query.toLowerCase(),
      items = [],
      add = (m, name, detail, filter = name) => {
        if (String(name || "").toLowerCase().includes(q) || String(detail || "").toLowerCase().includes(q)) items.push([m, { name, detail, filter }]);
      };
    for (const m of allowedPages) if (m.toLowerCase().includes(q)) items.push([m, m]);
    for (const p of data.Projects || []) add("Projects", p.name, `${p.code || ""} · Project`, p.name);
    for (const u of data.Units || [])
      add("Units", `${u.unitNo} · ${(data.Projects || []).find((p) => p.id === u.project)?.name || ""}`, `Unit · ${u.type || ""} · ${u.status || ""}`, u.unitNo);
    for (const l of data.Leads || []) add("Leads", l.name, `Lead · ${l.stage || ""} · ${l.source || ""}`, l.name);
    for (const c of data.Customers || []) add("Customers", c.name, `Customer · ${c.phone || ""}`, c.name);
    for (const b of data.Bookings || [])
      add("Bookings", `#${b.number}`, `Booking · ${(data.Customers || []).find((c) => c.id === b.customer)?.name || ""} · ${b.status || ""}`, `#${b.number}`);
    for (const p of data.Payments || [])
      add("Payments", `#${p.number}`, `Collection · ${p.mode || ""} · ${(data.Customers || []).find((c) => c.id === p.customer)?.name || ""}`, `#${p.number}`);
    for (const p of data.Purchase || [])
      add("Purchase", `PO-${String(p.number).padStart(4, "0")}`, "Purchase order", `PO-${String(p.number).padStart(4, "0")}`);
    for (const e of data.Employees || []) add("Employees", e.name, `Employee · ${e.job || ""}`, e.name);
    for (const m of data.Masters || []) add("Masters", m.name, `${m.type} · Master`, m.name);
    for (const e of data.Expenses || []) add("Expenses", e.name, `Expense · ${e.category || ""}`, e.name);
    for (const u of data.Users || []) add("Users", u.login, `${u.role} · User`, u.login);
    for (const c of data.Clients || []) add("Clients", c.name, `${c.mode || ""} · Client`, c.name);
    return items.slice(0, 9);
  }

  function viewDetails(r) {
    const skip = new Set([
      "id",
      "name",
      "type",
      "login",
      "role",
      "rights",
      "followUps",
      "receipts",
      "payments",
      "business",
      "lot",
      "project",
      "unit",
      "customer",
      "booking",
      "employeeId",
      "supplier",
      "material",
    ]);
    const entries = Object.entries(r).filter(([k, v]) => !skip.has(k) && v !== "" && v !== null && v !== undefined && (v === null || typeof v !== "object"));
    return (
      <div className="details">
        {page === "Units" && (
          <span>
            Project <b>{projectLabel(r.project)}</b>
          </span>
        )}
        {page === "Leads" && r.project && (
          <span>
            Interested project <b>{projectLabel(r.project)}</b>
          </span>
        )}
        {page === "Bookings" && (
          <>
            <span>
              Customer <b>{customerLabel(r.customer)}</b>
            </span>
            <span>
              Unit <b>{unitLabelLocal(r.unit)}</b>
            </span>
            <span>
              Outstanding balance <b>{money(model.bookingBalance(r))}</b>
            </span>
            {r.status === "Cancelled" && (
              <span>
                Cancelled on <b>{r.cancelledOn}</b> · {r.cancelReason}
              </span>
            )}
          </>
        )}
        {page === "Payments" && (
          <>
            <span>
              Customer <b>{customerLabel(r.customer)}</b>
            </span>
            <span>
              Booking <b>#{bookings.find((b) => b.id === r.booking)?.number || "—"}</b> · {unitLabelLocal(r.unit)}
            </span>
            {r.reversed && (
              <span>
                Reversed on <b>{r.reversedOn}</b> · {r.reverseReason}
              </span>
            )}
          </>
        )}
        {page === "Purchase" && (
          <>
            <span>
              Supplier <b>{masterName(r.supplier)}</b> · Material <b>{masterName(r.material)}</b>
              {r.project ? ` · Project ${projectLabel(r.project)}` : ""}
            </span>
            <span>
              Payable <b>{money(round((r.total || 0) - (r.paid || 0)))}</b>
            </span>
            {(r.receipts || []).map((receipt, index) => (
              <span key={`r-${index}`}>
                Receipt {index + 1} · {receipt.date}
                <b>
                  {receipt.qty} received · landed {money(receipt.landed)} · cost {money(receipt.cost)}
                </b>
              </span>
            ))}
            {(r.payments || []).map((payment, index) => (
              <span key={`p-${index}`}>
                Payment {index + 1} · {payment.date} · {payment.mode}
                <b>{money(payment.amount)}</b>
                {payment.reference ? ` · ${payment.reference}` : ""}
              </span>
            ))}
          </>
        )}
        {page === "Construction" && (
          <span>
            Project <b>{projectLabel(r.project)}</b>
          </span>
        )}
        {page === "Expenses" && (
          <span>
            Status <b>{(r.paid || 0) >= r.amount ? "Paid" : "Unpaid"}</b>
          </span>
        )}
        {page === "Employees" && (
          <>
            <span>
              Status <b>{r.active === false ? "Exited" : "Active"}</b>
            </span>
            {r.active === false && r.exitReason && (
              <span>
                Exit reason <b>{r.exitReason}</b>
              </span>
            )}
          </>
        )}
        {page === "Maintenance" && (
          <span>
            Status <b>{r.status}</b>
          </span>
        )}
        {page === "Masters" && (
          <span>
            Category <b>{r.type}</b>
          </span>
        )}
        {page === "Clients" && (
          <span>
            Record <b>{r.offline ? "Offline directory record" : "Online account"}</b>
          </span>
        )}
        {entries.map(([k, v], index) => (
          <span key={`${k}-${index}`}>
            {labels[k] || k[0].toUpperCase() + k.slice(1)}{" "}
            <b>{typeof v === "boolean" ? (v ? "Yes" : "No") : typeof v === "number" ? (searchMoneyKeys.has(k) ? money(v) : round(v)) : v}</b>
          </span>
        ))}
        {page === "Leads" && (r.followUps || []).map((item, index) => (
          <span key={`f-${index}`}>
            Follow-up {item.date} · {item.stage}
            <b>{item.note}</b>
          </span>
        ))}
        {page === "Stock" && (
          <span>
            Value <b>{money((r.cost || 0) * (r.qty || 0))}</b>
          </span>
        )}
      </div>
    );
  }

  const low = false;
  const readOnlyAction = ["View", "Bank details", "Directory record"].includes(f?.action);

  return (
    <>
      <Workspace
        edition={edition}
        d={d}
        pages={pages}
        page={page}
        go={(m, s) => {
          P(m);
          S(s || "");
        }}
        day={day}
        setDay={setDay}
        period={period}
        setPeriod={setPeriod}
        from={from}
        setFrom={setFrom}
        limit={todayStr}
        logout={() => send("logout")}
        searchItems={searchItems}
        license={lic}
        actions={
          <>
            {page === "Clients" && action("Register offline company")}
            {titles[page] && write && action(titles[page])}
            {page === "Dashboard" &&
              [
                ["Leads", "New lead", "New lead"],
                ["Bookings", "New booking", "New booking"],
                ["Payments", "Record payment", "Record payment"],
              ]
                .filter(([m]) => canWrite(m))
                .map(([m, label]) => (
                  <button
                    className={"btn" + (m === "Bookings" ? " primary" : "")}
                    key={m}
                    type="button"
                    onClick={() => {
                      P(m);
                      S("");
                      open(label);
                    }}
                  >
                    ＋ {label}
                  </button>
                ))}
          </>
        }
      >
        {page === "Settings" ? (
          <Settings d={d} edition={edition} transport={request} license={lic} refreshLicense={refreshLicense} />
        ) : page === "Dashboard" ? (
          <Board d={d.summary || {}} day={day} range={range} pages={pages} go={(m) => { P(m); S(""); }} />
        ) : page === "Reports" ? (
          <Reports d={d.summary || {}} range={range} />
        ) : (
          <>
            {page === "Masters" && (
              <div className="info-strip">
                Rates apply to new documents. Deactivate old masters instead of deleting records that are already linked. Unit types and lead sources are used in sales forms.
              </div>
            )}
            {page === "Masters" && (
              <section className="card panel business-panel">
                <div className="panel-head">
                  <div>
                    <h3>Business &amp; compliance profile</h3>
                    <p>Printed on booking documents, receipts and reports · GSTIN, RERA, state, invoice prefix and contact details</p>
                  </div>
                  {write && (
                    <button className="btn sm" type="button" onClick={() => open("Business details", d.Business || {})}>
                      Business details
                    </button>
                  )}
                </div>
                <div className="business-summary">
                  <span>
                    <b>GSTIN</b>
                    {d.Business?.gstin || "Not set"}
                  </span>
                  <span>
                    <b>State</b>
                    {d.Business?.state || "Not set"}
                  </span>
                  <span>
                    <b>RERA</b>
                    {d.Business?.rera || "Not set"}
                  </span>
                  <span>
                    <b>Invoice prefix</b>
                    {d.Business?.invoicePrefix || "INV"}
                  </span>
                  <span>
                    <b>Phone</b>
                    {d.Business?.phone || "Not set"}
                  </span>
                </div>
              </section>
            )}
            {page === "Clients" && (
              <div className="info-strip">
                {data.filter((r) => r.mode === "Local").length} local · {data.filter((r) => r.mode === "Cloud").length} cloud. Offline installations can share a
                directory record manually; no background sync is performed.
              </div>
            )}
            {page === "Vehicles" && (
              <>
                <section className="card panel fleet">
                  <div className="panel-head">
                    <div>
                      <h3>
                        Fleet spend · {range.from} to {range.to}
                      </h3>
                      <p>Per vehicle running cost in the selected period</p>
                    </div>
                    <span className="pill">{money(sum(scoped, (t) => t.amount || 0))}</span>
                  </div>
                  {vehicleMasters.map((name) => {
                    const logs = scoped.filter((t) => t.name === name),
                      fuel = sum(logs, (t) => t.litres || 0),
                      km = sum(logs, (t) => t.distance || 0);
                    return (
                      <div key={name} className="row">
                        <b>{name}</b> {money(sum(logs, (t) => t.amount || 0))} · {round(fuel)} L · {fuel ? round(km / fuel) : 0} km/L
                      </div>
                    );
                  })}
                  {!vehicleMasters.length && <p className="empty">Add a vehicle master to track fleet spend.</p>}
                </section>
              </>
            )}
            {page !== "Settings" && columns[page] && (
              <Register
                key={page}
                page={page}
                data={scoped}
                rows={rows}
                search={search}
                S={S}
                dateFilterEnabled={dateFilterEnabled}
                dateFrom={dateFrom}
                setDateFrom={setDateFrom}
                dateTo={dateTo}
                setDateTo={setDateTo}
                columns={columns}
                summary={(items) => summaryFor(page, items)}
                details={(r) => open("View", { record: r })}
                tools={(r) => rowTools(r)}
              />
            )}
            {page === "Stock" && (
              <section className="card panel">
                <div className="panel-head">
                  <div>
                    <h3>Stock ledger</h3>
                    <p>Latest purchase receipts, site issues, additions and write-offs</p>
                  </div>
                  <span className="pill">{(d.StockLedger || []).length} movements</span>
                </div>
                {(d.StockLedger || []).length ? (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Material</th>
                          <th>Movement</th>
                          <th>Qty</th>
                          <th>Reference</th>
                          <th>Note</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(d.StockLedger || []).slice(0, 40).map((entry) => (
                          <tr key={entry.id}>
                            <td>{entry.date}</td>
                            <td>{entry.name}</td>
                            <td>{entry.type}</td>
                            <td>
                              {entry.qty > 0 ? "+" : ""}
                              {round(entry.qty)}
                            </td>
                            <td>{entry.ref}</td>
                            <td>{entry.note || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="empty">Stock movements appear here after purchases, issues or adjustments.</p>
                )}
              </section>
            )}
            {page === "Employees" && (
              <section className="card panel">
                <div className="panel-head">
                  <div>
                    <h3>Payroll payments</h3>
                    <p>Recorded salary payments by month</p>
                  </div>
                  <span className="pill">{money(sum(d.Payroll || [], (p) => p.amount))}</span>
                </div>
                {(d.Payroll || []).length ? (
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Employee</th>
                          <th>Salary month</th>
                          <th>Amount</th>
                          <th>Note</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(d.Payroll || []).map((payment) => (
                          <tr key={payment.id}>
                            <td>{payment.date}</td>
                            <td>{payment.employee}</td>
                            <td>{payment.month}</td>
                            <td>{money(payment.amount)}</td>
                            <td>{payment.note || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="empty">No salary payments recorded yet.</p>
                )}
              </section>
            )}
          </>
        )}
      </Workspace>
      {f && (
        <Drawer
          f={f}
          company={d.name || "AARTHA"}
          close={() => F(null)}
          err={err}
          busy={busy}
          save={!readOnlyAction}
          danger={["Delete master", "Cancel booking", "Reverse receipt"].includes(f.action)}
          saveLabel={
            f.action === "Delete master"
              ? "Delete master"
              : f.action === "Reverse receipt"
                ? "Reverse receipt"
                : f.action === "Cancel booking"
                  ? "Cancel booking"
                  : undefined
          }
          submit={(e) => {
            e.preventDefault();
            if (readOnlyAction) return;
            const form = Object.fromEntries(new FormData(e.target));
            const submitAction = f.action === "Register offline company" ? "Register offline workspace" : f.action;
            const moduleKey = submitAction === "Business details" ? "Business" : f.action === "Register offline company" ? "Clients" : page;
            send("post", { ...f, ...form, action: submitAction }, moduleKey);
          }}
        >
          {f.action === "View" ? viewDetails(f.record) : fields()}
        </Drawer>
      )}
    </>
  );
}
