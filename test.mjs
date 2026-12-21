import { createService } from "./packages/aartha-core/src/service.js";
import { edition } from "./src/edition.js";
import {
  apply,
  init,
  bookingBalance,
  dashboardReminders,
  leadFunnel,
  monthlyBookingsSeries,
  periodStats,
  projectPositions,
  projectProgress,
  unitCounts,
  validateModel,
} from "./src/model.js";
import { periodRange, today } from "./packages/aartha-core/src/domain.js";
import assert from "node:assert/strict";

const { handle } = createService(edition);
let row,
  cookie = "",
  d = {};
const store = {
  read: () => row,
  write(body, version) {
    row = { body, version: version + 1 };
  },
};
async function postRaw(action, k, x) {
  const res = await handle(
    new Request("http://localhost/api", {
      method: "POST",
      headers: { cookie, "X-Realty": "1" },
      body: JSON.stringify({ action, k, x, version: d.version }),
    }),
    store,
    "setup",
  );
  cookie = res.headers.get("set-cookie")?.split(";")[0] || cookie;
  return res;
}
async function call(action, k, x, fail = false) {
  const res = await postRaw(action, k, x);
  const result = await res.json();
  if (fail) {
    assert.ok(result.error, `Expected failure for ${k} ${x?.action || ""}`);
    return result;
  }
  assert.equal(result.error, undefined, result.error);
  d = result;
  return result;
}
const defaults = {
    Masters: "New master",
    Customers: "New customer",
    Projects: "New project",
    Units: "New unit",
    Leads: "New lead",
    Bookings: "New booking",
    Payments: "Record payment",
    Construction: "New milestone",
    Purchase: "Purchase order",
    Stock: "Stock adjustment",
    Expenses: "New expense",
    Vehicles: "Vehicle expense",
    Maintenance: "Maintenance job",
    Employees: "New employee",
  },
  post = (k, x, f) => call("post", k, { action: defaults[k], ...x }, f),
  user = (login) => ({ login, password: "example-password" }),
  todayMonth = () => today().slice(0, 7),
  date = "2026-12-18";

// ---- Direct workspace setup, login and defaults ----
{
  const noCompany = await (await postRaw("setup", "", { ...user("realty") })).json();
  assert.match(noCompany.error, /company name/);
  const shortPass = await (
    await postRaw("setup", "", { companyName: "Test Realty", login: "realty", password: "short" })
  ).json();
  assert.match(shortPass.error, /10 or more/);
}
await call("setup", "", {
  companyName: "Test Realty",
  city: "Rajkot",
  phone: "9000000000",
  ...user("realty"),
});
assert.equal(d.user.role, "Admin");
assert.equal(d.name, "Test Realty");
assert.equal(d.mode, "Local");
assert.equal(d.city, "Rajkot");
assert.equal(d.phone, "9000000000");
assert.equal(d.Clients, undefined);
await call("setup", "", { companyName: "Another", ...user("other") }, true);
assert.equal(edition.cookieName, "realty");
assert.equal(edition.headerName, "X-Realty");
assert.equal(d.Masters.length, 37);
assert.equal(d.Masters.filter((m) => m.type === "UnitType").length, 8);
assert.equal(d.Masters.filter((m) => m.type === "LeadSource").length, 8);
assert.equal(d.Masters.filter((m) => m.type === "Material").length, 9);
assert.equal(d.Business.invoicePrefix, "INV");
assert.ok(Array.isArray(d.Projects));
// Required header/version guards.
{
  const missingHeader = await handle(
    new Request("http://localhost/api", { method: "POST", body: JSON.stringify({ action: "read" }) }),
    store,
    "setup",
  );
  assert.ok((await missingHeader.json()).error);
}
// Version conflict guard.
{
  const stale = await handle(
    new Request("http://localhost/api", {
      method: "POST",
      headers: { cookie, "X-Realty": "1" },
      body: JSON.stringify({ action: "post", k: "Projects", x: { action: "New project", name: "Stale" }, version: 0 }),
    }),
    store,
    "setup",
  );
  assert.match((await stale.json()).error, /Refresh/);
}

// ---- Masters ----
await post("Masters", { type: "Supplier", name: "Sample Cement Co", amount: 0, gstin: "24abcde1234f1z5", state: "Gujarat", phone: "9000000001", address: "Plot 1, Rajkot" });
const supplier = d.Masters.find((m) => m.name === "Sample Cement Co");
assert.equal(supplier.gstin, "24ABCDE1234F1Z5");
await post("Masters", { type: "Supplier", name: "Bad GST", gstin: "123" }, true);
await post("Masters", { type: "Supplier", name: "Sample Cement Co" }, true);
await post("Masters", { type: "Vehicle", name: "GJ-01-RT-100" });
await post("Masters", { type: "UnitType", name: "Penthouse" });
await post("Masters", { type: "UnitType", name: "Farmhouse" });
await post("Masters", { type: "LeadSource", name: "Hoarding" });
await post("Masters", { type: "Material", name: "Steel Rod", unit: "kg" });
await post("Masters", { type: "Material", name: "Bad Unit", unit: "bucket" }, true);
await post("Masters", { type: "Unknown", name: "Nope" }, true);
const tempMaster = d.Masters.find((m) => m.name === "Farmhouse" && m.type === "UnitType");
await post("Masters", { action: "Deactivate master", id: tempMaster.id });
assert.equal(d.Masters.find((m) => m.id === tempMaster.id).active, false);
await post("Masters", { action: "Reactivate master", id: tempMaster.id });
assert.equal(d.Masters.find((m) => m.id === tempMaster.id).active, true);
await post("Masters", { action: "Delete master", id: tempMaster.id });
assert.ok(!d.Masters.some((m) => m.id === tempMaster.id));

