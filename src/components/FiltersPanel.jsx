import { useState } from "react";
import { ALL_MODES, ALL_SENIORITIES, ALL_TIERS } from "../lib/filters";
import { SOURCE_LABEL, TIER_LABEL, UNIT_LABEL } from "../lib/format";
import { useMe } from "../lib/me";

const MODE_LABEL = { remote: "Remote", onsite: "On-site", hybrid: "Hybrid" };

function toggle(list, v, on) {
  return on ? [...list, v] : list.filter((x) => x !== v);
}

function Section({ title, children, defaultOpen = true, summary }) {
  const key = `jobhunt.section.${title}`;
  const [open, setOpen] = useState(() => {
    const v = localStorage.getItem(key);
    return v == null ? defaultOpen : v === "1";
  });
  const flip = () => {
    localStorage.setItem(key, open ? "0" : "1");
    setOpen(!open);
  };
  return (
    <div className="border-b border-slate-200 py-2.5 last:border-0">
      <button type="button" onClick={flip} className="flex w-full items-center gap-2 py-0.5 text-left">
        <span className="label flex-1">{title}</span>
        {!open && summary && <span className="max-w-[7rem] truncate text-xs text-indigo-600">{summary}</span>}
        <span className={`text-xs text-slate-400 transition ${open ? "rotate-180" : ""}`}>▾</span>
      </button>
      {open && <div className="mt-2">{children}</div>}
    </div>
  );
}

function Check({ checked, onChange, children }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 py-0.5 text-sm">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {children}
    </label>
  );
}

