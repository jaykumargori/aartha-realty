// Local demo workspace for AARTHA Realty. Runs entirely in memory; no company
// database on disk is created or modified. Credentials: owner / sample-owner-1
// (setup code "demo") and realty / sample-realty-1 (company admin).
import { createService } from "./packages/aartha-core/src/service.js";
import { edition } from "./src/edition.js";
import { init, apply } from "./src/model.js";

const { handle } = createService(edition);
let row;
const store = {
  read: () => row,
  write(body, version) {
    row = { body, version: version + 1 };
  },
};
let cookie;
async function send(action, x, k) {
  const r = await handle(
    new Request("http://localhost/api", {
      method: "POST",
      headers: { "X-Realty": "1", cookie: cookie || "" },
      body: JSON.stringify({ action, x, k, version: row?.version }),
    }),
    store,
    "demo",
  );
  cookie = r.headers.get("set-cookie")?.split(";")[0] || cookie;
  const body = await r.json();
  if (body.error) throw Error(body.error);
  return body;
}

await send("setup", { key: "demo", login: "owner", password: "sample-owner-1" });
await send(
  "post",
  {
    name: "AARTHA Realty Demo",
    city: "Rajkot",
    phone: "9000000000",
    mode: "Local",
    login: "realty",
    password: "sample-realty-1",
  },
  "Clients",
);
const state = JSON.parse(row.body),
  s = state,
  d = state.clients[0].data;
const NOW = Date.parse("2026-12-20T07:00:00Z");
const sampleTime = (offsetMs = 0) => new Date(NOW + 19800000 + offsetMs).toISOString();
const post = (k, x, days = 0, forceAction) =>
  apply(d, k, forceAction || x.action || defaultAction[k], x, crypto.randomUUID(), sampleTime(-days * 86400000).slice(0, 10));
const defaultAction = {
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
  Masters: "New master",
};

// Masters
post("Masters", { type: "Supplier", name: "Shreeji Building Materials", amount: 0, gstin: "24ABCDE1234F1Z5", state: "Gujarat", phone: "9825000001", address: "Gondal Road, Rajkot" });
post("Masters", { type: "Supplier", name: "Metro Steel Traders", amount: 0, gstin: "24ABCDE5678F1Z2", state: "Gujarat", phone: "9825000002" });
post("Masters", { type: "Supplier", name: "Aakar Tiles & Sanitary", amount: 0, state: "Gujarat", phone: "9825000003" });
post("Masters", { type: "Vehicle", name: "GJ-03-RT-4421" });
post("Masters", { type: "Vehicle", name: "GJ-03-RT-7788" });
post("Masters", { type: "Vehicle", name: "GJ-03-RT-1200" });
post("Masters", { type: "UnitType", name: "Penthouse" });
post("Masters", { type: "LeadSource", name: "Hoardings" });
const supplier = d.Masters.find((m) => m.name === "Shreeji Building Materials").id;
const cement = d.Masters.find((m) => m.name === "Cement").id;
const steel = d.Masters.find((m) => m.name === "TMT Steel").id;
const tiles = d.Masters.find((m) => m.name === "Tiles").id;
const paint = d.Masters.find((m) => m.name === "Paint").id;

apply(
  d,
  "Business",
  "Business details",
  {
    gstin: "24AAACA1234F1Z9",
    state: "Gujarat",
    address: "401, AARTHA House, Kalawad Road, Rajkot",
    rera: "PR/GJ/RAJKOT/2026/00123",
    invoicePrefix: "ARY",
    phone: "0281-2223333",
    email: "hello@aartharealty.example",
  },
  crypto.randomUUID(),
  sampleTime().slice(0, 10),
);

