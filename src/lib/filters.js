import { toDisplay } from "./format";

export const ALL_TIERS = ["top", "mid", "startup", "unknown"];

export const ALL_MODES = ["remote", "onsite", "hybrid"];

export const ALL_SENIORITIES = ["intern", "junior", "mid", "senior", "lead"];

export const defaultFilters = (myExp) => ({
  q: "",
  tiers: [...ALL_TIERS],
  modes: [...ALL_MODES],
  onsiteArea: "near", // near | country | any
  remoteOpenOnly: true,
  minSalary: null, // in your currency's usual unit (LPA, thousands, millions)
  includeNoSalary: true,
  maxExp: Math.round(myExp + 2),
  includeNoExp: true,
  seniorities: ["junior", "mid", "senior"],
  postedDays: 30,
  sources: [],
  minScore: 0,
  status: "all",
  newOnly: false,
  searches: [], // only jobs found for these search terms (empty = all)
  showHidden: false, // true = look at the jobs you hid
});

export const score = (j, p) => j.scores?.[p] ?? 0;

export const TIER_RANK = { top: 0, mid: 1, startup: 2, unknown: 3 };

export function applyFilters(jobs, f, profile, seenBefore, me) {
  const q = f.q.trim().toLowerCase();
  const cutoff = f.postedDays ? Date.now() - f.postedDays * 86400_000 : null;
  const places = me.search?.locations ?? [];
  const placesHaveCity = places.some((l) => l.city);
  return jobs.filter((j) => {
    if (!!j.hidden !== !!f.showHidden) return false; // the "Hidden jobs" view shows only those
    if (f.searches.length && !f.searches.includes(j.found_for)) return false;
    if (q && !`${j.title} ${j.company} ${j.location} ${j.skills.join(" ")}`.toLowerCase().includes(q)) return false;
    if (!f.tiers.includes(j.tier)) return false;
    if (!f.modes.includes(j.work_mode)) return false;
    if (j.work_mode !== "remote") {
      // "near" = in one of the places you searched; with only whole countries, that's the country
      const area = !places.length ? "any" : f.onsiteArea === "near" && !placesHaveCity ? "country" : f.onsiteArea;
      if (area === "near" && !j.near_me) return false;
      if (area === "country" && !j.in_my_country) return false;
    } else if (f.remoteOpenOnly && j.open_to_me === 0) return false;
    const sal = j.salary_max_usd ?? j.salary_min_usd;
    if (f.minSalary != null) {
      if (sal == null ? !f.includeNoSalary : toDisplay(sal, me.currency) < f.minSalary) return false;
    } else if (!f.includeNoSalary && sal == null) return false;
    if (f.maxExp != null) {
      if (j.exp_min == null ? !f.includeNoExp : j.exp_min > f.maxExp) return false;
    }
    if (!f.seniorities.includes(j.seniority)) return false;
    if (cutoff) {
      const t = Date.parse(j.posted_at || j.first_seen);
      if (!isNaN(t) && t < cutoff) return false;
    }
    if (f.sources.length && !f.sources.includes(j.source)) return false;
    if (score(j, profile) < f.minScore) return false;
    if (f.status === "untracked" && j.status) return false;
    if (f.status === "tracked" && !j.status) return false;
    if (!["all", "untracked", "tracked"].includes(f.status) && j.status !== f.status) return false;
    if (f.newOnly && !isNew(j, seenBefore)) return false;
    return true;
  });
}

export function sortJobs(jobs, key, profile) {
  const date = (j) => Date.parse(j.posted_at || j.first_seen) || 0;
  const sal = (j) => j.salary_max_usd ?? j.salary_min_usd;
  const arr = [...jobs];
  switch (key) {
    case "match":
      return arr.sort((a, b) => score(b, profile) - score(a, profile) || date(b) - date(a));
    case "newest":
      return arr.sort((a, b) => date(b) - date(a));
    case "salary_desc":
      return arr.sort((a, b) => (sal(b) ?? -1) - (sal(a) ?? -1) || date(b) - date(a));
    case "salary_asc":
      return arr.sort((a, b) => (sal(a) ?? Infinity) - (sal(b) ?? Infinity) || date(b) - date(a));
    case "priority": // big companies first, then by match within each tier
    case "tier":
      return arr.sort((a, b) => TIER_RANK[a.tier] - TIER_RANK[b.tier] || score(b, profile) - score(a, profile) || date(b) - date(a));
    case "company":
      return arr.sort((a, b) => a.company.localeCompare(b.company) || date(b) - date(a));
  }
}

// new = it landed on your list since your last visit
export const isNew = (j, seenBefore) => !!seenBefore && (j.found_at || j.first_seen) > seenBefore;