// ---- Projects ----
await post("Projects", {
  name: "Cloud Residency",
  code: "cr-1",
  type: "Residential",
  status: "Ongoing",
  location: "Kalawad Road",
  city: "Rajkot",
  state: "Gujarat",
  reraNo: "RERA-001",
  startDate: "2026-11-01",
  endDate: "2027-12-31",
  landArea: 5000,
  budget: 5000000,
  notes: "Phase 1",
});
const project = d.Projects[0];
assert.equal(project.code, "CR-1");
assert.equal(project.date, today());
await post("Projects", { name: "Duplicate", code: "CR-1" }, true);
await post("Projects", { name: "Bad Type", code: "BAD-1", type: "Farm" }, true);
await post("Projects", { name: "Bad Dates", code: "BAD-2", startDate: "2026-12-10", endDate: "2026-12-01" }, true);
await post("Projects", { name: "Riverfront Commercial", code: "RC-2", type: "Commercial", status: "Planning", startDate: "2026-12-01" });
const project2 = d.Projects.find((p) => p.code === "RC-2");

// ---- Units ----
await post("Units", {
  project: project.id,
  unitNo: "a-101",
  tower: "A",
  floor: "10",
  type: "2BHK",
  carpetArea: 950,
  builtUpArea: 1100,
  pricePerSqft: 5000,
  facing: "East",
  parking: "Basement 1",
});
const unit = d.Units[0];
assert.equal(unit.unitNo, "A-101");
assert.equal(unit.basePrice, 5500000);
assert.equal(unit.status, "Available");
await post("Units", { project: project.id, unitNo: "A-101", type: "2BHK", carpetArea: 900, pricePerSqft: 5000 }, true);
await post("Units", { project: project.id, unitNo: "A-102", type: "2BHK", carpetArea: 1000, builtUpArea: 900, pricePerSqft: 5000 }, true);
await post("Units", { project: project.id, unitNo: "A-103", type: "Penthouse", carpetArea: 1200, pricePerSqft: 7000 });
const unit2 = d.Units.find((u) => u.unitNo === "A-103");
assert.equal(unit2.basePrice, 1200 * 7000);
await post("Units", { project: project.id, unitNo: "A-104", type: "Nope", carpetArea: 1000, pricePerSqft: 5000 }, true);
// Block / update / unblock.
await post("Units", { action: "Block", id: unit.id, blockReason: "Buyer hold", blockedUntil: "2026-12-25" });
assert.equal(d.Units.find((u) => u.id === unit.id).status, "Blocked");
await post("Units", { action: "Unblock", id: unit.id });
assert.equal(d.Units.find((u) => u.id === unit.id).status, "Available");
await post("Units", { action: "Update unit", id: unit.id, project: project.id, unitNo: "A-101", type: "2BHK", carpetArea: 950, builtUpArea: 1100, pricePerSqft: 5100 });
assert.equal(d.Units.find((u) => u.id === unit.id).basePrice, 5610000);
// Restore original price for later assertions.
await post("Units", { action: "Update unit", id: unit.id, project: project.id, unitNo: "A-101", type: "2BHK", carpetArea: 950, builtUpArea: 1100, pricePerSqft: 5000 });
await post("Units", { project: project2.id, unitNo: "S-01", type: "Shop", carpetArea: 400, pricePerSqft: 8000 });
const shop = d.Units.find((u) => u.unitNo === "S-01");

