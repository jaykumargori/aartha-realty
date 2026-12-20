// AARTHA Realty — domain model.
// Shared math/numbering/validation helpers come from aartha-core; this file
// only contains real-estate rules and the reused operational modules.
import { round, sum, addDays, check, number, positive, today, nextNumber, documentNumber, activeInMonth } from "../packages/aartha-core/src/domain.js";

export const modules = [
  "Dashboard",
  "Projects",
  "Units",
  "Leads",
  "Customers",
  "Bookings",
  "Payments",
  "Construction",
  "Purchase",
  "Stock",
  "Expenses",
  "Vehicles",
  "Maintenance",
  "Employees",
  "Masters",
  "Reports",
];

export const projectTypes = ["Residential", "Commercial", "Plotted", "Mixed Use"];
export const projectStatuses = ["Planning", "Ongoing", "Completed", "On Hold"];
export const unitStatuses = ["Available", "Blocked", "Booked", "Sold", "Handed Over"];
export const leadStages = ["New", "Contacted", "Site Visit", "Negotiation", "Booked", "Lost"];
export const bookingStatuses = ["Booked", "Agreement Signed", "Registered", "Handed Over", "Cancelled"];
export const paymentModes = ["Bank Transfer", "NEFT", "RTGS", "UPI", "Cheque", "Cash", "Card"];
export const paymentPlans = ["Construction Linked", "Down Payment", "Time Linked", "Custom"];
export const constructionCategories = ["Structure", "Finishing", "MEP", "Approval", "Handover", "Other"];
export const constructionStatuses = ["Planned", "In Progress", "Completed", "Delayed"];
export const materialUnits = ["bag", "kg", "nos", "cft", "sqft", "ltr", "ton"];
export const masterTypes = ["Supplier", "Expense", "Rate", "Vehicle", "Material", "UnitType", "LeadSource"];
export const vehicleCategories = ["Diesel", "Maintenance", "Service", "Tyres", "Toll", "Insurance", "Driver allowance", "Other"];
export const maintenanceTypes = ["Service", "Breakdown", "Repair", "Inspection"];

const expenseCategories = ["Rent", "Electricity", "Repairs", "Transport", "Office", "Marketing", "Professional fees", "Commission", "Land & approvals", "Other"];
const unitTypes = ["1BHK", "2BHK", "3BHK", "4BHK", "Villa", "Shop", "Office", "Plot"];
const leadSources = ["Walk-in", "Referral", "Website", "Portal", "Social media", "Broker", "Newspaper", "Other"];
const materials = [
  ["Cement", "bag"],
  ["TMT Steel", "kg"],
  ["Sand", "cft"],
  ["Aggregate", "cft"],
  ["Bricks", "nos"],
  ["Tiles", "sqft"],
  ["Paint", "ltr"],
  ["Electrical", "nos"],
  ["Plumbing", "nos"],
];

const defaultMasters = [
  ...expenseCategories.map((name, i) => ({ id: String(i), type: "Expense", name, amount: 0 })),
  { id: "10", type: "Rate", name: "Default brokerage %", amount: 2 },
  { id: "11", type: "Rate", name: "GST %", amount: 5 },
  ...unitTypes.map((name, i) => ({ id: String(12 + i), type: "UnitType", name, amount: 0 })),
  ...leadSources.map((name, i) => ({ id: String(20 + i), type: "LeadSource", name, amount: 0 })),
  ...materials.map(([name, unit], i) => ({ id: String(30 + i), type: "Material", name, unit, amount: 0 })),
];

const arrayKeys = ["Masters", "Projects", "Units", "Leads", "Customers", "Bookings", "Payments", "Construction", "Purchase", "Stock", "StockLedger", "Expenses", "Vehicles", "Maintenance", "Employees", "Payroll"];

export const init = () => ({
  Masters: defaultMasters.map((master) => ({ ...master })),
  Business: { gstin: "", state: "", address: "", rera: "", invoicePrefix: "INV", phone: "", email: "" },
  Projects: [],
  Units: [],
  Leads: [],
  Customers: [],
  Bookings: [],
  Payments: [],
  Construction: [],
  Purchase: [],
  Stock: [],
  StockLedger: [],
  Expenses: [],
  Vehicles: [],
  Maintenance: [],
  Employees: [],
  Payroll: [],
});

export function normalize(d = {}) {
  const data = { ...init(), ...d };
  for (const key of arrayKeys) if (!Array.isArray(data[key])) data[key] = [];
  data.Business = { ...init().Business, ...(d.Business || {}) };
  return data;
}

const typeLabels = { Supplier: "supplier", Expense: "expense category", Rate: "rate", Vehicle: "vehicle", Material: "material", UnitType: "unit type", LeadSource: "lead source" };

function failMaster(d, type, id, byName = false) {
  const label = typeLabels[type] || type.toLowerCase();
  const found = byName ? d.Masters.find((m) => m.type === type && m.name === id) : d.Masters.find((m) => m.id === id && m.type === type);
  if (found?.active === false) throw Error(`${label[0].toUpperCase() + label.slice(1)} "${found.name}" is deactivated. Reactivate it in Masters before using it.`);
  if (!found) {
    const available = d.Masters.some((m) => m.type === type && m.active !== false);
    if (!available) throw Error(`No ${label} is set up yet. Add a ${label} in Masters first, then try again.`);
    throw Error(byName && id ? `The selected ${label} could not be found. Choose a ${label} from the list.` : `Select a ${label} from the list.`);
  }
  return found;
}

const text = (value, max = 240, label = "text") => {
  const s = String(value ?? "").trim();
  check(s.length <= max, `${label[0].toUpperCase() + label.slice(1)} is too long.`);
  return s;
};
const dateOrEmpty = (value) => {
  const s = String(value ?? "").trim();
  check(!s || /^\d{4}-\d{2}-\d{2}$/.test(s), "Enter a valid date.");
  return s;
};
const findRow = (d, key, id) => d[key].find((row) => row.id === id);

function masterInUse(d, m) {
  if (m.type === "Rate") return false;
  return (
    d.Stock.some((s) => s.id === m.id) ||
    d.Purchase.some((p) => p.supplier === m.id || p.material === m.id) ||
    d.Expenses.some((e) => e.category === m.name) ||
    d.Vehicles.some((v) => v.name === m.name) ||
    d.Units.some((u) => u.type === m.name) ||
    d.Leads.some((l) => l.source === m.name)
  );
}

