export function timeAgo(iso) {
  if (!iso) return "";
  const t = Date.parse(iso);
  if (isNaN(t)) return "";
  const mins = Math.round((Date.now() - t) / 60000);
  if (mins < 60) return `${Math.max(mins, 1)}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 30) return `${days}d ago`;
  return `${Math.round(days / 30)}mo ago`;
}
// Salaries are stored as USD per year and shown in your currency, the way it's usually written there:
// India in lakhs per annum (₹12–18 LPA), most places in thousands ($120k–150k), a few in millions.
export function toDisplay(usd, cur) {
  if (usd == null) return null;
  const v = usd * cur.per_usd;
  return cur.unit === "lpa" ? v / 1e5 : cur.unit === "m" ? v / 1e6 : v / 1e3;
}

export function fromDisplay(n, cur) {
  if (n == null) return null;
  const v = cur.unit === "lpa" ? n * 1e5 : cur.unit === "m" ? n * 1e6 : n * 1e3;
  return v / cur.per_usd;
}

const num = (n) => (n >= 100 ? Math.round(n).toString() : n.toFixed(n % 1 && n < 10 ? 1 : 0));

export const UNIT_LABEL = { lpa: "LPA", k: "k / year", m: "M / year" };

export function salary(j, cur) {
  const lo = toDisplay(j.salary_min_usd, cur);
  const hi = toDisplay(j.salary_max_usd, cur);
  if (lo == null && hi == null) return null;
  const range = lo != null && hi != null && Math.abs(hi - lo) / Math.max(hi, 1) > 0.02 ? `${num(lo)}–${num(hi)}` : num(lo ?? hi);
  if (cur.unit === "lpa") return `${cur.symbol}${range} LPA`;
  return `${cur.symbol}${range}${cur.unit === "m" ? "M" : "k"}`;
}

export function experience(j) {
  if (j.exp_min == null) return null;
  if (j.exp_max != null) return `${j.exp_min}–${j.exp_max} yrs`;
  return `${j.exp_min}+ yrs`;
}

export const TIER_LABEL = {
  top: "Top tier",
  mid: "Mid tier",
  startup: "Startup",
  unknown: "Unclassified",
};

// headings in the job list when sorted by company tier
export const TIER_HEADING = {
  top: "Top companies",
  mid: "Mid-size companies",
  startup: "Startups",
  unknown: "Other companies",
};

export const TIER_STYLE = {
  top: "bg-amber-100 text-amber-800 ring-amber-300",
  mid: "bg-sky-100 text-sky-800 ring-sky-300",
  startup: "bg-emerald-100 text-emerald-800 ring-emerald-300",
  unknown: "bg-slate-100 text-slate-600 ring-slate-300",
};

export const SOURCE_LABEL = {
  remotive: "Remotive",
  remoteok: "RemoteOK",
  himalayas: "Himalayas",
  arbeitnow: "Arbeitnow",
  company_portals: "Company site",
  adzuna: "Adzuna",
  jsearch: "JSearch",
};

export function sourceLabel(j) {
  const base = SOURCE_LABEL[j.source] ?? j.source;
  return j.publisher ? `${j.publisher} (via ${base})` : base;
}

export function scoreColor(s) {
  if (s >= 75) return "bg-emerald-500";
  if (s >= 50) return "bg-lime-500";
  if (s >= 30) return "bg-amber-400";
  return "bg-slate-300";
}
