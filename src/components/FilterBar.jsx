import { ALL_MODES, ALL_TIERS } from "../lib/filters";
import { SOURCE_LABEL, TIER_LABEL } from "../lib/format";
import { useMe } from "../lib/me";

const same = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

// One-click views. Each sets a few filters; clicking an active one undoes it.
function presets(me) {
  const country = me.country_name;
  const places = me.search?.locations ?? [];
  const only = places.length === 1 ? places[0] : null;
  return [
    places.length > 0 && {
      key: "near",
      label: `📍 ${only?.city ? `In ${only.city}` : "On-site & hybrid"}`,
      on: (f) => same(f.modes, ["onsite", "hybrid"]) && f.onsiteArea === "near",
      apply: (f) => ({ ...f, modes: ["onsite", "hybrid"], onsiteArea: "near" }),
      undo: (f, d) => ({ ...f, modes: d.modes }),
    },
    {
      key: "remote",
      label: country ? `🌍 Remote · open to ${country}` : "🌍 Remote",
      on: (f) => same(f.modes, ["remote"]) && f.remoteOpenOnly,
      apply: (f) => ({ ...f, modes: ["remote"], remoteOpenOnly: true }),
      undo: (f, d) => ({ ...f, modes: d.modes }),
    },
    {
      key: "top",
      label: "🏢 Top companies",
      on: (f) => same(f.tiers, ["top"]),
      apply: (f) => ({ ...f, tiers: ["top"] }),
      undo: (f, d) => ({ ...f, tiers: d.tiers }),
    },
    {
      key: "startup",
      label: "🚀 Startups",
      on: (f) => same(f.tiers, ["startup"]),
      apply: (f) => ({ ...f, tiers: ["startup"] }),
      undo: (f, d) => ({ ...f, tiers: d.tiers }),
    },
    me.resumes.length > 0 && {
      key: "match",
      label: "🎯 Strong match",
      on: (f) => f.minScore >= 60,
      apply: (f) => ({ ...f, minScore: 60 }),
      undo: (f, d) => ({ ...f, minScore: d.minScore }),
    },
    {
      key: "salary",
      label: "💰 Shows salary",
      on: (f) => !f.includeNoSalary,
      apply: (f) => ({ ...f, includeNoSalary: false }),
      undo: (f, d) => ({ ...f, includeNoSalary: d.includeNoSalary }),
    },
    {
      key: "week",
      label: "🕑 Past week",
      on: (f) => f.postedDays != null && f.postedDays <= 7,
      apply: (f) => ({ ...f, postedDays: 7 }),
      undo: (f, d) => ({ ...f, postedDays: d.postedDays }),
    },
  ].filter(Boolean);
}

export function Presets({ filters, defaults, onChange }) {
  const me = useMe();
  return (
    <div className="flex flex-wrap gap-1.5">
      {presets(me).map((p) => {
        const active = p.on(filters);
        return (
          <button
            key={p.key}
            type="button"
            onClick={() => onChange(active ? p.undo(filters, defaults) : p.apply(filters))}
            className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
              active
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-slate-300 bg-white text-slate-600 hover:border-slate-400 hover:bg-slate-50"
            }`}
          >
            {p.label}
          </button>
        );
      })}
    </div>
  );
}

/** Chips describing every filter that differs from the defaults, each removable. */
export function ActiveFilters({ filters: f, defaults: d, onChange, onReset }) {
  const me = useMe();
  const unit = me.currency.unit === "lpa" ? " LPA" : me.currency.unit === "m" ? "M" : "k";
  const chips = [];
  const add = (label, patch) => chips.push({ label, clear: () => onChange({ ...f, ...patch }) });

  if (f.q.trim()) add(`“${f.q.trim()}”`, { q: "" });
  if (!same(f.tiers, ALL_TIERS)) add(`Tier: ${f.tiers.map((t) => TIER_LABEL[t]).join(", ") || "none"}`, { tiers: d.tiers });
  if (!same(f.modes, ALL_MODES)) add(`Mode: ${f.modes.join(", ") || "none"}`, { modes: d.modes });
  if (f.onsiteArea !== d.onsiteArea)
    add(f.onsiteArea === "country" ? `On-site: all of ${me.country_name || "your country"}` : "On-site: anywhere", { onsiteArea: d.onsiteArea });
  if (f.remoteOpenOnly !== d.remoteOpenOnly) add("Incl. region-restricted remote", { remoteOpenOnly: d.remoteOpenOnly });
  if (f.minSalary != null) add(`≥ ${me.currency.symbol}${f.minSalary}${unit}`, { minSalary: null });
  if (!f.includeNoSalary) add("Has salary", { includeNoSalary: true });
  if (f.maxExp !== d.maxExp) add(f.maxExp == null ? "Any experience" : `≤ ${f.maxExp} yrs exp`, { maxExp: d.maxExp });
  if (!f.includeNoExp) add("Exp. stated", { includeNoExp: true });
  if (!same(f.seniorities, d.seniorities)) add(`Level: ${f.seniorities.join(", ") || "none"}`, { seniorities: d.seniorities });
  if (f.postedDays !== d.postedDays) add(f.postedDays ? `Last ${f.postedDays}d` : "Any date", { postedDays: d.postedDays });
  if (f.minScore > 0) add(`Match ≥ ${f.minScore}%`, { minScore: 0 });
  if (f.status !== "all") add(`Status: ${f.status}`, { status: "all" });
  if (f.newOnly) add("New only", { newOnly: false });
  if (f.sources.length) add(`Sources: ${f.sources.filter((s) => SOURCE_LABEL[s]).map((s) => SOURCE_LABEL[s]).join(", ") || "none"}`, { sources: [] });

  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {chips.map((c) => (
        <span key={c.label} className="inline-flex items-center gap-1 rounded-md bg-slate-200/70 py-0.5 pl-2 pr-1 text-xs text-slate-700">
          {c.label}
          <button type="button" onClick={c.clear} className="rounded px-1 text-slate-500 hover:bg-slate-300 hover:text-slate-800" title="Remove">
            ✕
          </button>
        </span>
      ))}
      <button type="button" onClick={onReset} className="ml-1 text-xs text-indigo-600 hover:underline">
        Clear all
      </button>
    </div>
  );
}