// Projects
post("Projects", {
  name: "Skyline Residency",
  code: "SR-1",
  type: "Residential",
  status: "Ongoing",
  location: "150 Feet Ring Road, Rajkot",
  city: "Rajkot",
  state: "Gujarat",
  reraNo: "PR/GJ/RAJKOT/2026/00123",
  startDate: "2026-09-01",
  endDate: "2028-03-31",
  landArea: 12000,
  budget: 85000000,
  notes: "Three towers, 2 & 3 BHK homes",
}, 30);
post("Projects", {
  name: "Riverfront Business Park",
  code: "RBP-2",
  type: "Commercial",
  status: "Ongoing",
  location: "Kalawad Road, Rajkot",
  city: "Rajkot",
  state: "Gujarat",
  reraNo: "PR/GJ/RAJKOT/2026/00456",
  startDate: "2026-10-15",
  endDate: "2028-06-30",
  landArea: 9000,
  budget: 62000000,
  notes: "Showrooms and offices",
}, 20);
post("Projects", {
  name: "Green Meadows Plots",
  code: "GMP-3",
  type: "Plotted",
  status: "Planning",
  location: "Shapar, Rajkot",
  city: "Rajkot",
  state: "Gujarat",
  startDate: "2026-12-01",
  endDate: "2027-12-31",
  landArea: 18000,
  budget: 18000000,
}, 2);
const skyline = d.Projects.find((p) => p.code === "SR-1");
const riverfront = d.Projects.find((p) => p.code === "RBP-2");

// Units
const unitSpecs = [
  [skyline, "A-101", "A", "10", "2BHK", 950, 1100, 5200, "East"],
  [skyline, "A-102", "A", "10", "2BHK", 960, 1120, 5200, "West"],
  [skyline, "A-201", "A", "20", "3BHK", 1350, 1550, 5500, "East"],
  [skyline, "A-202", "A", "20", "3BHK", 1350, 1550, 5500, "West"],
  [skyline, "B-101", "B", "10", "2BHK", 950, 1100, 5100, "North"],
  [skyline, "B-102", "B", "10", "2BHK", 950, 1100, 5100, "South"],
  [skyline, "B-201", "B", "20", "4BHK", 1850, 2100, 6000, "East"],
  [skyline, "PH-1", "B", "25", "Penthouse", 2600, 3000, 7500, "East"],
  [riverfront, "S-01", "", "G", "Shop", 450, 520, 9200, "Main road"],
  [riverfront, "S-02", "", "G", "Shop", 480, 550, 9500, "Main road"],
  [riverfront, "O-201", "", "2", "Office", 1100, 1250, 6800, "River side"],
  [riverfront, "O-202", "", "2", "Office", 1100, 1250, 6800, "River side"],
];
for (const [project, unitNo, tower, floor, type, carpetArea, builtUpArea, pricePerSqft, facing] of unitSpecs)
  post("Units", { project: project.id, unitNo, tower, floor, type, carpetArea, builtUpArea, pricePerSqft, facing, parking: "Basement" }, 14);
const unitOf = (project, unitNo) => d.Units.find((u) => u.project === project.id && u.unitNo === unitNo);

// Customers
post("Customers", { name: "Riya Sharma", phone: "9825001001", email: "riya@example.com", pan: "ABCDE1234F", aadhaar: "123456789012", city: "Rajkot", state: "Gujarat", address: "University Road, Rajkot" }, 12);
post("Customers", { name: "Amit Patel", phone: "9825001002", email: "amit@example.com", pan: "BCDEF2345G", aadhaar: "234567890123", city: "Ahmedabad", state: "Gujarat", address: "Satellite, Ahmedabad" }, 11);
post("Customers", { name: "Neha & Karan Desai", phone: "9825001003", email: "neha.karan@example.com", pan: "CDEFG3456H", city: "Surat", state: "Gujarat" }, 10);
post("Customers", { name: "Omkar Enterprises", phone: "9825001004", email: "accounts@omkar.example", pan: "DEFGH4567J", city: "Rajkot", state: "Gujarat" }, 10);
post("Customers", { name: "Meera Joshi", phone: "9825001005", email: "meera@example.com", city: "Jamnagar", state: "Gujarat" }, 8);
const riya = d.Customers.find((c) => c.name === "Riya Sharma").id;
const amit = d.Customers.find((c) => c.name === "Amit Patel").id;
const neha = d.Customers.find((c) => c.name === "Neha & Karan Desai").id;
const omkar = d.Customers.find((c) => c.name === "Omkar Enterprises").id;
const meera = d.Customers.find((c) => c.name === "Meera Joshi").id;