// ---- Leads, customers and conversion ----
await post("Leads", {
  name: "Riya Sharma",
  phone: "+91 90000 00002",
  email: "riya@example.com",
  source: "Website",
  project: project.id,
  unitType: "2BHK",
  budgetMin: 4500000,
  budgetMax: 6000000,
  stage: "New",
  assignedTo: "Sales 1",
  followUp: "2026-12-22",
  notes: "Wants east facing",
});
const lead = d.Leads[0];
assert.equal(lead.number, 1);
assert.equal(lead.source, "Website");
await post("Leads", { name: "Bad Budget", phone: "9000000003", source: "Website", budgetMin: 100, budgetMax: 50 }, true);
await post("Leads", { name: "No Source", phone: "9000000004", source: "Unknown" }, true);
await post("Leads", { action: "Log follow-up", id: lead.id, stage: "Site Visit", followUp: "2026-12-24", note: "Visited site" });
assert.equal(d.Leads.find((l) => l.id === lead.id).stage, "Site Visit");
assert.equal(d.Leads.find((l) => l.id === lead.id).followUps.length, 1);
await post("Leads", { action: "Update lead", id: lead.id, name: "Riya Sharma", phone: "+91 90000 00002", source: "Referral", project: project.id, unitType: "2BHK", budgetMin: 4500000, budgetMax: 6000000, stage: "Site Visit", followUp: "2026-12-24", notes: "Updated" });
assert.equal(d.Leads.find((l) => l.id === lead.id).source, "Referral");
await post("Leads", { action: "Convert to customer", id: lead.id });
const riya = d.Customers.find((c) => c.name === "Riya Sharma");
assert.ok(riya);
assert.equal(d.Leads.find((l) => l.id === lead.id).customer, riya.id);
assert.equal(d.Leads.find((l) => l.id === lead.id).stage, "Negotiation");
// Convert again reuses the customer by phone.
await post("Leads", { action: "Convert to customer", id: lead.id });
assert.equal(d.Customers.filter((c) => c.phone === riya.phone).length, 1);
// Lost lead cannot convert.
await post("Leads", { name: "Lost Lead", phone: "9000000005", source: "Walk-in" });
const lostLead = d.Leads.find((l) => l.name === "Lost Lead");
await post("Leads", { action: "Mark lost", id: lostLead.id, lostReason: "" }, true);
await post("Leads", { action: "Mark lost", id: lostLead.id, lostReason: "No budget" });
// Mark lost expects lostReason; convert now fails.
await post("Leads", { action: "Convert to customer", id: lostLead.id }, true);
await post("Customers", { name: "Amit Patel", phone: "9000000006", email: "amit@example.com", pan: "abcde1234f", aadhaar: "1234 5678 9012", address: "Street 1", city: "Rajkot", state: "Gujarat" });
const amit = d.Customers.find((c) => c.name === "Amit Patel");
assert.equal(amit.pan, "ABCDE1234F");
assert.equal(amit.aadhaar, "123456789012");
await post("Customers", { name: "Bad PAN", phone: "9000000007", pan: "123" }, true);
await post("Customers", { name: "Bad Phone", phone: "12" }, true);