export function apply(d, k, a, x = {}, id, date) {
  for (const key of arrayKeys) d[key] ||= [];
  d.Business ||= { ...init().Business };
  const n = (v, min = 0, label = "amount") => number(v, { min, label });
  const pos = (v, label = "amount") => positive(v, label);
  const nextId = id;
  const add = (key, record) => d[key].unshift({ id: nextId, date, ...record });

  if (k === "Business") {
    const gstin = String(x.gstin ?? d.Business.gstin ?? "").trim().toUpperCase();
    check(!gstin || /^[0-9A-Z]{15}$/.test(gstin), "GSTIN must be 15 letters or numbers.");
    const email = String(x.email ?? "").trim();
    check(!email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), "Enter a valid email address.");
    const prefix = String(x.invoicePrefix || "INV").trim().toUpperCase() || "INV";
    check(prefix.length <= 8, "Invoice prefix is too long.");
    d.Business = {
      gstin,
      state: text(x.state, 60, "state"),
      address: text(x.address, 300, "address"),
      rera: text(x.rera, 60, "RERA number"),
      invoicePrefix: prefix,
      phone: text(x.phone, 20, "phone"),
      email,
    };
    return;
  }

  if (k === "Masters") {
    if (a === "Delete master") {
      const old = findRow(d, "Masters", x.id);
      check(old, "Master not found.");
      check(!masterInUse(d, old), `${old.name} is used in transactions. Deactivate it instead.`);
      d.Masters = d.Masters.filter((m) => m.id !== old.id);
      return;
    }
    if (a === "Deactivate master" || a === "Reactivate master") {
      const old = findRow(d, "Masters", x.id);
      check(old, "Master not found.");
      old.active = a !== "Deactivate master";
      return;
    }
    if (a === "New master" || a === "Update" || a === "Update master") {
      const old = x.id ? findRow(d, "Masters", x.id) : null;
      if (x.id) check(old, "Master not found.");
      const type = old?.type || x.type;
      check(masterTypes.includes(type), "Choose a valid master category.");
      const name = text(x.name, 100, "name");
      check(name.length >= 1, "Enter a master name.");
      check(!d.Masters.some((m) => m.type === type && m.name.toLowerCase() === name.toLowerCase() && m.id !== x.id), `${name} already exists in ${type}.`);
      const amount = x.amount === "" || x.amount == null ? 0 : n(x.amount, 0, "rate");
      const record = old ? { ...old, type, name, amount } : { id: nextId, type, name, amount };
      for (const field of ["phone", "gstin", "address", "state"]) if (x[field] !== undefined || !old) record[field] = text(x[field], field === "address" ? 300 : 60, field);
      if (type === "Supplier") {
        record.gstin = String(record.gstin || "").toUpperCase();
        check(!record.gstin || /^[0-9A-Z]{15}$/.test(record.gstin), "GSTIN must be 15 letters or numbers.");
      }
      if (type === "Material") {
        const unit = String(x.unit || old?.unit || "nos").trim();
        check(materialUnits.includes(unit), "Choose a valid material unit.");
        record.unit = unit;
      }
      if (old) d.Masters = d.Masters.map((m) => (m.id === old.id ? record : m));
      else d.Masters.unshift(record);
      return;
    }
    throw Error("Unknown master action");
  }

  if (k === "Customers") {
    if (a === "New customer" || a === "Update customer" || a === "Update") {
      const old = x.id ? findRow(d, "Customers", x.id) : null;
      if (x.id) check(old, "Customer not found.");
      const name = text(x.name, 120, "customer name");
      check(name.length >= 1, "Customer name is required.");
      const phone = text(x.phone, 20, "phone");
      check(phone.replace(/\D/g, "").length >= 7, "Enter a valid customer phone.");
      const pan = text(x.pan, 10, "PAN").toUpperCase();
      check(!pan || /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan), "PAN must be in ABCDE1234F format.");
      const email = text(x.email, 120, "email");
      check(!email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), "Enter a valid email address.");
      const aadhaar = text(String(x.aadhaar ?? "").replace(/\s/g, ""), 12, "Aadhaar");
      check(!aadhaar || /^\d{12}$/.test(aadhaar), "Aadhaar must be 12 digits.");
      const fields = {
        name,
        phone,
        email,
        pan,
        aadhaar,
        address: text(x.address, 300, "address"),
        city: text(x.city, 80, "city"),
        state: text(x.state, 60, "state"),
        notes: text(x.notes, 500, "notes"),
      };
      if (old) Object.assign(old, fields);
      else add("Customers", { ...fields, number: nextNumber(d.Customers) });
      return;
    }
    throw Error("Unknown customer action");
  }

  if (k === "Projects") {
    if (a === "New project" || a === "Update project" || a === "Update") {
      const old = x.id ? findRow(d, "Projects", x.id) : null;
      if (x.id) check(old, "Project not found.");
      const name = text(x.name, 120, "project name");
      check(name.length >= 1, "Project name is required.");
      const code = text(x.code, 20, "project code").toUpperCase();
      check(code.length >= 1, "Project code is required.");
      check(!d.Projects.some((p) => p.code.toUpperCase() === code && p.id !== x.id), `Project code ${code} already exists.`);
      const type = x.type || "Residential";
      check(projectTypes.includes(type), "Choose a valid project type.");
      const status = x.status || "Planning";
      check(projectStatuses.includes(status), "Choose a valid project status.");
      const startDate = dateOrEmpty(x.startDate);
      const endDate = dateOrEmpty(x.endDate);
      check(!startDate || !endDate || endDate >= startDate, "Target end date cannot be before the start date.");
      const fields = {
        name,
        code,
        type,
        status,
        location: text(x.location, 160, "location"),
        city: text(x.city, 80, "city"),
        state: text(x.state, 60, "state"),
        reraNo: text(x.reraNo, 60, "RERA number"),
        startDate,
        endDate,
        landArea: x.landArea === "" || x.landArea == null ? 0 : n(x.landArea, 0, "land area"),
        budget: x.budget === "" || x.budget == null ? 0 : n(x.budget, 0, "budget"),
        notes: text(x.notes, 500, "notes"),
      };
      if (old) Object.assign(old, fields);
      else add("Projects", { ...fields, number: nextNumber(d.Projects) });
      return;
    }
    throw Error("Unknown project action");
  }

  if (k === "Units") {
    if (a === "Block") {
      const old = findRow(d, "Units", x.id);
      check(old, "Unit not found.");
      check(old.status === "Available", "Only available units can be blocked.");
      const reason = text(x.blockReason, 160, "blocking reason");
      check(reason.length >= 1, "Enter a blocking reason.");
      old.status = "Blocked";
      old.blockReason = reason;
      old.blockedUntil = dateOrEmpty(x.blockedUntil);
      return;
    }
    if (a === "Unblock") {
      const old = findRow(d, "Units", x.id);
      check(old, "Unit not found.");
      check(old.status === "Blocked", "Only blocked units can be released.");
      old.status = "Available";
      old.blockReason = "";
      old.blockedUntil = "";
      return;
    }
    if (a === "New unit" || a === "Update unit" || a === "Update") {
      const old = x.id ? findRow(d, "Units", x.id) : null;
      if (x.id) {
        check(old, "Unit not found.");
        check(["Available", "Blocked"].includes(old.status), "Booked or sold unit details are locked. Update the booking instead.");
      }
      const project = findRow(d, "Projects", x.project);
      check(project, "Choose a project.");
      const unitNo = text(x.unitNo, 20, "unit number").toUpperCase();
      check(unitNo.length >= 1, "Unit number is required.");
      check(!d.Units.some((u) => u.project === project.id && u.unitNo === unitNo && u.id !== x.id), `Unit ${unitNo} already exists in ${project.name}.`);
      const typeMaster = failMaster(d, "UnitType", x.type, true);
      const carpetArea = pos(x.carpetArea, "carpet area");
      const builtUpArea = x.builtUpArea === "" || x.builtUpArea == null ? carpetArea : pos(x.builtUpArea, "built-up area");
      check(builtUpArea >= carpetArea, "Built-up area cannot be less than carpet area.");
      const pricePerSqft = pos(x.pricePerSqft, "price per sqft");
      const fields = {
        project: project.id,
        tower: text(x.tower, 40, "tower"),
        floor: text(x.floor, 10, "floor"),
        unitNo,
        type: typeMaster.name,
        carpetArea,
        builtUpArea,
        facing: text(x.facing, 30, "facing"),
        parking: text(x.parking, 60, "parking"),
        pricePerSqft,
        basePrice: round(pricePerSqft * builtUpArea),
        notes: text(x.notes, 400, "notes"),
      };
      if (old) Object.assign(old, fields);
      else add("Units", { ...fields, status: "Available", blockReason: "", blockedUntil: "", bookingId: "" });
      return;
    }
    throw Error("Unknown unit action");
  }

  if (k === "Leads") {
    if (a === "Log follow-up") {
      const old = findRow(d, "Leads", x.id);
      check(old, "Lead not found.");
      const stage = x.stage || old.stage;
      check(leadStages.includes(stage), "Choose a valid lead stage.");
      check(stage !== "Lost" || text(x.note, 300, "lost reason").length > 0, "Enter a reason for marking the lead lost.");
      old.stage = stage;
      old.followUp = dateOrEmpty(x.followUp);
      const note = text(x.note, 400, "follow-up note");
      if (note) old.followUps = [{ date, stage, note }, ...(old.followUps || [])];
      if (stage === "Lost") old.lostReason = note;
      return;
    }
    if (a === "Mark lost") {
      const old = findRow(d, "Leads", x.id);
      check(old, "Lead not found.");
      const reason = text(x.lostReason ?? x.note, 300, "lost reason");
      check(reason.length >= 1, "Enter a reason for marking the lead lost.");
      old.stage = "Lost";
      old.lostReason = reason;
      old.followUp = "";
      return;
    }
    if (a === "Convert to customer") {
      const old = findRow(d, "Leads", x.id);
      check(old, "Lead not found.");
      check(old.stage !== "Lost", "Lost leads cannot be converted.");
      let customer = d.Customers.find((c) => c.phone.replace(/\D/g, "") === old.phone.replace(/\D/g, ""));
      if (!customer) {
        customer = {
          id: nextId,
          number: nextNumber(d.Customers),
          date,
          name: old.name,
          phone: old.phone,
          email: old.email || "",
          pan: "",
          aadhaar: "",
          address: "",
          city: "",
          state: "",
          notes: `Converted from lead #${old.number}`,
        };
        d.Customers.unshift(customer);
      }
      old.customer = customer.id;
      if (["New", "Contacted", "Site Visit"].includes(old.stage)) old.stage = "Negotiation";
      return;
    }
    if (a === "New lead" || a === "Update lead" || a === "Update") {
      const old = x.id ? findRow(d, "Leads", x.id) : null;
      if (x.id) check(old, "Lead not found.");
      const name = text(x.name, 120, "lead name");
      check(name.length >= 1, "Lead name is required.");
      const phone = text(x.phone, 20, "phone");
      check(phone.replace(/\D/g, "").length >= 7, "Enter a valid lead phone.");
      const source = failMaster(d, "LeadSource", x.source, true).name;
      let project = "";
      if (x.project) {
        const p = findRow(d, "Projects", x.project);
        check(p, "Choose a valid project.");
        project = p.id;
      }
      let unitType = "";
      if (x.unitType) unitType = failMaster(d, "UnitType", x.unitType, true).name;
      const budgetMin = x.budgetMin === "" || x.budgetMin == null ? 0 : n(x.budgetMin, 0, "minimum budget");
      const budgetMax = x.budgetMax === "" || x.budgetMax == null ? 0 : n(x.budgetMax, 0, "maximum budget");
      check(!(budgetMin > 0 && budgetMax > 0 && budgetMax < budgetMin), "Maximum budget cannot be less than minimum budget.");
      const stage = x.stage || old?.stage || "New";
      check(leadStages.includes(stage), "Choose a valid lead stage.");
      const fields = {
        name,
        phone,
        email: text(x.email, 120, "email"),
        source,
        project,
        unitType,
        budgetMin,
        budgetMax,
        stage,
        assignedTo: text(x.assignedTo, 80, "assigned to"),
        followUp: dateOrEmpty(x.followUp),
        notes: text(x.notes, 500, "notes"),
      };
      if (old) Object.assign(old, fields);
      else add("Leads", { ...fields, number: nextNumber(d.Leads), followUps: [], customer: "", lostReason: "" });
      return;
    }
    throw Error("Unknown lead action");
  }

  if (k === "Bookings") {
    const unitFor = (b) => findRow(d, "Units", b.unit);
    if (a === "Update") {
      const old = findRow(d, "Bookings", x.id);
      check(old, "Booking not found.");
      check(["Booked", "Agreement Signed"].includes(old.status), "Only open bookings can be edited.");
      const value = pos(x.value, "agreement value");
      check(value >= old.paid, "Agreement value cannot be less than payments already received.");
      const brokeragePercent = x.brokeragePercent === "" || x.brokeragePercent == null ? 0 : n(x.brokeragePercent, 0, "brokerage %");
      check(brokeragePercent <= 100, "Brokerage % must be between 0 and 100.");
      const nextDueAmount = x.nextDueAmount === "" || x.nextDueAmount == null ? 0 : n(x.nextDueAmount, 0, "next due amount");
      check(nextDueAmount <= value - old.paid, "Next due amount exceeds the outstanding balance.");
      const plan = x.paymentPlan || old.paymentPlan;
      check(paymentPlans.includes(plan), "Choose a valid payment plan.");
      Object.assign(old, {
        date: dateOrEmpty(x.date) || old.date,
        value,
        paymentPlan: plan,
        salesAgent: text(x.salesAgent, 80, "sales agent"),
        brokeragePercent,
        nextDueDate: dateOrEmpty(x.nextDueDate),
        nextDueAmount,
        notes: text(x.notes, 500, "notes"),
      });
      return;
    }
    if (a === "Sign agreement") {
      const old = findRow(d, "Bookings", x.id);
      check(old, "Booking not found.");
      check(old.status === "Booked", `Agreement can only be signed for a Booked booking (current status: ${old.status}).`);
      const agreementDate = dateOrEmpty(x.agreementDate) || date;
      check(agreementDate >= old.date, "Agreement date cannot be before the booking date.");
      old.agreementDate = agreementDate;
      old.agreementNo = text(x.agreementNo, 60, "agreement number");
      old.status = "Agreement Signed";
      return;
    }
    if (a === "Register") {
      const old = findRow(d, "Bookings", x.id);
      check(old, "Booking not found.");
      check(old.status === "Agreement Signed", "Sign the agreement before registration.");
      const registryDate = dateOrEmpty(x.registryDate) || date;
      check(registryDate >= old.agreementDate, "Registry date cannot be before the agreement date.");
      old.registryDate = registryDate;
      old.registryNo = text(x.registryNo, 60, "registry number");
      old.registrationCost = x.registrationCost === "" || x.registrationCost == null ? 0 : n(x.registrationCost, 0, "registration cost");
      old.status = "Registered";
      const unit = unitFor(old);
      if (unit) unit.status = "Sold";
      return;
    }
    if (a === "Handover") {
      const old = findRow(d, "Bookings", x.id);
      check(old, "Booking not found.");
      check(old.status === "Registered", "Register the booking before handover.");
      const handoverDate = dateOrEmpty(x.handoverDate) || date;
      check(handoverDate >= old.registryDate, "Handover date cannot be before the registry date.");
      old.handoverDate = handoverDate;
      old.handoverNote = text(x.handoverNote, 300, "handover note");
      old.status = "Handed Over";
      const unit = unitFor(old);
      if (unit) unit.status = "Handed Over";
      return;
    }
    if (a === "Cancel booking") {
      const old = findRow(d, "Bookings", x.id);
      check(old, "Booking not found.");
      check(old.status !== "Handed Over", "A handed-over unit booking cannot be cancelled.");
      check(old.status !== "Cancelled", "This booking is already cancelled.");
      const reason = text(x.cancelReason, 300, "cancellation reason");
      check(reason.length >= 1, "Enter a reason for cancellation.");
      old.status = "Cancelled";
      old.cancelReason = reason;
      old.cancelledOn = date;
      const unit = unitFor(old);
      if (unit && unit.bookingId === old.id) {
        unit.status = "Available";
        unit.bookingId = "";
        unit.blockReason = "";
        unit.blockedUntil = "";
      }
      return;
    }
    if (a === "New booking") {
      const unit = findRow(d, "Units", x.unit);
      check(unit, "Choose a unit.");
      check(["Available", "Blocked"].includes(unit.status), `Unit ${unit.unitNo} is not available for booking (status: ${unit.status}).`);
      const customer = findRow(d, "Customers", x.customer);
      check(customer, "Choose a customer.");
      const bookingDate = dateOrEmpty(x.date) || date;
      const value = pos(x.value, "agreement value");
      const plan = x.paymentPlan || "Construction Linked";
      check(paymentPlans.includes(plan), "Choose a valid payment plan.");
      const brokeragePercent = x.brokeragePercent === "" || x.brokeragePercent == null ? 0 : n(x.brokeragePercent, 0, "brokerage %");
      check(brokeragePercent <= 100, "Brokerage % must be between 0 and 100.");
      const nextDueAmount = x.nextDueAmount === "" || x.nextDueAmount == null ? 0 : n(x.nextDueAmount, 0, "next due amount");
      check(nextDueAmount <= value, "Next due amount cannot exceed the agreement value.");
      const number = nextNumber(d.Bookings);
      d.Bookings.unshift({
        id: nextId,
        number,
        date: bookingDate,
        project: unit.project,
        unit: unit.id,
        customer: customer.id,
        value,
        paid: 0,
        paymentPlan: plan,
        salesAgent: text(x.salesAgent, 80, "sales agent"),
        brokeragePercent,
        nextDueDate: dateOrEmpty(x.nextDueDate),
        nextDueAmount,
        notes: text(x.notes, 500, "notes"),
        status: "Booked",
        agreementNo: "",
        agreementDate: "",
        registryNo: "",
        registryDate: "",
        registrationCost: 0,
        handoverDate: "",
        handoverNote: "",
        cancelReason: "",
        cancelledOn: "",
      });
      unit.status = "Booked";
      unit.bookingId = nextId;
      unit.blockReason = "";
      unit.blockedUntil = "";
      return;
    }
    throw Error("Unknown booking action");
  }

  if (k === "Payments") {
    if (a === "Reverse receipt") {
      const old = findRow(d, "Payments", x.id);
      check(old, "Receipt not found.");
      check(!old.reversed, "This receipt is already reversed.");
      const reason = text(x.reverseReason, 300, "reversal reason");
      check(reason.length >= 1, "Enter a reason for reversing this receipt.");
      old.reversed = true;
      old.reversedOn = date;
      old.reverseReason = reason;
      const booking = findRow(d, "Bookings", old.booking);
      if (booking) booking.paid = round(Math.max(0, (booking.paid || 0) - old.amount));
      return;
    }
    if (a === "Record payment" || a === "New payment") {
      const booking = findRow(d, "Bookings", x.booking);
      check(booking, "Choose a booking.");
      check(["Booked", "Agreement Signed", "Registered"].includes(booking.status), `Payments cannot be recorded for a ${booking.status} booking.`);
      const outstanding = round(booking.value - (booking.paid || 0));
      const amount = pos(x.amount, "payment amount");
      check(amount <= outstanding + 0.001, `Payment cannot exceed the outstanding balance of ${outstanding}.`);
      const paymentDate = dateOrEmpty(x.date) || date;
      check(paymentDate >= booking.date, "Payment date cannot be before the booking date.");
      const mode = x.mode || "Bank Transfer";
      check(paymentModes.includes(mode), "Choose a valid payment mode.");
      d.Payments.unshift({
        id: nextId,
        number: nextNumber(d.Payments),
        date: paymentDate,
        booking: booking.id,
        customer: booking.customer,
        project: booking.project,
        unit: booking.unit,
        amount,
        mode,
        reference: text(x.reference, 80, "reference"),
        note: text(x.note, 240, "note"),
        reversed: false,
        reversedOn: "",
        reverseReason: "",
      });
      booking.paid = round((booking.paid || 0) + amount);
      return;
    }
    throw Error("Unknown payment action");
  }

  if (k === "Construction") {
    if (a === "Update progress") {
      const old = findRow(d, "Construction", x.id);
      check(old, "Milestone not found.");
      const progress = n(x.progress, 0, "progress");
      check(progress <= 100, "Progress cannot exceed 100%.");
      old.progress = progress;
      const status = x.status && constructionStatuses.includes(x.status) ? x.status : old.status;
      old.status = progress >= 100 ? "Completed" : status === "Completed" ? "In Progress" : status;
      if (progress >= 100) old.actualEnd = dateOrEmpty(x.actualEnd) || old.actualEnd || date;
      if (x.cost !== undefined && x.cost !== "") old.cost = n(x.cost, 0, "cost");
      if (x.notes !== undefined) old.notes = text(x.notes, 400, "notes");
      return;
    }
    if (a === "Complete milestone") {
      const old = findRow(d, "Construction", x.id);
      check(old, "Milestone not found.");
      check(old.status !== "Completed", "This milestone is already completed.");
      const actualEnd = dateOrEmpty(x.actualEnd) || date;
      check(!old.plannedStart || actualEnd >= old.plannedStart, "Actual end cannot be before the planned start.");
      old.progress = 100;
      old.status = "Completed";
      old.actualEnd = actualEnd;
      old.cost = x.cost === "" || x.cost == null ? old.cost || 0 : n(x.cost, 0, "final cost");
      if (x.notes !== undefined) old.notes = text(x.notes, 400, "notes");
      return;
    }
    if (a === "New milestone" || a === "Update milestone" || a === "Update") {
      const old = x.id ? findRow(d, "Construction", x.id) : null;
      if (x.id) check(old, "Milestone not found.");
      const project = findRow(d, "Projects", x.project);
      check(project, "Choose a project.");
      const title = text(x.title, 120, "milestone title");
      check(title.length >= 1, "Milestone title is required.");
      const category = x.category || "Structure";
      check(constructionCategories.includes(category), "Choose a valid milestone category.");
      const plannedStart = dateOrEmpty(x.plannedStart);
      const plannedEnd = dateOrEmpty(x.plannedEnd);
      check(!plannedStart || !plannedEnd || plannedEnd >= plannedStart, "Planned end cannot be before planned start.");
      const progress = x.progress === "" || x.progress == null ? old?.progress || 0 : n(x.progress, 0, "progress");
      check(progress <= 100, "Progress cannot exceed 100%.");
      let status = x.status || old?.status || "Planned";
      check(constructionStatuses.includes(status), "Choose a valid milestone status.");
      if (progress >= 100) status = "Completed";
      else if (status === "Completed") throw Error("Completion requires 100% progress.");
      const fields = {
        project: project.id,
        title,
        category,
        plannedStart,
        plannedEnd,
        progress,
        cost: x.cost === "" || x.cost == null ? 0 : n(x.cost, 0, "cost"),
        status,
        notes: text(x.notes, 400, "notes"),
        actualEnd: old?.actualEnd || "",
      };
      if (status === "Completed" && !fields.actualEnd) fields.actualEnd = date;
      if (old) Object.assign(old, fields);
      else add("Construction", fields);
      return;
    }
    throw Error("Unknown construction action");
  }

  if (k === "Purchase") {
    if (a === "Receive") {
      const old = findRow(d, "Purchase", x.id);
      check(old, "Purchase order not found.");
      const remaining = round(old.qty - (old.received || 0));
      check(remaining > 0, "This purchase order is fully received.");
      const receiveQty = pos(x.receiveQty, "received quantity");
      check(receiveQty <= remaining + 0.0001, `Received quantity cannot exceed the remaining ${remaining}.`);
      const extra = x.extra === "" || x.extra == null ? 0 : n(x.extra, 0, "extra cost");
      const landed = round(old.rate + old.charges / old.qty + extra / receiveQty);
      const cost = round(landed * receiveQty);
      const material = d.Masters.find((m) => m.id === old.material);
      let stock = d.Stock.find((s) => s.id === old.material);
      if (!stock) {
        stock = { id: old.material, name: material?.name || "Material", qty: 0, cost: 0 };
        d.Stock.push(stock);
      }
      const totalQty = round(stock.qty + receiveQty);
      stock.cost = stock.qty > 0 && totalQty > 0 ? round((stock.qty * stock.cost + cost) / totalQty) : landed;
      stock.qty = totalQty;
      old.receipts ||= [];
      old.receipts.unshift({ date, qty: receiveQty, landed, cost, extra });
      old.received = round((old.received || 0) + receiveQty);
      old.total = round(old.total + extra);
      const supplier = d.Masters.find((m) => m.id === old.supplier)?.name || "Supplier";
      const project = d.Projects.find((p) => p.id === old.project)?.name;
      d.StockLedger.unshift({
        id: nextId,
        date,
        name: stock.name,
        type: "Purchase receipt",
        qty: receiveQty,
        ref: documentNumber("PO", old.number),
        note: supplier + (project ? ` · ${project}` : ""),
      });
      return;
    }
    if (a === "Pay supplier") {
      const old = findRow(d, "Purchase", x.id);
      check(old, "Purchase order not found.");
      const balance = round(old.total - (old.paid || 0));
      check(balance > 0, "This purchase order is fully paid.");
      const amount = pos(x.amount, "payment amount");
      check(amount <= balance + 0.001, `Payment cannot exceed the outstanding payable of ${balance}.`);
      old.paid = round((old.paid || 0) + amount);
      old.payments ||= [];
      old.payments.unshift({ date, amount, mode: text(x.mode, 30, "mode") || "Bank Transfer", reference: text(x.reference, 80, "reference") });
      return;
    }
    if (a === "Purchase order" || a === "Update") {
      const supplier = failMaster(d, "Supplier", x.supplier);
      const material = failMaster(d, "Material", x.material);
      let project = "";
      if (x.project) {
        const p = findRow(d, "Projects", x.project);
        check(p, "Choose a valid project.");
        project = p.id;
      }
      const qty = pos(x.qty, "quantity");
      const rate = n(x.rate, 0, "rate");
      const charges = x.charges === "" || x.charges == null ? 0 : n(x.charges, 0, "charges");
      const orderDate = dateOrEmpty(x.date) || date;
      const total = round(qty * rate + charges);
      const paid = x.paid === "" || x.paid == null ? 0 : n(x.paid, 0, "paid amount");
      check(paid <= total + 0.001, "Paid amount cannot exceed the order total.");
      add("Purchase", {
        number: nextNumber(d.Purchase),
        supplier: supplier.id,
        material: material.id,
        project,
        date: orderDate,
        qty,
        rate,
        charges,
        total,
        paid,
        received: 0,
        receipts: [],
        payments: [],
        notes: text(x.notes, 300, "notes"),
      });
      return;
    }
    throw Error("Unknown purchase action");
  }

  if (k === "Stock") {
    if (a === "Stock adjustment") {
      const material = failMaster(d, "Material", x.item);
      let row = d.Stock.find((s) => s.id === material.id);
      if (!row) {
        row = { id: material.id, name: material.name, qty: 0, cost: 0 };
        d.Stock.push(row);
      }
      const qty = pos(x.qty, "quantity");
      const mode = x.adjustment;
      check(["Add stock", "Write-off", "Issue to site"].includes(mode), "Choose a stock adjustment.");
      if (mode === "Add stock") {
        const cost = x.cost === "" || x.cost == null ? row.cost : n(x.cost, 0, "cost");
        check(cost > 0, "Enter the stock cost per unit.");
        const totalQty = round(row.qty + qty);
        row.cost = round((row.qty * row.cost + qty * cost) / totalQty);
        row.qty = totalQty;
        d.StockLedger.unshift({ id: nextId, date, name: row.name, type: "Stock added", qty, ref: text(x.reason, 160, "reason") || "Manual adjustment", note: text(x.note, 240, "note") });
      } else {
        check(row.qty >= qty, `Only ${row.qty} ${material.unit || "units"} of ${material.name} is available.`);
        const reason = text(x.reason, 160, "reason");
        check(reason.length >= 1, "Enter a reason for this stock movement.");
        row.qty = round(row.qty - qty);
        let note = text(x.note, 240, "note");
        if (mode === "Issue to site") {
          const project = findRow(d, "Projects", x.project);
          check(project, "Choose the project receiving this material.");
          note = (note ? note + " · " : "") + project.name;
          d.StockLedger.unshift({ id: nextId, date, name: row.name, type: "Issued to site", qty: -qty, ref: reason, note });
        } else d.StockLedger.unshift({ id: nextId, date, name: row.name, type: "Write-off", qty: -qty, ref: reason, note });
      }
      return;
    }
    throw Error("Unknown stock action");
  }

  if (k === "Expenses") {
    if (a === "Mark paid" || a === "Mark unpaid") {
      const old = findRow(d, "Expenses", x.id);
      check(old, "Expense not found.");
      old.paid = a === "Mark paid" ? old.amount : 0;
      old.paidOn = a === "Mark paid" ? date : "";
      return;
    }
    if (a === "New expense" || a === "Update") {
      const old = x.id ? findRow(d, "Expenses", x.id) : null;
      if (x.id) check(old, "Expense not found.");
      const name = text(x.name, 160, "description");
      check(name.length >= 1, "Description is required.");
      const category = failMaster(d, "Expense", x.category, true).name;
      const type = x.type || "Fixed";
      check(["Fixed", "EMI", "Extra"].includes(type), "Choose a valid expense type.");
      const amount = pos(x.amount, "amount");
      const until = type === "Extra" ? "" : String(x.until || "").trim().slice(0, 7);
      check(!until || /^\d{4}-\d{2}$/.test(until), "Enter a valid last month.");
      const paidStatus = x.paidStatus || (old && old.paid >= old.amount ? "Paid" : "Unpaid");
      check(["Paid", "Unpaid"].includes(paidStatus), "Choose payment status.");
      const fields = {
        name,
        category,
        type,
        loan: text(x.loan, 160, "loan reference"),
        until,
        amount,
        paid: paidStatus === "Paid" ? amount : 0,
        paidOn: paidStatus === "Paid" ? date : "",
        voucher: text(x.voucher ?? old?.voucher, 60, "voucher") || (old ? "" : documentNumber("EXP", nextNumber(d.Expenses))),
      };
      if (old) Object.assign(old, fields);
      else add("Expenses", fields);
      return;
    }
    throw Error("Unknown expense action");
  }

  if (k === "Vehicles") {
    if (a === "Vehicle expense") {
      const vehicle = failMaster(d, "Vehicle", x.name, true).name;
      const type = x.type || "Diesel";
      check(vehicleCategories.includes(type), "Choose a valid vehicle expense category.");
      const amount = pos(x.amount, "expense amount");
      const litres = x.litres === "" || x.litres == null ? 0 : n(x.litres, 0, "litres");
      const distance = x.distance === "" || x.distance == null ? 0 : n(x.distance, 0, "distance");
      if (type === "Diesel") check(litres > 0, "Enter diesel litres.");
      add("Vehicles", { name: vehicle, type, litres, distance, amount, note: text(x.note, 240, "note") });
      return;
    }
    throw Error("Unknown vehicle action");
  }

  if (k === "Maintenance") {
    if (a === "Complete") {
      const old = findRow(d, "Maintenance", x.id);
      check(old, "Maintenance job not found.");
      check(old.status !== "Completed", "This job is already completed.");
      old.status = "Completed";
      old.completed = dateOrEmpty(x.completed) || date;
      old.cost = x.cost === "" || x.cost == null ? old.cost || 0 : n(x.cost, 0, "final cost");
      if (x.note !== undefined) old.note = text(x.note, 300, "completion note");
      return;
    }
    if (a === "New job" || a === "Maintenance job" || a === "Update") {
      const old = x.id ? findRow(d, "Maintenance", x.id) : null;
      if (x.id) check(old, "Maintenance job not found.");
      const asset = text(x.asset, 120, "asset");
      check(asset.length >= 1, "Asset is required.");
      const type = x.type || "Service";
      check(maintenanceTypes.includes(type), "Choose a valid job type.");
      const fields = {
        asset,
        type,
        dueDate: dateOrEmpty(x.dueDate),
        cost: x.cost === "" || x.cost == null ? 0 : n(x.cost, 0, "cost"),
        vendor: text(x.vendor, 120, "vendor"),
        note: text(x.note, 300, "note"),
        status: old?.status || "Open",
        completed: old?.completed || "",
      };
      if (old) Object.assign(old, fields);
      else add("Maintenance", fields);
      return;
    }
    throw Error("Unknown maintenance action");
  }

  if (k === "Employees") {
    if (a === "Pay salary") {
      const employee = findRow(d, "Employees", x.employee);
      check(employee, "Choose an employee.");
      const amount = pos(x.amount, "salary amount");
      const month = String(x.month || date.slice(0, 7)).slice(0, 7);
      check(/^\d{4}-\d{2}$/.test(month), "Choose a salary month.");
      check(!d.Payroll.some((p) => p.employeeId === employee.id && p.month === month), "Salary for this month is already recorded for this employee.");
      d.Payroll.unshift({ id: nextId, date, employee: employee.name, employeeId: employee.id, month, amount, note: text(x.note, 200, "note") });
      return;
    }
    if (a === "Record exit") {
      const old = findRow(d, "Employees", x.id);
      check(old, "Employee not found.");
      check(old.active !== false, "This employee has already exited.");
      old.active = false;
      old.exit = dateOrEmpty(x.exit) || date;
      old.exitReason = text(x.exitReason, 200, "exit reason");
      return;
    }
    if (a === "Reactivate") {
      const old = findRow(d, "Employees", x.id);
      check(old, "Employee not found.");
      old.active = true;
      old.exit = "";
      old.exitReason = "";
      return;
    }
    if (a === "New employee" || a === "Update") {
      const old = x.id ? findRow(d, "Employees", x.id) : null;
      if (x.id) check(old, "Employee not found.");
      const name = text(x.name, 100, "employee name");
      check(name.length >= 1, "Employee name is required.");
      const fields = {
        name,
        job: text(x.job, 80, "role"),
        phone: text(x.phone, 20, "phone"),
        amount: x.amount === "" || x.amount == null ? 0 : n(x.amount, 0, "salary"),
        bank: text(x.bank, 80, "bank"),
        account: text(x.account, 40, "account number"),
        ifsc: text(x.ifsc, 20, "IFSC").toUpperCase(),
      };
      if (old) Object.assign(old, fields);
      else add("Employees", { ...fields, active: true, exit: "", exitReason: "" });
      return;
    }
    throw Error("Unknown employee action");
  }

  throw Error(`Unknown module ${k}`);
}