// Leads
post("Leads", { name: "Harsh Vora", phone: "9825002001", email: "harsh@example.com", source: "Website", project: skyline.id, unitType: "2BHK", budgetMin: 4500000, budgetMax: 6000000, stage: "New", assignedTo: "Kavita", followUp: sampleTime(2 * 86400000).slice(0, 10), notes: "Enquiry from website" }, 1);
post("Leads", { name: "Sneha Kapadia", phone: "9825002002", source: "Referral", project: skyline.id, unitType: "3BHK", budgetMin: 7000000, budgetMax: 9000000, stage: "Contacted", assignedTo: "Kavita", followUp: sampleTime(1 * 86400000).slice(0, 10), notes: "Asked for floor plan" }, 5);
post("Leads", { name: "Dhaval Mehta", phone: "9825002003", source: "Portal", project: riverfront.id, unitType: "Office", budgetMin: 8000000, budgetMax: 10000000, stage: "Site Visit", assignedTo: "Rohan", followUp: sampleTime(-1 * 86400000).slice(0, 10), notes: "Site visit scheduled" }, 7);
post("Leads", { name: "Pooja Trivedi", phone: "9825002004", source: "Hoardings", project: skyline.id, unitType: "3BHK", budgetMin: 7500000, budgetMax: 9000000, stage: "Negotiation", assignedTo: "Rohan", followUp: sampleTime(0).slice(0, 10), notes: "Discussing corner unit" }, 9);
post("Leads", { name: "Nikhil Bhatt", phone: "9825002005", source: "Walk-in", project: skyline.id, unitType: "2BHK", budgetMin: 5000000, budgetMax: 6500000, stage: "Booked", assignedTo: "Kavita", followUp: "", notes: "Converted at site office" }, 15);
post("Leads", { name: "Jignesh Solanki", phone: "9825002006", source: "Broker", project: riverfront.id, unitType: "Shop", budgetMin: 3500000, budgetMax: 5000000, stage: "Lost", assignedTo: "Rohan", followUp: "", notes: "Budget mismatch" }, 18);
const dhaval = d.Leads.find((l) => l.name === "Dhaval Mehta").id;
post("Leads", { action: "Log follow-up", id: dhaval, stage: "Negotiation", followUp: sampleTime(3 * 86400000).slice(0, 10), note: "Shortlisted O-201" }, 1);
const nikhilLead = d.Leads.find((l) => l.name === "Nikhil Bhatt").id;
post("Leads", { action: "Convert to customer", id: nikhilLead }, 14);

// Units marked blocked for active holds.
post("Units", { action: "Block", id: unitOf(skyline, "B-102").id, blockReason: "Buyer loan approval", blockedUntil: sampleTime(5 * 86400000).slice(0, 10) }, 0);

// Bookings + payments.
post("Bookings", { unit: unitOf(skyline, "A-101").id, customer: riya, date: sampleTime(-18 * 86400000).slice(0, 10), value: 5720000, paymentPlan: "Construction Linked", salesAgent: "Kavita", brokeragePercent: 1, nextDueDate: sampleTime(4 * 86400000).slice(0, 10), nextDueAmount: 572000, notes: "Corner unit, east facing" }, 18);
let b = d.Bookings[0];
post("Payments", { booking: b.id, date: sampleTime(-18 * 86400000).slice(0, 10), amount: 500000, mode: "Bank Transfer", reference: "UTR-889120", note: "Booking advance" }, 18);
post("Payments", { booking: b.id, date: sampleTime(-12 * 86400000).slice(0, 10), amount: 572000, mode: "Cheque", reference: "CHQ-004512", note: "Slab 1 demand" }, 12);
post("Payments", { booking: b.id, date: sampleTime(-6 * 86400000).slice(0, 10), amount: 400000, mode: "UPI", reference: "UPI-778812", note: "Part payment" }, 6);
post("Bookings", { action: "Sign agreement", id: b.id, agreementNo: "SR/AGR/2026/014", agreementDate: sampleTime(-14 * 86400000).slice(0, 10) }, 14);