// ---- Bookings, payments, agreement, registration, handover ----
await post("Bookings", {
  unit: unit.id,
  customer: riya.id,
  date: "2026-12-05",
  value: 5500000,
  paymentPlan: "Construction Linked",
  salesAgent: "Sales 1",
  brokeragePercent: 1,
  nextDueDate: "2026-12-25",
  nextDueAmount: 500000,
  notes: "Corner unit",
});
let booking = d.Bookings[0];
assert.equal(booking.number, 1);
assert.equal(booking.status, "Booked");
assert.equal(booking.date, "2026-12-05");
assert.equal(d.Units.find((u) => u.id === unit.id).status, "Booked");
assert.equal(d.Units.find((u) => u.id === unit.id).bookingId, booking.id);
await post("Bookings", { unit: unit.id, customer: amit.id, value: 5500000, paymentPlan: "Down Payment" }, true);
await post("Bookings", { unit: shop.id, customer: amit.id, date: "2026-12-06", value: 3200000, paymentPlan: "Down Payment", nextDueAmount: 3200001 }, true);
await post("Bookings", { unit: shop.id, customer: amit.id, date: "2026-12-06", value: 3200000, paymentPlan: "Down Payment", nextDueDate: "2026-12-27", nextDueAmount: 500000 });
const shopBooking = d.Bookings.find((b) => b.unit === shop.id);
// Update open booking.
await post("Bookings", { action: "Update", id: booking.id, date: "2026-12-05", value: 5500000, paymentPlan: "Construction Linked", salesAgent: "Sales 1", brokeragePercent: 1, nextDueDate: "2026-12-25", nextDueAmount: 500000, notes: "Corner unit, park facing" });
assert.equal(d.Bookings.find((b) => b.id === booking.id).notes, "Corner unit, park facing");
// Payments.
await post("Payments", { booking: booking.id, date: "2026-12-06", amount: 500000, mode: "Bank Transfer", reference: "UTR-1", note: "Booking advance" });
let payment1 = d.Payments[0];
assert.equal(payment1.number, 1);
assert.equal(d.Bookings.find((b) => b.id === booking.id).paid, 500000);
await post("Payments", { booking: booking.id, date: "2026-12-01", amount: 1000, mode: "Cash" }, true); // before booking date
await post("Payments", { booking: booking.id, date: "2026-12-07", amount: 6000000, mode: "Cash" }, true); // over outstanding
await post("Payments", { booking: booking.id, date: "2026-12-07", amount: 1234.56, mode: "UPI" });
const payment2 = d.Payments[0];
assert.equal(d.Bookings.find((b) => b.id === booking.id).paid, 501234.56);
await post("Payments", { action: "Reverse receipt", id: payment2.id, reverseReason: "Wrong entry" });
assert.equal(d.Payments.find((p) => p.id === payment2.id).reversed, true);
assert.equal(d.Bookings.find((b) => b.id === booking.id).paid, 500000);
await post("Payments", { action: "Reverse receipt", id: payment2.id, reverseReason: "Again" }, true);
// Shop booking payment & cancellation.
await post("Payments", { booking: shopBooking.id, date: "2026-12-07", amount: 100000, mode: "Cheque" });
await post("Bookings", { action: "Cancel booking", id: shopBooking.id }, true);
await post("Bookings", { action: "Cancel booking", id: shopBooking.id, cancelReason: "Buyer backed out" });
assert.equal(d.Bookings.find((b) => b.id === shopBooking.id).status, "Cancelled");
assert.equal(d.Units.find((u) => u.id === shop.id).status, "Available");
assert.equal(bookingBalance(d.Bookings.find((b) => b.id === shopBooking.id)), 0);
await post("Payments", { booking: shopBooking.id, amount: 10, mode: "Cash" }, true); // cancelled booking cannot receive
// Agreement → registration → handover.
await post("Bookings", { action: "Register", id: booking.id, registryNo: "REG-1" }, true); // must sign first
await post("Bookings", { action: "Sign agreement", id: booking.id, agreementNo: "AGR-1", agreementDate: "2026-12-04" }, true); // before booking
await post("Bookings", { action: "Sign agreement", id: booking.id, agreementNo: "AGR-1", agreementDate: "2026-12-10" });
assert.equal(d.Bookings.find((b) => b.id === booking.id).status, "Agreement Signed");
await post("Bookings", { action: "Register", id: booking.id, registryNo: "REG-1", registryDate: "2026-12-09" }, true); // before agreement
await post("Bookings", { action: "Register", id: booking.id, registryNo: "REG-1", registryDate: "2026-12-12", registrationCost: 300000 });
assert.equal(d.Bookings.find((b) => b.id === booking.id).status, "Registered");
assert.equal(d.Units.find((u) => u.id === unit.id).status, "Sold");
await post("Units", { action: "Block", id: unit.id, blockReason: "Nope" }, true);
await post("Units", { action: "Update unit", id: unit.id, project: project.id, unitNo: "A-101", type: "2BHK", carpetArea: 950, pricePerSqft: 5000 }, true); // locked
await post("Bookings", { action: "Handover", id: booking.id, handoverDate: "2026-12-11" }, true); // before registry
await post("Bookings", { action: "Handover", id: booking.id, handoverDate: "2026-12-15", handoverNote: "Keys handed" });
assert.equal(d.Bookings.find((b) => b.id === booking.id).status, "Handed Over");
assert.equal(d.Units.find((u) => u.id === unit.id).status, "Handed Over");
await post("Bookings", { action: "Cancel booking", id: booking.id, cancelReason: "Too late" }, true);
// Add another unit and a third lead/customer for analytics.
await post("Units", { project: project.id, unitNo: "B-201", type: "3BHK", carpetArea: 1300, pricePerSqft: 5600 });
const unit3 = d.Units.find((u) => u.unitNo === "B-201");
await post("Bookings", { unit: unit3.id, customer: amit.id, date: date, value: 7280000, paymentPlan: "Time Linked", nextDueDate: "2026-12-24", nextDueAmount: 728000 });
const booking3 = d.Bookings[0];
await post("Payments", { booking: booking3.id, date, amount: 1000000, mode: "Bank Transfer" });

// ---- Construction ----
await post("Construction", { project: project.id, title: "Slab 10th floor", category: "Structure", plannedStart: "2026-12-01", plannedEnd: "2026-12-20", status: "In Progress", progress: 40, cost: 1000000, notes: "On track" });
let milestone = d.Construction[0];
await post("Construction", { project: project.id, title: "Bad complete", status: "Completed", progress: 50 }, true);
await post("Construction", { project: project.id, title: "Bad end", plannedStart: "2026-12-10", plannedEnd: "2026-12-01" }, true);
await post("Construction", { action: "Update progress", id: milestone.id, progress: 60, status: "In Progress", cost: 1200000, notes: "Rebar done" });
milestone = d.Construction.find((c) => c.id === milestone.id);
assert.equal(milestone.progress, 60);
assert.equal(milestone.cost, 1200000);
await post("Construction", { action: "Update progress", id: milestone.id, progress: 50, status: "Completed" });
assert.equal(d.Construction.find((c) => c.id === milestone.id).status, "In Progress");
await post("Construction", { action: "Update progress", id: milestone.id, progress: 120 }, true);
await post("Construction", { action: "Complete milestone", id: milestone.id, actualEnd: "2026-12-10", cost: 1250000, notes: "Done" });
milestone = d.Construction.find((c) => c.id === milestone.id);
assert.equal(milestone.status, "Completed");
assert.equal(milestone.progress, 100);
assert.equal(milestone.cost, 1250000);
await post("Construction", { action: "Complete milestone", id: milestone.id }, true);
await post("Construction", { project: project.id, title: "Painting", category: "Finishing", plannedStart: "2026-12-15", progress: 25, cost: 500000 });
const painting = d.Construction[0];
await post("Construction", { action: "Update progress", id: painting.id, progress: 100, status: "Delayed", cost: 520000 });
assert.equal(d.Construction.find((c) => c.id === painting.id).status, "Completed");
assert.ok(d.Construction.find((c) => c.id === painting.id).actualEnd);
assert.equal(projectProgress(d, project.id), Math.round((1250000 * 100 + 520000 * 100) / 1770000));