// ---- Permissions: project only allowed collections to a signed-in user. ----
const permissionByKey = {
  Masters: "Masters",
  Projects: "Projects",
  Units: "Units",
  Leads: "Leads",
  Customers: "Customers",
  Bookings: "Bookings",
  Payments: "Payments",
  Construction: "Construction",
  Purchase: "Purchase",
  Stock: "Stock",
  StockLedger: "Stock",
  Expenses: "Expenses",
  Vehicles: "Vehicles",
  Maintenance: "Maintenance",
  Employees: "Employees",
  Payroll: "Employees",
};

export function read(data, can, admin) {
  const out = {};
  for (const key of Object.keys(data)) {
    if (key === "Business" || key === "summary") continue;
    if (can(permissionByKey[key] || key)) out[key] = data[key];
  }
  if (can("Masters")) {
    out.Business = data.Business || {};
  } else if (modules.some(can)) {
    out.Masters = data.Masters.filter(
      (m) =>
        ["UnitType", "LeadSource", "Rate"].includes(m.type) ||
        (can("Expenses") && m.type === "Expense") ||
        ((can("Purchase") || can("Stock")) && ["Material", "Supplier"].includes(m.type)) ||
        ((can("Vehicles") || can("Maintenance")) && m.type === "Vehicle"),
    );
  }
  if (modules.some((m) => ["Projects", "Units", "Bookings", "Payments", "Construction", "Leads"].includes(m) && can(m)))
    out.Projects ??= data.Projects;
  if (modules.some((m) => ["Units", "Bookings", "Payments", "Leads", "Construction"].includes(m) && can(m)))
    out.Units ??= data.Units;
  if (modules.some((m) => ["Bookings", "Payments"].includes(m) && can(m))) out.Customers ??= data.Customers;
  if (out.Payments) out.Bookings ??= data.Bookings;
  if (out.Employees && !admin)
    out.Employees = out.Employees.map(({ account, ifsc, ...row }) => ({ ...row, account: account?.slice(-4) || "" }));
  return out;
}

