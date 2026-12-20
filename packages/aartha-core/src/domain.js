// Shared, edition-neutral domain helpers. Every AARTHA edition imports these
// instead of re-implementing rounding, numbering, date and validation rules.

export const round = (x) => Math.round((Number(x || 0) + Number.EPSILON) * 100) / 100;

export const sum = (rows, pick) => round((rows || []).reduce((total, row) => total + Number(pick(row) || 0), 0));

export const today = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10);

export const nowLocal = () => new Date(Date.now() + 19800000).toISOString().slice(0, 16);

export const addDays = (date, days) => {
  const base = Date.parse(String(date).slice(0, 10) + "T00:00:00Z");
  return Number.isFinite(base) ? new Date(base + days * 86400000).toISOString().slice(0, 10) : date;
};

export function check(ok, message) {
  if (!ok) throw Error(message);
}

export function number(value, { min = 0, label = "amount" } = {}) {
  const n = Number(value);
  check(Number.isFinite(n) && n >= min && n < 1e10, `Enter a valid ${label} (${min === 0 ? "zero or more" : "greater than zero"}).`);
  return n;
}

export const positive = (value, label = "amount") => number(value, { min: 0.0001, label });

export function monthKey(date = today()) {
  return String(date).slice(0, 7);
}

export function nextNumber(rows = []) {
  return rows.reduce((max, row) => Math.max(max, Number(row.number) || 0), 0) + 1;
}

export function documentNumber(prefix, number) {
  return `${prefix}-${String(number || 0).padStart(4, "0")}`;
}

export const reportPeriods = [
  ["month", "This month"],
  ["quarter", "Last 3 months"],
  ["half", "Last 6 months"],
  ["range", "From–To"],
];

export function periodRange(period, through, from) {
  const to = through,
    end = new Date(to + "T00:00:00Z");
  if (!Number.isFinite(end.getTime())) return { preset: period, from, to, label: "Selected period" };
  const monthsBack = period === "quarter" ? 3 : period === "half" ? 6 : 1;
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - (monthsBack - 1), 1));
  if (period === "range") return { preset: "range", from, to, label: `${from} to ${to}` };
  return {
    preset: period,
    from: start.toISOString().slice(0, 10),
    to,
    label: period === "month" ? "This month" : period === "quarter" ? "Last 3 months" : "Last 6 months",
  };
}

export function inRange(date, range) {
  return Boolean(date) && date >= range.from && date <= range.to;
}

export function activeInMonth(row, month, dateKey = "date", untilKey = "until") {
  const from = String(row?.[dateKey] || "").slice(0, 7);
  const until = row?.[untilKey] ? String(row[untilKey]).slice(0, 7) : "";
  return (!from || from <= month) && (!until || until >= month);
}

export function csvDownload(filename, columns, rows) {
  const escape = (value) => '"' + String(value ?? "").replace(/"/g, '""') + '"';
  const csv = [columns.map((c) => escape(c.label)).join(","), ...rows.map((row) => columns.map((c) => escape(typeof c.value === "function" ? c.value(row) : row[c.value])).join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function money(value) {
  return "₹" + Number(value || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
}

export function initials(value) {
  return String(value || "OW").trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || "").join("") || "OW";
}