post("Bookings", { unit: unitOf(skyline, "A-201").id, customer: amit, date: sampleTime(-10 * 86400000).slice(0, 10), value: 8525000, paymentPlan: "Down Payment", salesAgent: "Rohan", brokeragePercent: 0.75, nextDueDate: sampleTime(7 * 86400000).slice(0, 10), nextDueAmount: 852500, notes: "Loan sanctioned" }, 10);
b = d.Bookings.find((x) => x.unit === unitOf(skyline, "A-201").id);
post("Payments", { booking: b.id, date: sampleTime(-10 * 86400000).slice(0, 10), amount: 852500, mode: "Bank Transfer", reference: "UTR-991002", note: "Down payment" }, 10);
post("Payments", { booking: b.id, date: sampleTime(-3 * 86400000).slice(0, 10), amount: 850000, mode: "NEFT", reference: "NEFT-55120", note: "Bay booking" }, 3);

post("Bookings", { unit: unitOf(skyline, "A-202").id, customer: neha, date: sampleTime(-35 * 86400000).slice(0, 10), value: 8525000, paymentPlan: "Construction Linked", salesAgent: "Kavita", brokeragePercent: 1, nextDueDate: sampleTime(2 * 86400000).slice(0, 10), nextDueAmount: 900000, notes: "" }, 35);
b = d.Bookings.find((x) => x.unit === unitOf(skyline, "A-202").id);
post("Payments", { booking: b.id, date: sampleTime(-35 * 86400000).slice(0, 10), amount: 1000000, mode: "Bank Transfer", reference: "UTR-114520" }, 35);
post("Payments", { booking: b.id, date: sampleTime(-20 * 86400000).slice(0, 10), amount: 1500000, mode: "RTGS", reference: "RTGS-8891" }, 20);
post("Bookings", { action: "Sign agreement", id: b.id, agreementNo: "SR/AGR/2026/007", agreementDate: sampleTime(-28 * 86400000).slice(0, 10) }, 28);
post("Bookings", { action: "Register", id: b.id, registryNo: "REG/SR/2026/0031", registryDate: sampleTime(-15 * 86400000).slice(0, 10), registrationCost: 485000 }, 15);

post("Bookings", { unit: unitOf(skyline, "B-101").id, customer: meera, date: sampleTime(-8 * 86400000).slice(0, 10), value: 5610000, paymentPlan: "Time Linked", salesAgent: "Kavita", brokeragePercent: 1, nextDueDate: sampleTime(10 * 86400000).slice(0, 10), nextDueAmount: 400000, notes: "First home" }, 8);
b = d.Bookings.find((x) => x.unit === unitOf(skyline, "B-101").id);
post("Payments", { booking: b.id, date: sampleTime(-8 * 86400000).slice(0, 10), amount: 300000, mode: "UPI", reference: "UPI-112233" }, 8);
post("Bookings", { action: "Sign agreement", id: b.id, agreementNo: "SR/AGR/2026/016", agreementDate: sampleTime(-2 * 86400000).slice(0, 10) }, 2);

post("Bookings", { unit: unitOf(skyline, "PH-1").id, customer: omkar, date: sampleTime(-40 * 86400000).slice(0, 10), value: 22500000, paymentPlan: "Construction Linked", salesAgent: "Rohan", brokeragePercent: 0.5, nextDueDate: "", nextDueAmount: 0, notes: "Penthouse with terrace" }, 40);
b = d.Bookings.find((x) => x.unit === unitOf(skyline, "PH-1").id);
post("Payments", { booking: b.id, date: sampleTime(-40 * 86400000).slice(0, 10), amount: 5000000, mode: "Bank Transfer", reference: "UTR-776611" }, 40);
post("Payments", { booking: b.id, date: sampleTime(-22 * 86400000).slice(0, 10), amount: 3000000, mode: "Cheque", reference: "CHQ-009988" }, 22);
post("Bookings", { action: "Sign agreement", id: b.id, agreementNo: "SR/AGR/2026/004", agreementDate: sampleTime(-32 * 86400000).slice(0, 10) }, 32);
post("Bookings", { action: "Register", id: b.id, registryNo: "REG/SR/2026/0020", registryDate: sampleTime(-10 * 86400000).slice(0, 10), registrationCost: 1250000 }, 10);
post("Bookings", { action: "Handover", id: b.id, handoverDate: sampleTime(-4 * 86400000).slice(0, 10), handoverNote: "Snag list closed" }, 4);