export function summary(data) {
  return {
    Projects: data.Projects || [],
    Units: data.Units || [],
    Leads: data.Leads || [],
    Customers: (data.Customers || []).map(({ id, name, phone }) => ({ id, name, phone })),
    Bookings: data.Bookings || [],
    Payments: data.Payments || [],
    Construction: data.Construction || [],
    Purchase: data.Purchase || [],
    Stock: data.Stock || [],
    StockLedger: data.StockLedger || [],
    Expenses: data.Expenses || [],
    Vehicles: data.Vehicles || [],
    Maintenance: data.Maintenance || [],
    Masters: data.Masters || [],
    Employees: (data.Employees || []).map(({ id, name, job, amount, active, exit }) => ({ id, name, job, amount, active, exit })),
    Payroll: (data.Payroll || []).map(({ id, date, employee, month, amount }) => ({ id, date, employee, month, amount })),
  };
}

// ---- Realty views & analytics (used by Dashboard, Reports and tests) ----
export function activeBookings(d) {
  return (d.Bookings || []).filter((b) => b.status !== "Cancelled");
}

export function bookingBalance(b) {
  return b.status === "Cancelled" ? 0 : round((b.value || 0) - (b.paid || 0));
}

export function validPayments(d) {
  return (d.Payments || []).filter((p) => !p.reversed);
}