// ---- Purchase & stock ----
const cement = d.Masters.find((m) => m.name === "Cement");
const steel = d.Masters.find((m) => m.name === "TMT Steel");
await post("Purchase", { supplier: supplier.id, material: cement.id, project: project.id, date: "2026-12-08", qty: 100, rate: 400, charges: 1000, paid: 5000, notes: "Cement lot 1" });
let po = d.Purchase[0];
assert.equal(po.number, 1);
assert.equal(po.total, 41000);
assert.equal(po.date, "2026-12-08");
await post("Purchase", { supplier: supplier.id, material: cement.id, qty: 0, rate: 400 }, true);
await post("Purchase", { supplier: supplier.id, material: cement.id, qty: 10, rate: 400, paid: 5000 }, true);
await post("Purchase", { action: "Receive", id: po.id, receiveQty: 60, extra: 200 });
assert.equal(d.Purchase.find((p) => p.id === po.id).received, 60);
assert.equal(d.Purchase.find((p) => p.id === po.id).total, 41200);
assert.equal(d.Stock.find((s) => s.id === cement.id).qty, 60);
assert.equal(d.Stock.find((s) => s.id === cement.id).cost, 413.33);
await post("Purchase", { action: "Receive", id: po.id, receiveQty: 41 }, true);
await post("Purchase", { action: "Receive", id: po.id, receiveQty: 40, extra: 0 });
assert.equal(d.Stock.find((s) => s.id === cement.id).qty, 100);
assert.equal(d.Stock.find((s) => s.id === cement.id).cost, 412);
assert.equal(d.StockLedger.length, 2);
await post("Purchase", { action: "Receive", id: po.id, receiveQty: 1 }, true);
await post("Purchase", { action: "Pay supplier", id: po.id, amount: 10000, mode: "Bank Transfer", reference: "NEFT-1" });
assert.equal(d.Purchase.find((p) => p.id === po.id).paid, 15000);
await post("Purchase", { action: "Pay supplier", id: po.id, amount: 30000 }, true);
await post("Purchase", { action: "Pay supplier", id: po.id, amount: 26200, mode: "NEFT" });
assert.equal(d.Purchase.find((p) => p.id === po.id).paid, 41200);
await post("Purchase", { action: "Pay supplier", id: po.id, amount: 1 }, true);
await post("Masters", { action: "Delete master", id: supplier.id }, true);
await post("Masters", { action: "Delete master", id: cement.id }, true);
// Stock adjustments.
await post("Stock", { item: steel.id, adjustment: "Add stock", qty: 50, cost: 60, reason: "Opening stock", note: "Site store" });
assert.equal(d.Stock.find((s) => s.id === steel.id).qty, 50);
assert.equal(d.Stock.find((s) => s.id === steel.id).cost, 60);
await post("Stock", { item: steel.id, adjustment: "Write-off", qty: 5, reason: "Rust" });
assert.equal(d.Stock.find((s) => s.id === steel.id).qty, 45);
await post("Stock", { item: steel.id, adjustment: "Write-off", qty: 500, reason: "Too much" }, true);
await post("Stock", { item: steel.id, adjustment: "Issue to site", qty: 10, reason: "Slab work" }, true); // missing project
await post("Stock", { item: steel.id, adjustment: "Issue to site", qty: 10, project: project.id, reason: "Slab work", note: "Tower A" });
assert.equal(d.Stock.find((s) => s.id === steel.id).qty, 35);
assert.equal(d.StockLedger[0].type, "Issued to site");
assert.equal(d.StockLedger[0].qty, -10);
await post("Stock", { item: steel.id, adjustment: "Add stock", qty: 5, reason: "Top up" });
assert.equal(d.Stock.find((s) => s.id === steel.id).qty, 40);
assert.equal(d.Stock.find((s) => s.id === steel.id).cost, 60);