post("Bookings", { unit: unitOf(riverfront, "S-01").id, customer: omkar, date: sampleTime(-25 * 86400000).slice(0, 10), value: 4784000, paymentPlan: "Down Payment", salesAgent: "Rohan", brokeragePercent: 1, nextDueDate: sampleTime(12 * 86400000).slice(0, 10), nextDueAmount: 500000 }, 25);
b = d.Bookings.find((x) => x.unit === unitOf(riverfront, "S-01").id);
post("Payments", { booking: b.id, date: sampleTime(-25 * 86400000).slice(0, 10), amount: 1000000, mode: "Bank Transfer", reference: "UTR-889977" }, 25);
post("Bookings", { action: "Sign agreement", id: b.id, agreementNo: "RBP/AGR/2026/009", agreementDate: sampleTime(-18 * 86400000).slice(0, 10) }, 18);
post("Bookings", { action: "Register", id: b.id, registryNo: "REG/RBP/2026/0011", registryDate: sampleTime(-11 * 86400000).slice(0, 10), registrationCost: 390000 }, 11);

post("Bookings", { unit: unitOf(riverfront, "O-201").id, customer: riya, date: sampleTime(-16 * 86400000).slice(0, 10), value: 8500000, paymentPlan: "Time Linked", salesAgent: "Rohan", brokeragePercent: 1, nextDueDate: sampleTime(6 * 86400000).slice(0, 10), nextDueAmount: 850000 }, 16);
b = d.Bookings.find((x) => x.unit === unitOf(riverfront, "O-201").id);
post("Payments", { booking: b.id, date: sampleTime(-16 * 86400000).slice(0, 10), amount: 850000, mode: "Bank Transfer", reference: "UTR-334455" }, 16);

post("Bookings", { unit: unitOf(riverfront, "S-02").id, customer: meera, date: sampleTime(-30 * 86400000).slice(0, 10), value: 5225000, paymentPlan: "Down Payment", salesAgent: "Kavita", brokeragePercent: 1 }, 30);
b = d.Bookings.find((x) => x.unit === unitOf(riverfront, "S-02").id);
post("Payments", { booking: b.id, date: sampleTime(-30 * 86400000).slice(0, 10), amount: 250000, mode: "Cheque", reference: "CHQ-001122" }, 30);
post("Bookings", { action: "Cancel booking", id: b.id, cancelReason: "Buyer chose another location" }, 9);

// Construction milestones.
post("Construction", { project: skyline.id, title: "Foundation & plinth", category: "Structure", plannedStart: "2026-09-01", plannedEnd: "2026-10-31", status: "Completed", progress: 100, cost: 12500000, actualEnd: "2026-10-28", notes: "Completed on time" }, 53);
post("Construction", { project: skyline.id, title: "Tower A structure up to 10th floor", category: "Structure", plannedStart: "2026-11-01", plannedEnd: "2026-12-31", status: "In Progress", progress: 72, cost: 18500000, notes: "Slab cycle 9 days" }, 10);
post("Construction", { project: skyline.id, title: "Tower B structure up to 10th floor", category: "Structure", plannedStart: "2026-11-15", plannedEnd: "2027-01-15", status: "In Progress", progress: 42, cost: 11000000, notes: "" }, 10);
post("Construction", { project: skyline.id, title: "MEP rough-in", category: "MEP", plannedStart: "2026-12-15", plannedEnd: "2027-02-28", status: "Planned", progress: 0, cost: 6500000 }, 5);
post("Construction", { project: riverfront.id, title: "Excavation & PCC", category: "Structure", plannedStart: "2026-10-20", plannedEnd: "2026-11-30", status: "Completed", progress: 100, cost: 4800000, actualEnd: "2026-12-02" }, 18);
post("Construction", { project: riverfront.id, title: "Ground floor slab", category: "Structure", plannedStart: "2026-12-01", plannedEnd: "2026-12-31", status: "Delayed", progress: 35, cost: 3200000, notes: "Waiting for steel delivery" }, 1);