export function unitCounts(units = []) {
  const counts = Object.fromEntries(unitStatuses.map((status) => [status, 0]));
  for (const unit of units) counts[unit.status] = (counts[unit.status] || 0) + 1;
  counts.total = units.length;
  return counts;
}

export function projectProgress(d, projectId) {
  const runs = (d.Construction || []).filter((c) => c.project === projectId);
  if (!runs.length) return 0;
  const cost = sum(runs, (r) => r.cost || 0);
  if (cost > 0) return Math.round(runs.reduce((total, r) => total + (r.cost || 0) * (r.progress || 0), 0) / cost);
  return Math.round(sum(runs, (r) => r.progress || 0) / runs.length);
}

export function projectName(d, id) {
  return (d.Projects || []).find((p) => p.id === id)?.name || "—";
}
export function unitLabel(d, id) {
  const u = (d.Units || []).find((x) => x.id === id);
  if (!u) return "—";
  const p = (d.Projects || []).find((x) => x.id === u.project);
  return `${p?.name || ""} · ${u.tower ? u.tower + " / " : ""}${u.unitNo}`;
}
export function customerName(d, id) {
  return (d.Customers || []).find((c) => c.id === id)?.name || "—";
}

export function periodStats(d, range) {
  const within = (date) => !range || (date >= range.from && date <= range.to);
  const bookings = activeBookings(d).filter((b) => within(b.date));
  const payments = validPayments(d).filter((p) => within(p.date));
  const expenses = (d.Expenses || []).filter((e) => within(e.date));
  const purchases = (d.Purchase || []).filter((p) => within(p.date));
  return {
    bookings: bookings.length,
    bookedValue: sum(bookings, (b) => b.value),
    collections: sum(payments, (p) => p.amount),
    expenses: sum(expenses, (e) => e.amount),
    purchases: sum(purchases, (p) => p.total),
    registrationCost: sum(activeBookings(d).filter((b) => within(b.registryDate)), (b) => b.registrationCost || 0),
  };
}