// ---- Expenses ----
await post("Expenses", { name: "Site office rent", category: "Rent", type: "Fixed", until: "2027-03", amount: 25000, paidStatus: "Unpaid", voucher: "" });
let expense = d.Expenses[0];
assert.equal(expense.category, "Rent");
assert.equal(expense.paid, 0);
assert.equal(expense.date, today());
assert.equal(expense.voucher, "EXP-0001");
await post("Expenses", { name: "Bad category", category: "Nope", type: "Fixed", amount: 100 }, true);
await post("Expenses", { action: "Mark paid", id: expense.id });
expense = d.Expenses.find((e) => e.id === expense.id);
assert.equal(expense.paid, 25000);
assert.equal(expense.paidOn, today());
await post("Expenses", { action: "Mark unpaid", id: expense.id });
expense = d.Expenses.find((e) => e.id === expense.id);
assert.equal(expense.paid, 0);
await post("Expenses", { action: "Update", id: expense.id, name: "Site office rent", category: "Rent", type: "EMI", loan: "HDFC loan 123", until: "2027-03", amount: 30000, paidStatus: "Paid", voucher: expense.voucher });
expense = d.Expenses.find((e) => e.id === expense.id);
assert.equal(expense.amount, 30000);
assert.equal(expense.paid, 30000);
assert.equal(expense.type, "EMI");
await post("Expenses", { name: "Marketing launch", category: "Marketing", type: "Extra", amount: 50000, paidStatus: "Paid" });
assert.equal(d.Expenses[0].until, "");

// ---- Vehicles ----
await post("Vehicles", { name: "GJ-01-RT-100", type: "Diesel", litres: 20, distance: 300, amount: 2000, note: "Full tank" });
assert.equal(d.Vehicles[0].name, "GJ-01-RT-100");
await post("Vehicles", { name: "GJ-01-RT-100", type: "Diesel", litres: 0, amount: 100 }, true);
await post("Vehicles", { name: "GJ-01-RT-100", type: "Car wash", amount: 100 }, true);
await post("Vehicles", { name: "Gone", type: "Toll", amount: 100 }, true);

// ---- Maintenance ----
await post("Maintenance", { asset: "Site lift", type: "Service", dueDate: "2026-12-25", cost: 5000, vendor: "Lift Co", note: "Quarterly service" });
let job = d.Maintenance[0];
assert.equal(job.status, "Open");
await post("Maintenance", { action: "Complete", id: job.id, completed: "2026-12-19", cost: 5200, note: "Done" });
job = d.Maintenance.find((m) => m.id === job.id);
assert.equal(job.status, "Completed");
assert.equal(job.cost, 5200);
await post("Maintenance", { action: "Complete", id: job.id }, true);
await post("Maintenance", { asset: "Site lift", type: "Unknown" }, true);
await post("Maintenance", { action: "Update", id: job.id, asset: "Site lift", type: "Repair", dueDate: "2026-12-28", cost: 5500, vendor: "Lift Co", note: "Updated" });
assert.equal(d.Maintenance.find((m) => m.id === job.id).type, "Repair");

// ---- Employees ----
await post("Employees", { name: "Asha Mehta", job: "Site Engineer", phone: "9000000010", amount: 45000, bank: "SBI", account: "123456789012", ifsc: "sbin0001234" });
await post("Employees", { name: "Ravi Shah", job: "Sales Executive", phone: "9000000011", amount: 30000, bank: "HDFC", account: "987654321098", ifsc: "HDFC0000123" });
const asha = d.Employees.find((e) => e.name === "Asha Mehta");
const ravi = d.Employees.find((e) => e.name === "Ravi Shah");
assert.equal(asha.ifsc, "SBIN0001234");
await post("Employees", { action: "Pay salary", employee: asha.id, month: "2026-12", amount: 45000, note: "December" });
assert.equal(d.Payroll.length, 1);
assert.equal(d.Payroll[0].date, today());
await post("Employees", { action: "Pay salary", employee: asha.id, month: "2026-12", amount: 45000 }, true);
await post("Employees", { action: "Pay salary", employee: asha.id, month: "bad", amount: 45000 }, true);
await post("Employees", { action: "Record exit", id: ravi.id, exit: "2026-11-30", exitReason: "Resigned" });
assert.equal(d.Employees.find((e) => e.id === ravi.id).active, false);
await post("Employees", { action: "Reactivate", id: ravi.id });
assert.equal(d.Employees.find((e) => e.id === ravi.id).active, true);
await post("Employees", { action: "Update", id: ravi.id, name: "Ravi Shah", job: "Sales Manager", phone: "9000000011", amount: 35000, bank: "HDFC", account: "987654321098", ifsc: "HDFC0000123" });
assert.equal(d.Employees.find((e) => e.id === ravi.id).amount, 35000);