// Purchases, stock, supplier payments.
post("Purchase", { supplier, material: cement, project: skyline.id, date: sampleTime(-24 * 86400000).slice(0, 10), qty: 1200, rate: 385, charges: 9000, paid: 100000, notes: "OPC 53 grade" }, 24);
let po = d.Purchase[0];
post("Purchase", { action: "Receive", id: po.id, receiveQty: 800, extra: 2400 }, 22);
post("Purchase", { action: "Pay supplier", id: po.id, amount: 150000, mode: "NEFT", reference: "NEFT-88120" }, 15);
post("Purchase", { supplier: d.Masters.find((m) => m.name === "Metro Steel Traders").id, material: steel, project: skyline.id, date: sampleTime(-15 * 86400000).slice(0, 10), qty: 8000, rate: 62, charges: 12000, paid: 200000, notes: "Fe 500D" }, 15);
po = d.Purchase[0];
post("Purchase", { action: "Receive", id: po.id, receiveQty: 5000, extra: 3500 }, 13);
post("Purchase", { action: "Pay supplier", id: po.id, amount: 150000, mode: "RTGS", reference: "RTGS-44120" }, 8);
post("Purchase", { supplier: d.Masters.find((m) => m.name === "Aakar Tiles & Sanitary").id, material: tiles, project: skyline.id, date: sampleTime(-6 * 86400000).slice(0, 10), qty: 3000, rate: 68, charges: 4000, paid: 50000, notes: "Vitrified 600x600" }, 6);
po = d.Purchase[0];
post("Purchase", { action: "Receive", id: po.id, receiveQty: 3000, extra: 1500 }, 5);
post("Stock", { item: steel, adjustment: "Issue to site", qty: 1800, project: skyline.id, reason: "Slab 10 rebar", note: "Tower A" }, 3);
post("Stock", { item: cement, adjustment: "Issue to site", qty: 320, project: skyline.id, reason: "Slab 10 concrete", note: "Tower A" }, 2);
post("Stock", { item: cement, adjustment: "Write-off", qty: 12, reason: "Moisture damaged bags" }, 1);
post("Stock", { item: paint, adjustment: "Add stock", qty: 40, cost: 2400, reason: "Opening stock", note: "Primer" }, 4);
// Second receipt for tiles brings stock weighted cost up to date; receipt for cement top-up.
post("Purchase", { action: "Receive", id: d.Purchase.find((p) => p.material === cement).id, receiveQty: 400, extra: 0 }, 1);

// Expenses and recurring commitments.
post("Expenses", { name: "Site office rent", category: "Rent", type: "Fixed", until: "2027-03", amount: 28000, paidStatus: "Paid", voucher: "EXP-0001" }, 12);
post("Expenses", { name: "Sales office electricity", category: "Electricity", type: "Fixed", until: "2027-03", amount: 9500, paidStatus: "Unpaid", voucher: "EXP-0002" }, 5);
post("Expenses", { name: "Project loan EMI", category: "Other", type: "EMI", loan: "HDFC Bank · Loan A/c 5521 · Principal 4.2 Cr", until: "2028-02", amount: 385000, paidStatus: "Unpaid", voucher: "EXP-0003" }, 3);
post("Expenses", { name: "Digital ad campaign", category: "Marketing", type: "Extra", amount: 85000, paidStatus: "Paid", voucher: "EXP-0004" }, 7);
post("Expenses", { name: "Architect consultancy", category: "Professional fees", type: "Extra", amount: 125000, paidStatus: "Unpaid", voucher: "EXP-0005" }, 2);
post("Expenses", { name: "Brokerage payout", category: "Commission", type: "Extra", amount: 64000, paidStatus: "Paid", voucher: "EXP-0006" }, 4);
const unpaid = d.Expenses.find((e) => e.name === "Sales office electricity");
post("Expenses", { action: "Mark paid", id: unpaid.id }, 1);

// Vehicles.
post("Vehicles", { name: "GJ-03-RT-4421", type: "Diesel", litres: 42, distance: 520, amount: 4200, note: "Site pickup" }, 9);
post("Vehicles", { name: "GJ-03-RT-4421", type: "Diesel", litres: 38, distance: 470, amount: 3800, note: "Site pickup" }, 4);
post("Vehicles", { name: "GJ-03-RT-7788", type: "Diesel", litres: 55, distance: 610, amount: 5500, note: "Material transport" }, 6);
post("Vehicles", { name: "GJ-03-RT-7788", type: "Service", amount: 6800, note: "Oil change and filters" }, 8);
post("Vehicles", { name: "GJ-03-RT-1200", type: "Toll", amount: 950, note: "Ahmedabad site visit" }, 3);
post("Vehicles", { name: "GJ-03-RT-1200", type: "Diesel", litres: 30, distance: 390, amount: 3000, note: "Site visit" }, 3);
post("Vehicles", { name: "GJ-03-RT-1200", type: "Insurance", amount: 18500, note: "Annual policy renewal" }, 6);