export function leadFunnel(leads = []) {
  const counts = Object.fromEntries(leadStages.map((stage) => [stage, 0]));
  for (const lead of leads) counts[lead.stage] = (counts[lead.stage] || 0) + 1;
  counts.total = leads.length;
  return counts;
}

export function projectPositions(d) {
  const counts = unitCounts(d.Units || []);
  const active = activeBookings(d);
  return (d.Projects || []).map((p) => {
    const units = (d.Units || []).filter((u) => u.project === p.id);
    const c = unitCounts(units);
    const bookings = active.filter((b) => b.project === p.id);
    const bookedValue = sum(bookings, (b) => b.value);
    const collected = sum(validPayments(d).filter((pay) => pay.project === p.id), (pay) => pay.amount);
    return {
      ...p,
      units: c.total,
      available: c.Available,
      blocked: c.Blocked,
      booked: c.Booked,
      sold: c.Sold,
      handedOver: c["Handed Over"],
      bookings: bookings.length,
      bookedValue,
      collected,
      outstanding: sum(bookings, (b) => bookingBalance(b)),
      progress: projectProgress(d, p.id),
    };
  });
}

export function dashboardReminders(d, day) {
  const base = Date.parse(day + "T12:00:00Z");
  const diff = (date) => Math.round((Date.parse(date + "T12:00:00Z") - base) / 86400000);
  const info = (date) => {
    const days = diff(date);
    return { days, state: days < 0 ? "overdue" : days === 0 ? "today" : days <= 7 ? "soon" : "upcoming" };
  };
  const items = [];
  for (const lead of d.Leads || []) {
    if (!lead.followUp || ["Booked", "Lost"].includes(lead.stage)) continue;
    const days = diff(lead.followUp);
    const t = info(lead.followUp);
    items.push({
      type: "lead",
      page: "Leads",
      title: lead.name,
      detail: `${lead.stage} · ${lead.source}`,
      date: lead.followUp,
      ...t,
      rank: days < 0 ? 0 : days === 0 ? 1 : 2,
      amount: null,
      what: "Follow up",
    });
  }
  for (const booking of activeBookings(d)) {
    if (!booking.nextDueDate || !["Booked", "Agreement Signed", "Registered"].includes(booking.status)) continue;
    const days = diff(booking.nextDueDate);
    const t = info(booking.nextDueDate);
    items.push({
      type: "booking",
      page: "Bookings",
      title: `${customerName(d, booking.customer)} · ${unitLabel(d, booking.unit)}`,
      detail: `Booking #${booking.number} · ${booking.nextDueAmount ? `Next due ₹${booking.nextDueAmount}` : "Payment due"}`,
      date: booking.nextDueDate,
      ...t,
      rank: days < 0 ? 0 : days === 0 ? 1 : 2,
      amount: booking.nextDueAmount || null,
      what: "Collect",
    });
  }
  for (const job of d.Maintenance || []) {
    if (job.status === "Completed" || !job.dueDate) continue;
    const days = diff(job.dueDate);
    const t = info(job.dueDate);
    items.push({ type: "maintenance", page: "Maintenance", title: job.asset, detail: `${job.type} · ${job.status}`, date: job.dueDate, ...t, rank: days < 0 ? 0 : days === 0 ? 1 : 2, amount: null, what: "Complete" });
  }
  return items.sort((a, b) => a.rank - b.rank || String(a.date).localeCompare(String(b.date)));
}

