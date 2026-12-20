// AARTHA Realty edition configuration.
// This file only describes the edition: real-estate vocabulary, navigation
// and the domain model hooks consumed by the shared aartha-core runtime.
import * as model from "./model.js";

export const pageInfo = {
  Dashboard: ["◫", "Portfolio overview", "Bookings, collections, site progress and follow-ups at a glance."],
  Projects: ["▦", "Projects", "Manage residential, commercial and plotted developments."],
  Units: ["▤", "Unit inventory", "Track availability, blocking, booking and handover of every unit."],
  Leads: ["◎", "Sales enquiries", "Capture enquiries, schedule follow-ups and convert leads into customers."],
  Customers: ["♙", "Buyers & customers", "Maintain customer profiles, KYC references and contact details."],
  Bookings: ["▣", "Bookings & agreements", "Book units, sign agreements, register and hand over."],
  Payments: ["₹", "Collections", "Record receipts against bookings, track outstanding balances and reversals."],
  Construction: ["⚙", "Site progress", "Plan milestones, update construction progress and record spend."],
  Purchase: ["↙", "Material procurement", "Order construction materials, receive stock and pay suppliers."],
  Stock: ["▥", "Site store", "Track material stock, site issues, write-offs and ledger."],
  Expenses: ["▤", "Business expenses", "Track recurring overheads, loan EMIs and one-time spending."],
  Vehicles: ["◇", "Fleet & transport", "Review fuel usage, servicing and running costs by vehicle."],
  Maintenance: ["⚒", "Maintenance", "Schedule service, breakdown and repair jobs for assets and machinery."],
  Employees: ["◉", "Team & payroll", "Manage staff profiles, salary commitments and payments."],
  Masters: ["▤", "Setup", "Manage suppliers, materials, unit types, lead sources and business profile."],
  Reports: ["▩", "Reports", "Sales, collections, project performance, expenses and stock for any period."],
  Users: ["♙", "Access control", "Manage staff accounts and module access for this company."],
  Settings: ["⚙", "System settings", "Local storage, backup, recovery, software updates and release history."],
  Clients: ["◎", "Platform administration", "Onboard companies and maintain the directory of local and cloud workspaces."],
};

export const navGroups = [
  ["Overview", "Dashboard"],
  ["Sales & CRM", "Leads", "Customers", "Bookings", "Payments", "Units"],
  ["Projects & delivery", "Projects", "Construction", "Purchase", "Stock", "Maintenance"],
  ["Finance", "Expenses", "Vehicles"],
  ["People & setup", "Employees", "Masters"],
  ["Insights & control", "Reports", "Users", "Clients", "Settings"],
];

export const edition = {
  key: "realty",
  name: "AARTHA Realty",
  editionLabel: "Realty Edition",
  authEyebrow: "Realty Edition",
  sideTitle: "REALTY EDITION",
  tagline: "AARTHA · CLARITY · CONTROL · GROWTH",
  searchNoun: "realty",
  cookieName: "realty",
  headerName: "X-Realty",
  backupSchema: "aartha-realty-backup",
  backupFile: "aartha-realty-company.json",
  backupExtension: "realty-backup.json",
  dbFile: "realty.sqlite",
  bridgeKey: "realtyDesktop",
  bundleJs: "/realty.js",
  bundleCss: "/realty.css",
  cloudStorage: "Cloudflare D1 · Cloud workspace",
  directSetup: true,
  modules: model.modules,
  pageInfo,
  navGroups,
  periodPages: ["Dashboard", "Vehicles", "Expenses", "Reports"],
  init: model.init,
  normalize: model.normalize,
  apply: model.apply,
  read: model.read,
  summary: model.summary,
};