// Maintenance.
post("Maintenance", { asset: "Tower hoist", type: "Service", dueDate: sampleTime(3 * 86400000).slice(0, 10), cost: 6500, vendor: "Sky Hoists", note: "Monthly inspection" }, 1);
post("Maintenance", { asset: "Concrete mixer", type: "Breakdown", dueDate: sampleTime(-1 * 86400000).slice(0, 10), cost: 12000, vendor: "Rajkot Machinery", note: "Drum bearing noise" }, 2);
post("Maintenance", { asset: "Site generator", type: "Service", dueDate: sampleTime(6 * 86400000).slice(0, 10), cost: 4500, vendor: "Power Care", note: "Oil and filter change" }, 1);
let job = d.Maintenance.find((m) => m.asset === "Site generator");
post("Maintenance", { action: "Complete", id: job.id, completed: sampleTime(-1 * 86400000).slice(0, 10), cost: 4700, note: "Completed" }, 1);
post("Maintenance", { asset: "Site lift", type: "Inspection", dueDate: sampleTime(10 * 86400000).slice(0, 10), cost: 3500, vendor: "Lift Care", note: "Safety audit" }, 0);

// Employees & payroll.
post("Employees", { name: "Asha Mehta", job: "Site Engineer", phone: "9825003001", amount: 45000, bank: "State Bank of India", account: "123456789012", ifsc: "SBIN0001234" }, 60);
post("Employees", { name: "Rohan Bhatt", job: "Sales Executive", phone: "9825003002", amount: 32000, bank: "HDFC Bank", account: "987654321098", ifsc: "HDFC0000123" }, 60);
post("Employees", { name: "Kavita Rao", job: "Sales Executive", phone: "9825003003", amount: 35000, bank: "HDFC Bank", account: "987654321099", ifsc: "HDFC0000123" }, 60);
post("Employees", { name: "Suresh Yadav", job: "Site Supervisor", phone: "9825003004", amount: 26000, bank: "Bank of Baroda", account: "556677889900", ifsc: "BARB0RAJKOT" }, 50);
post("Employees", { name: "Dinesh Parmar", job: "Accountant", phone: "9825003005", amount: 30000, bank: "ICICI Bank", account: "112233445566", ifsc: "ICIC0001234" }, 60);
const asha = d.Employees.find((e) => e.name === "Asha Mehta");
const kavita = d.Employees.find((e) => e.name === "Kavita Rao");
const rohan = d.Employees.find((e) => e.name === "Rohan Bhatt");
const dinesh = d.Employees.find((e) => e.name === "Dinesh Parmar");
const suresh = d.Employees.find((e) => e.name === "Suresh Yadav");
post("Employees", { action: "Pay salary", employee: asha.id, month: sampleTime(-32 * 86400000).slice(0, 7), amount: 45000, note: "November salary" }, 32);
post("Employees", { action: "Pay salary", employee: kavita.id, month: sampleTime(-32 * 86400000).slice(0, 7), amount: 35000, note: "November salary" }, 32);
post("Employees", { action: "Pay salary", employee: rohan.id, month: sampleTime(-32 * 86400000).slice(0, 7), amount: 32000, note: "November salary" }, 32);
post("Employees", { action: "Pay salary", employee: asha.id, month: sampleTime(-2 * 86400000).slice(0, 7), amount: 45000, note: "December salary" }, 2);
post("Employees", { action: "Record exit", id: suresh.id, exit: sampleTime(-10 * 86400000).slice(0, 10), exitReason: "Completed site handover" }, 10);
post("Employees", { action: "Pay salary", employee: dinesh.id, month: sampleTime(-2 * 86400000).slice(0, 7), amount: 30000, note: "December salary" }, 2);

// Platform sessions are not carried into the preview database.
s.sessions = [];
process.env.REALTY_DB = ":memory:";
process.env.PREVIEW_DATA = JSON.stringify(s);
process.env.PORT = process.env.PORT || "4176";
await import("./local/server.mjs");