export function monthlyBookingsSeries(d, through, months = 6) {
  const end = new Date(through + "T00:00:00Z");
  const series = [];
  for (let i = months - 1; i >= 0; i--) {
    const dt = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - i, 1));
    const key = dt.toISOString().slice(0, 7);
    const bookings = activeBookings(d).filter((b) => String(b.date).slice(0, 7) === key);
    const collections = validPayments(d).filter((p) => String(p.date).slice(0, 7) === key);
    series.push({ key, label: dt.toLocaleString("en-US", { month: "short", timeZone: "UTC" }), bookings: sum(bookings, (b) => b.value), collected: sum(collections, (p) => p.amount) });
  }
  return series;
}

export function activeMonthlyCommitments(d, month) {
  return sum((d.Expenses || []).filter((e) => e.type !== "Extra" && activeInMonth(e, month, "date", "until")), (e) => e.amount);
}

export const employeeActiveInMonth = activeInMonth;

// Self-check used by the test suite to guard default master catalogues.
export function validateModel() {
  const data = init();
  const ids = data.Masters.map((m) => m.id);
  if (new Set(ids).size !== ids.length) throw Error("Default master ids must be unique.");
  for (const master of data.Masters) {
    if (!masterTypes.includes(master.type)) throw Error(`Unknown master type: ${master.type}`);
    if (!master.name) throw Error("Default master name is required.");
    if (master.type === "Material" && !materialUnits.includes(master.unit)) throw Error(`Invalid unit for ${master.name}`);
  }
  for (const list of [masterTypes, unitStatuses, leadStages, projectTypes, projectStatuses, bookingStatuses]) {
    if (new Set(list).size !== list.length) throw Error("List values must be unique.");
  }
  return true;
}