export default function FiltersPanel({ filters: f, onChange, onReset, sourcesPresent, searchTerms = [], hiddenCount = 0 }) {
  const me = useMe();
  const places = me.search?.locations ?? [];
  const cities = places.filter((p) => p.city).map((p) => p.city);
  const country = me.country_name;
  const cur = me.currency;
  const set = (patch) => onChange({ ...f, ...patch });
  const num = (v) => (v === "" ? null : Number(v));

  return (
    <aside className="rounded-lg border border-slate-200 bg-white px-4 py-1 shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-200 py-3">
        <span className="font-semibold">Filters</span>
        <button className="text-xs text-indigo-600 hover:underline" onClick={onReset}>
          Reset
        </button>
      </div>

      {searchTerms.length > 1 && (
        <Section title="Found by searching" summary={f.searches.length ? `${f.searches.length} picked` : ""}>
          {searchTerms.map(([term, n]) => (
            <Check
              key={term}
              checked={!f.searches.length || f.searches.includes(term)}
              onChange={(on) => {
                const current = f.searches.length ? f.searches : searchTerms.map(([t]) => t);
                const next = toggle(current, term, on);
                set({ searches: next.length === searchTerms.length ? [] : next.length ? next : ["__none__"] });
              }}
            >
              <span className="min-w-0 flex-1 truncate" title={term}>
                {term}
              </span>
              <span className="text-xs text-slate-400">{n}</span>
            </Check>
          ))}
        </Section>
      )}

      <Section title="Company tier">
        {ALL_TIERS.map((t) => (
          <Check key={t} checked={f.tiers.includes(t)} onChange={(on) => set({ tiers: toggle(f.tiers, t, on) })}>
            {TIER_LABEL[t]}
          </Check>
        ))}
      </Section>

      <Section title="Work mode">
        {ALL_MODES.map((m) => (
          <Check key={m} checked={f.modes.includes(m)} onChange={(on) => set({ modes: toggle(f.modes, m, on) })}>
            {MODE_LABEL[m]}
          </Check>
        ))}
        <div className="mt-2 text-xs text-slate-500">On-site / hybrid location</div>
        <select
          className="input mt-1 w-full"
          value={f.onsiteArea}
          onChange={(e) => set({ onsiteArea: e.target.value })}
        >
          {places.length > 0 && (
            <option value="near">
              {cities.length === 1 && places.length === 1 ? `Near ${cities[0]}` : "In the places I searched"}
            </option>
          )}
          {places.length > 0 && (
            <option value="country">
              {new Set(places.map((p) => p.country)).size === 1 ? "Anywhere in that country" : "Anywhere in those countries"}
            </option>
          )}
          <option value="any">Anywhere</option>
        </select>
        {country && (
          <div className="mt-2">
            <Check checked={f.remoteOpenOnly} onChange={(v) => set({ remoteOpenOnly: v })}>
              <span>
                Hide remote jobs <i>not</i> open to {country}
              </span>
            </Check>
          </div>
        )}
      </Section>

      <Section title="Salary (per year)">
        <div className="flex items-center gap-2 text-sm">
          <span className="text-slate-500">Min</span>
          <input
            type="number"
            min={0}
            className="input w-24"
            placeholder={cur.unit === "lpa" ? "e.g. 10" : cur.unit === "m" ? "e.g. 2" : "e.g. 80"}
            value={f.minSalary ?? ""}
            onChange={(e) => set({ minSalary: num(e.target.value) })}
          />
          <span className="whitespace-nowrap text-slate-500">
            {cur.symbol.trim()} {UNIT_LABEL[cur.unit]}
          </span>
        </div>
        <Check checked={f.includeNoSalary} onChange={(v) => set({ includeNoSalary: v })}>
          Include jobs without salary
        </Check>
        <p className="mt-1 text-[11px] leading-snug text-slate-400">
          Salaries in other currencies are converted to {cur.code} approximately.
        </p>
      </Section>

      <Section title="Experience required" defaultOpen={false} summary={f.maxExp != null ? `≤ ${f.maxExp} yrs` : ""}>
        <div className="flex items-center gap-2 text-sm">
          <span className="text-slate-500">At most</span>
          <input
            type="number"
            min={0}
            className="input w-20"
            value={f.maxExp ?? ""}
            onChange={(e) => set({ maxExp: num(e.target.value) })}
          />
          <span className="text-slate-500">yrs</span>
        </div>
        <Check checked={f.includeNoExp} onChange={(v) => set({ includeNoExp: v })}>
          Include jobs that don't say
        </Check>
        <div className="mt-2 flex flex-wrap gap-x-3">
          {ALL_SENIORITIES.map((s) => (
            <Check
              key={s}
              checked={f.seniorities.includes(s)}
              onChange={(on) => set({ seniorities: toggle(f.seniorities, s, on) })}
            >
              <span className="capitalize">{s === "lead" ? "Lead/Staff" : s}</span>
            </Check>
          ))}
        </div>
      </Section>

      <Section title="Posted within">
        <select
          className="input w-full"
          value={f.postedDays ?? ""}
          onChange={(e) => set({ postedDays: num(e.target.value) })}
        >
          <option value="1">24 hours</option>
          <option value="3">3 days</option>
          <option value="7">7 days</option>
          <option value="14">14 days</option>
          <option value="30">30 days</option>
          <option value="">Any time</option>
        </select>
      </Section>

      <Section title="Minimum match" defaultOpen={false} summary={f.minScore ? `≥ ${f.minScore}%` : ""}>
        <input
          type="range"
          min={0}
          max={90}
          step={5}
          value={f.minScore}
          onChange={(e) => set({ minScore: Number(e.target.value) })}
          className="w-full accent-indigo-600"
        />
        <div className="text-xs text-slate-500">{f.minScore}% or better with the selected resume</div>
      </Section>

      <Section title="Status" defaultOpen={false} summary={f.status !== "all" ? f.status : ""}>
        <select className="input w-full" value={f.status} onChange={(e) => set({ status: e.target.value })}>
          <option value="all">All jobs</option>
          <option value="untracked">Not tracked yet</option>
          <option value="tracked">Tracked (any status)</option>
          <option value="saved">Saved</option>
          <option value="applied">Applied</option>
          <option value="interview">Interview</option>
          <option value="offer">Offer</option>
          <option value="rejected">Rejected</option>
        </select>
        <div className="mt-2">
          <Check checked={f.newOnly} onChange={(v) => set({ newOnly: v })}>
            Only new since last visit
          </Check>
        </div>
      </Section>

      <Section title="Source" defaultOpen={false} summary={f.sources.length ? "custom" : ""}>
        {sourcesPresent.map((s) => (
          <Check
            key={s}
            checked={!f.sources.length || f.sources.includes(s)}
            onChange={(on) => {
              const current = f.sources.length ? f.sources : sourcesPresent;
              const next = toggle(current, s, on);
              // [] means "all"; a placeholder keeps "none selected" from turning into "all"
              set({ sources: next.length === sourcesPresent.length ? [] : next.length ? next : ["__none__"] });
            }}
          >
            {SOURCE_LABEL[s] ?? s}
          </Check>
        ))}
      </Section>

      {(hiddenCount > 0 || f.showHidden) && (
        <div className="border-t border-slate-200 py-3">
          <button className="text-xs text-slate-500 hover:text-indigo-600 hover:underline" onClick={() => set({ showHidden: !f.showHidden })}>
            {f.showHidden ? "← Back to my list" : `Hidden jobs (${hiddenCount})`}
          </button>
        </div>
      )}
    </aside>
  );
}