// ---- Access control and read shapes ----
await post("Users", { ...user("reader"), rights: { Projects: "Read", Units: "Write", Bookings: "Write", Reports: "Read" } });
await post("Users", { ...user("bad-rights"), rights: { Nope: "Read" } }, true);
await post("Users", { ...user("bad-perm"), rights: { Projects: "Admin" } }, true);
await post("Users", { ...user("hr-reader"), rights: { Employees: "Read", Masters: "Read" } });
await post("Users", { ...user("accounts"), rights: { Payments: "Write" } });
const staff = d.Users.find((u) => u.login === "reader");
await post("Users", { id: staff.id, rights: { Projects: "Read", Units: "Write", Bookings: "Write", Reports: "Read" } });
await call("login", "", user("reader"));
assert.ok(Array.isArray(d.Projects));
assert.ok(Array.isArray(d.Bookings));
assert.ok(Array.isArray(d.Units));
assert.ok(Array.isArray(d.Customers));
assert.ok(d.summary && Array.isArray(d.summary.Projects));
assert.equal(d.Business, undefined);
assert.ok(d.Masters.every((m) => ["UnitType", "LeadSource", "Rate"].includes(m.type)));
await post("Projects", { name: "No write", code: "NW-1" }, true);
await post("Payments", { booking: booking3.id, amount: 10, mode: "Cash" }, true);
await post("Users", { ...user("nope"), rights: { Projects: "Read" } }, true);
await post("Units", { project: project.id, unitNo: "C-1", type: "2BHK", carpetArea: 900, pricePerSqft: 5000 });
const staffUnit = d.Units.find((u) => u.unitNo === "C-1");
assert.ok(staffUnit);
await post("Bookings", { unit: staffUnit.id, customer: amit.id, date: date, value: 4500000, paymentPlan: "Down Payment" });
assert.equal(d.Bookings.find((b) => b.unit === staffUnit.id).status, "Booked");
await call("login", "", user("accounts"));
assert.ok(Array.isArray(d.Payments));
assert.ok(Array.isArray(d.Bookings));
assert.ok(Array.isArray(d.Customers));
assert.ok(Array.isArray(d.Projects));
assert.ok(Array.isArray(d.Units));
assert.equal(d.Leads, undefined);
assert.equal(d.Purchase, undefined);
assert.equal(d.summary, undefined);
await call("login", "", user("hr-reader"));
assert.equal(d.Employees.find((e) => e.id === asha.id).account, "9012");
assert.ok(Array.isArray(d.Payroll));
assert.equal(d.Projects, undefined);
assert.equal(d.Bookings, undefined);
assert.equal(d.Business.rera, "");
await call("login", "", user("realty"));

// ---- Analytics ----
const counts = unitCounts(d.Units);
assert.equal(counts.total, d.Units.length);
assert.equal(counts["Handed Over"], 1);
assert.equal(counts.Booked, 2);
assert.equal(counts.Available, 2);
const funnel = leadFunnel(d.Leads);
assert.equal(funnel.total, d.Leads.length);
assert.equal(funnel.Lost, 1);
const positions = projectPositions(d);
const first = positions.find((p) => p.id === project.id);
assert.equal(first.units, 4);
assert.equal(first.handedOver, 1);
assert.equal(first.booked, 2);
assert.equal(first.bookedValue, 5500000 + 7280000 + 4500000);
assert.equal(first.outstanding, 5000000 + 6280000 + 4500000);
const todayDate = today();
const stats = periodStats(d, periodRange("month", todayDate));
assert.equal(stats.collections, 500000 + 100000 + 1000000); // cancelled booking receipt remains valid
assert.equal(stats.expenses, 30000 + 50000);
assert.equal(stats.purchases, 41200);
assert.equal(stats.registrationCost, 300000);
const reminders = dashboardReminders(d, todayDate);
assert.ok(reminders.some((r) => r.type === "booking" && r.page === "Bookings"));
assert.ok(reminders.some((r) => r.type === "lead"));
const series = monthlyBookingsSeries(d, todayDate);
assert.equal(series.length, 6);
assert.equal(series.at(-1).key, todayDate.slice(0, 7));
const active = d.Bookings.filter((b) => b.status !== "Cancelled");
assert.equal(active.length, 3);
assert.equal(bookingBalance(active.find((b) => b.id === booking3.id)), 6280000);

// ---- Backup and restore ----
const backupRes = await postRaw("backup", "", {});
assert.equal(backupRes.headers.get("content-disposition"), `attachment; filename=${edition.backupFile}`);
const backup = await backupRes.json();
assert.equal(backup.schema, "aartha-realty-backup");
assert.equal(backup.format, 1);
assert.equal(backup.company.id, backup.company.id);
assert.equal(backup.company.data.Projects.find((p) => p.code === "CR-1").name, "Cloud Residency");
// Staff cannot restore.
await call("login", "", user("reader"));
const denied = await postRaw("restore", "", backup);
assert.match((await denied.json()).error, /administrator/);
await call("login", "", user("realty"));
const modified = structuredClone(backup);
modified.company.data.Projects.find((p) => p.code === "CR-1").name = "Cloud Residency Restored";
const restored = await call("restore", "", modified);
assert.equal(restored.ok, true);
await call("read", "", {});
assert.equal(d.Projects.find((p) => p.code === "CR-1").name, "Cloud Residency Restored");
// Invalid schema and foreign company are rejected.
const badSchema = structuredClone(modified);
badSchema.schema = "aartha-other-backup";
assert.match((await call("restore", "", badSchema, true)).error, /Invalid/);
const foreign = structuredClone(modified);
foreign.company.id = crypto.randomUUID();
assert.match((await call("restore", "", foreign, true)).error, /another company/);

// ---- Shared owner-onboarding mode remains available to other editions ----
{
  const { handle: legacyHandle } = createService({ ...edition, directSetup: false });
  let lrow, lcookie = "", ld = {};
  const lstore = {
    read: () => lrow,
    write(body, version) {
      lrow = { body, version: version + 1 };
    },
  };
  async function lpost(action, k, x) {
    const res = await legacyHandle(
      new Request("http://localhost/api", {
        method: "POST",
        headers: { cookie: lcookie, "X-Realty": "1" },
        body: JSON.stringify({ action, k, x, version: ld.version }),
      }),
      lstore,
      "setup",
    );
    lcookie = res.headers.get("set-cookie")?.split(";")[0] || lcookie;
    return res;
  }
  async function lcall(action, k, x, fail = false) {
    const result = await (await lpost(action, k, x)).json();
    if (fail) {
      assert.ok(result.error, `Expected failure for ${k || action}`);
      return result;
    }
    assert.equal(result.error, undefined, result.error);
    ld = result;
    return result;
  }
  await lcall("setup", "", { key: "wrong", ...user("owner") }, true);
  await lcall("setup", "", { key: "setup", ...user("owner") });
  assert.equal(ld.user.role, "Owner");
  await lcall("post", "Clients", { name: "Test Realty", city: "Rajkot", mode: "Local", ...user("realty") });
  assert.equal(ld.Clients.length, 1);
  await lcall("login", "", user("realty"));
  assert.equal(ld.user.role, "Admin");
  await lcall("login", "", user("owner"));
  const record = JSON.stringify({
    id: crypto.randomUUID(),
    name: "Offline Realty",
    city: "Surat",
    phone: "9000000020",
    created: date,
    mode: "Local",
    users: 3,
  });
  await lcall("post", "Clients", { action: "Register offline workspace", record });
  await lcall("post", "Clients", { action: "Register offline workspace", record });
  assert.equal(ld.Clients.length, 2);
  assert.equal(ld.Clients.filter((c) => c.id === JSON.parse(record).id).length, 1);
  assert.equal(ld.Clients.find((c) => c.offline).users, 3);
  await lcall("post", "Clients", { name: "Second Realty", city: "Surat", mode: "Cloud", ...user("second") });
  const second = ld.Clients.find((c) => c.name === "Second Realty");
  assert.ok(second);
  await lcall("post", "Clients", { name: "Duplicate Login", mode: "Cloud", ...user("second") }, true);
  await lcall("login", "", user("second"));
  assert.equal(ld.name, "Second Realty");
  assert.equal(ld.Clients, undefined);
  await lcall("post", "Projects", { action: "New project", name: "Second Project", code: "SP-1" });
  assert.equal(ld.Projects.length, 1);
  assert.equal(ld.Projects[0].name, "Second Project");
}

// ---- Logout ----
await call("logout", "", {});
assert.equal(d.user, undefined);
const afterLogout = await postRaw("post", "Projects", { name: "After logout", code: "AL-1" });
assert.ok((await afterLogout.json()).error);

// ---- Pure model validation / helpers ----
assert.equal(validateModel(), true);
const fresh = init();
assert.equal(fresh.Projects.length, 0);
assert.deepEqual(Object.keys(fresh).sort(), [
  "Bookings",
  "Business",
  "Construction",
  "Customers",
  "Employees",
  "Expenses",
  "Leads",
  "Masters",
  "Maintenance",
  "Payments",
  "Payroll",
  "Projects",
  "Purchase",
  "Stock",
  "StockLedger",
  "Units",
  "Vehicles",
].sort());
assert.equal(unitCounts([]).total, 0);
const sample = init();
apply(sample, "Masters", "New master", { type: "Supplier", name: "S", amount: 0 }, "id-1", "2026-12-20");
apply(sample, "Masters", "New master", { type: "UnitType", name: "Studio", amount: 0 }, "id-2", "2026-12-20");
apply(sample, "Masters", "New master", { type: "LeadSource", name: "Camp", amount: 0 }, "id-3", "2026-12-20");
apply(sample, "Projects", "New project", { name: "P", code: "P", startDate: "2026-12-01" }, "id-4", "2026-12-20");
apply(sample, "Units", "New unit", { project: "id-4", unitNo: "1", type: "Studio", carpetArea: 500, pricePerSqft: 1000 }, "id-5", "2026-12-20");
assert.equal(sample.Units[0].basePrice, 500000);
apply(sample, "Customers", "New customer", { name: "C", phone: "9000000000" }, "id-6", "2026-12-20");
apply(sample, "Bookings", "New booking", { unit: "id-5", customer: "id-6", value: 500000, paymentPlan: "Custom" }, "id-7", "2026-12-20");
assert.equal(sample.Units[0].status, "Booked");
apply(sample, "Leads", "New lead", { name: "L", phone: "9000000001", source: "Camp", unitType: "Studio" }, "id-8", "2026-12-20");
assert.equal(sample.Leads[0].source, "Camp");

console.log("Realty workflow passed");
