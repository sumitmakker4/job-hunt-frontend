import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "../api";
import { timeAgo } from "../lib/format";
import { useMe } from "../lib/me";
import { useToast } from "./Toast";

export const OPEN_SEARCH = "jobhunt:open-search";

const MAX_TERMS = 5;
const MAX_PLACES = 6;
const DAYS = [
  [1, "24 hours"],
  [3, "3 days"],
  [7, "Week"],
  [14, "2 weeks"],
  [30, "Month"],
];

/** The "Find jobs" button in the header, its dialog, and the progress of a running search. */
export default function SearchButton({ config, onFinished }) {
  const me = useMe();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState(null); // fetch status while this person's search runs
  const timer = useRef(null);

  const running = !!state?.running && !state.other;

  // the setup guide (and empty states) open the dialog with this event
  useEffect(() => {
    const go = () => setOpen(true);
    window.addEventListener(OPEN_SEARCH, go);
    return () => window.removeEventListener(OPEN_SEARCH, go);
  }, []);

  // pick up a search that is still running (e.g. after a reload)
  useEffect(() => {
    api.fetchStatus().then((s) => {
      if (s.running && !s.other) {
        setState(s);
        poll();
      }
    });
    return () => window.clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function poll() {
    timer.current = window.setTimeout(async () => {
      try {
        const s = await api.fetchStatus();
        setState(s);
        if (s.running) poll();
        else {
          onFinished();
          toast(s.new_for_you ? `Search finished: ${s.new_for_you} new job${s.new_for_you === 1 ? "" : "s"} on your list` : "Search finished: nothing new this time");
        }
      } catch {
        poll();
      }
    }, 1500);
  }

  function started(s) {
    setState(s);
    poll();
  }

  const found = state?.found ?? 0;
  return (
    <>
      <button
        className="btn-primary"
        onClick={() => setOpen(true)}
        title={config.last_fetch ? `Your last search: ${timeAgo(config.last_fetch)}` : "Search for jobs"}
      >
        {running ? (
          <>
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            Searching{found ? ` · ${found}` : "…"}
          </>
        ) : (
          <>
            <SearchIcon /> Find jobs
          </>
        )}
      </button>
      {open &&
        createPortal(
        <SearchDialog
          key={me.id}
          config={config}
          state={state}
          onStarted={started}
          onClose={() => setOpen(false)}
          onShowResults={() => {
            setOpen(false);
            setState(null);
          }}
          onNewSearch={() => setState(null)}
        />,
        document.body,
      )}
    </>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4" aria-hidden>
      <circle cx="8.5" cy="8.5" r="5.5" />
      <path d="m13 13 4 4" strokeLinecap="round" />
    </svg>
  );
}

// ------------------------------------------------------------------------------------------ dialog
function SearchDialog({ config, state, onStarted, onClose, onShowResults, onNewSearch }) {
  const me = useMe();
  const saved = me.search;
  const [resumes, setResumes] = useState(saved.resumes);
  const [queries, setQueries] = useState(saved.queries);
  const [locations, setLocations] = useState(saved.locations);
  const [remote, setRemote] = useState(saved.remote);
  const [onsite, setOnsite] = useState(saved.onsite || !saved.locations.length);
  const [days, setDays] = useState(saved.days);
  const usable = config.sources.filter((s) => s.configured).map((s) => s.key);
  const [sources, setSources] = useState(() => {
    const s = (saved.sources ?? []).filter((k) => usable.includes(k));
    return s.length ? s : usable;
  });
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const running = !!state?.running && !state.other;
  const finished = state && !state.running && !state.other && state.summary;

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const nTerms = resumes.length + queries.filter((q) => !me.resumes.some((r) => resumes.includes(r.key) && r.role.toLowerCase() === q.toLowerCase())).length;
  const onsiteOn = onsite && locations.length > 0;
  const jsearchOn = sources.includes("jsearch") && usable.includes("jsearch");
  const jsearchNeed = jsearchOn
    ? nTerms * ((onsiteOn ? locations.length * (locations.length === 1 ? config.jsearch.local_pages : 1) : 0) + (remote ? 1 : 0))
    : 0;
  const jsearchLeft = Math.max(config.jsearch.limit - config.jsearch.used, 0);

  const problem = !nTerms
    ? "Add something to search for"
    : !remote && !onsiteOn
      ? "Add a place, or include remote jobs"
      : !sources.length
        ? "Pick at least one source"
        : jsearchNeed > jsearchLeft
          ? `Needs ${jsearchNeed} JSearch requests, you have ${jsearchLeft} left`
          : null;

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const s = await api.startFetch({ sources, resumes, queries, locations, remote, onsite, days });
      onStarted(s);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-900/40 p-4 sm:pt-[6vh]" onMouseDown={onClose}>
      <div className="dialog-in w-full max-w-2xl rounded-2xl bg-white shadow-2xl" onMouseDown={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between px-6 pb-3 pt-5">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{running ? "Searching…" : finished ? "Search finished" : "Find jobs"}</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {running || finished
                ? describe(state.summary, me)
                : config.last_fetch
                  ? `Your last search was ${timeAgo(config.last_fetch)}. Change anything below, or search again.`
                  : "Tell us what and where. We'll search job boards and company career sites for you."}
            </p>
          </div>
          <button className="-mr-2 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={onClose} title="Close (Esc)">
            ✕
          </button>
        </div>

        {running || finished ? (
          <Progress state={state} running={running} onClose={onClose} onShowResults={onShowResults} onNewSearch={onNewSearch} />
        ) : (
          <>
            <div className="space-y-6 px-6 pb-5 pt-2">
              <Section n="1" title="What are you looking for?">
                <WhatPicker resumes={resumes} setResumes={setResumes} queries={queries} setQueries={setQueries} total={nTerms} />
              </Section>
              <Section n="2" title="Where?">
                <WherePicker locations={locations} setLocations={setLocations} />
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Toggle
                    on={onsiteOn}
                    disabled={!locations.length}
                    onChange={setOnsite}
                    title="On-site & hybrid"
                    text={locations.length ? `In ${locations.length === 1 ? "this place" : "these places"}` : "Add a place above first"}
                  />
                  <Toggle
                    on={remote}
                    onChange={setRemote}
                    title="Remote"
                    text={me.country_name ? `Open to people in ${me.country_name}` : "From anywhere"}
                  />
                </div>
              </Section>
              <Section n="3" title="Posted within">
                <div className="inline-flex flex-wrap rounded-lg bg-slate-100 p-0.5">
                  {DAYS.map(([d, label]) => (
                    <button
                      key={d}
                      onClick={() => setDays(d)}
                      className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                        days === d ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </Section>
              <SourcesPicker config={config} sources={sources} setSources={setSources} jsearchNeed={jsearchNeed} jsearchLeft={jsearchLeft} />
            </div>
            <div className="flex items-center gap-3 rounded-b-2xl border-t border-slate-100 bg-slate-50 px-6 py-4">
              <div className="min-w-0 flex-1 text-sm">
                {error ? (
                  <span className="text-rose-600">{error}</span>
                ) : problem ? (
                  <span className="text-amber-700">{problem}</span>
                ) : (
                  <span className="text-slate-500">
                    {nTerms} search term{nTerms === 1 ? "" : "s"}
                    {onsiteOn && ` · ${locations.length} place${locations.length === 1 ? "" : "s"}`}
                    {remote && " · remote"} · {sources.length} source{sources.length === 1 ? "" : "s"}
                  </span>
                )}
              </div>
              <button className="btn" onClick={onClose}>
                Cancel
              </button>
              <button className="btn-primary px-5" disabled={!!problem || busy} onClick={submit}>
                {busy ? "Starting…" : (
                  <>
                    <SearchIcon /> Search
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function describe(summary, me, names = {}) {
  if (!summary) return "";
  const labels = summary.resumes.map((k) => me.resumes.find((r) => r.key === k)?.role).filter(Boolean);
  const what = [...labels, ...summary.queries].map((x) => `“${x}”`).join(", ");
  const where = [
    ...(summary.onsite ? summary.locations.map((l) => l.city || `anywhere in ${names[l.country] ?? l.country}`) : []),
    ...(summary.remote ? ["remote"] : []),
  ].join(", ");
  return `${what} · ${where}`;
}

function Section({ n, title, children }) {
  return (
    <section>
      <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-slate-800">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-indigo-100 text-[11px] font-bold text-indigo-700">{n}</span>
        {title}
      </h3>
      {children}
    </section>
  );
}

// ------------------------------------------------------------------------------------------ what
function WhatPicker({ resumes, setResumes, queries, setQueries, total }) {
  const me = useMe();
  const [text, setText] = useState("");
  const full = total >= MAX_TERMS;

  function add() {
    const t = text.trim().replace(/\s+/g, " ");
    if (t.length < 2 || full) return;
    if (!queries.some((q) => q.toLowerCase() === t.toLowerCase())) setQueries([...queries, t]);
    setText("");
  }

  return (
    <div>
      {me.resumes.length > 0 && (
        <div className="mb-2.5 grid gap-2 sm:grid-cols-2">
          {me.resumes.map((r) => {
            const on = resumes.includes(r.key);
            return (
              <button
                key={r.key}
                onClick={() => setResumes(on ? resumes.filter((k) => k !== r.key) : full ? resumes : [...resumes, r.key])}
                className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                  on ? "border-indigo-300 bg-indigo-50/60 ring-1 ring-indigo-200" : "border-slate-200 hover:border-slate-300 hover:bg-slate-50"
                }`}
              >
                <span
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border text-[10px] ${
                    on ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 bg-white"
                  }`}
                >
                  {on && "✓"}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-slate-800">{r.label} resume</span>
                  <span className="block truncate text-xs text-slate-500">Searches “{r.role}”</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
      <div className={`flex flex-wrap items-center gap-1.5 rounded-xl border bg-white px-2 py-1.5 focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100 ${full ? "border-slate-200 bg-slate-50" : "border-slate-300"}`}>
        {queries.map((q) => (
          <span key={q} className="flex items-center gap-1 rounded-lg bg-slate-100 py-1 pl-2.5 pr-1 text-sm text-slate-800">
            {q}
            <button className="rounded px-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700" onClick={() => setQueries(queries.filter((x) => x !== q))} aria-label={`Remove ${q}`}>
              ✕
            </button>
          </span>
        ))}
        <input
          className="min-w-[12rem] flex-1 bg-transparent px-1 py-1 text-sm outline-none placeholder:text-slate-400 disabled:cursor-not-allowed"
          placeholder={full ? `That's the maximum (${MAX_TERMS})` : queries.length ? "Add another…" : "Type a job title and press Enter, e.g. Product manager"}
          value={text}
          disabled={full}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              add();
            } else if (e.key === "Backspace" && !text && queries.length) setQueries(queries.slice(0, -1));
          }}
          onBlur={add}
        />
      </div>
      <p className="mt-1.5 text-xs text-slate-400">
        {me.resumes.length
          ? "Pick your resumes, type job titles, or both. Any kind of job works."
          : "Type any job titles: “Staff nurse”, “Data analyst”, “React developer”… Add a resume on the Profile page to search with it and get match scores."}
      </p>
    </div>
  );
}

// ------------------------------------------------------------------------------------------ where
function WherePicker({ locations, setLocations }) {
  const me = useMe();
  const [countries, setCountries] = useState([]);
  const [country, setCountry] = useState(me.settings.country || "");
  const [city, setCity] = useState("");
  const cityRef = useRef(null);
  useEffect(() => {
    api.geo().then(setCountries).catch(() => {});
  }, []);
  const byCode = useMemo(() => Object.fromEntries(countries.map((c) => [c.code, c])), [countries]);
  const cities = byCode[country]?.cities ?? [];
  const full = locations.length >= MAX_PLACES;

  function add() {
    if (!country || full) return;
    const c = city.trim();
    const known = cities.find((x) => x.toLowerCase() === c.toLowerCase());
    const place = { country, city: known ?? c };
    if (!locations.some((l) => l.country === place.country && l.city.toLowerCase() === place.city.toLowerCase())) {
      setLocations([...locations, place]);
    }
    setCity("");
    cityRef.current?.focus();
  }

  return (
    <div>
      {locations.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {locations.map((l) => (
            <span key={`${l.country}-${l.city}`} className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white py-1 pl-2.5 pr-1 text-sm text-slate-800 shadow-sm">
              <span aria-hidden>{l.city ? "📍" : "🌐"}</span>
              {l.city ? (
                <>
                  {l.city}
                  <span className="text-slate-400">{byCode[l.country]?.name ?? l.country}</span>
                </>
              ) : (
                <>Anywhere in {byCode[l.country]?.name ?? l.country}</>
              )}
              <button
                className="rounded px-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                onClick={() => setLocations(locations.filter((x) => x !== l))}
                aria-label="Remove place"
              >
                ✕
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        <select className="input w-44" value={country} onChange={(e) => (setCountry(e.target.value), setCity(""))} disabled={full}>
          <option value="">Country…</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        <input
          ref={cityRef}
          className="input min-w-[10rem] flex-1"
          list="search-city-options"
          placeholder={country ? "City (optional)" : "Pick a country first"}
          title="Leave empty to search the whole country"
          value={city}
          disabled={!country || full}
          onChange={(e) => setCity(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
        />
        <datalist id="search-city-options">
          {cities.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <button className="btn" disabled={!country || full} onClick={add}>
          + Add {city.trim() ? "city" : "country"}
        </button>
      </div>
      <p className="mt-1.5 text-xs text-slate-400">
        {full ? `That's the maximum (${MAX_PLACES} places).` : "Add up to 6 cities or countries. A suggested city covers its whole metro area, suburbs included."}
      </p>
    </div>
  );
}

function Toggle({ on, onChange, title, text, disabled }) {
  return (
    <button
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={`flex items-center gap-3 rounded-xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-50 ${
        on ? "border-indigo-300 bg-indigo-50/60" : "border-slate-200 hover:bg-slate-50"
      }`}
    >
      <span className={`relative h-5 w-9 shrink-0 rounded-full transition ${on ? "bg-indigo-600" : "bg-slate-300"}`}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? "left-[18px]" : "left-0.5"}`} />
      </span>
      <span>
        <span className="block text-sm font-medium text-slate-800">{title}</span>
        <span className="block text-xs text-slate-500">{text}</span>
      </span>
    </button>
  );
}

// ------------------------------------------------------------------------------------------ sources
function SourcesPicker({ config, sources, setSources, jsearchNeed, jsearchLeft }) {
  const [open, setOpen] = useState(false);
  const usable = config.sources.filter((s) => s.configured);
  return (
    <section className="rounded-xl border border-slate-200">
      <button className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm" onClick={() => setOpen(!open)}>
        <span className="font-medium text-slate-700">Sources</span>
        <span className="text-slate-400">
          {sources.length} of {usable.length} on
        </span>
        {jsearchNeed > 0 && (
          <span className={`ml-2 text-xs ${jsearchNeed > jsearchLeft ? "text-rose-600" : "text-slate-400"}`}>
            uses {jsearchNeed} of your {jsearchLeft} JSearch requests left
          </span>
        )}
        <span className="ml-auto text-slate-400">{open ? "▴" : "▾"}</span>
      </button>
      {!config.sources.some((s) => s.key === "jsearch" && s.configured) && (
        <div className="border-t border-slate-100 bg-amber-50/60 px-3 py-2 text-xs text-amber-800">
          Without API keys, only remote job boards and company career sites are searched, which are mostly tech jobs. For any
          kind of job in any city, add a free JSearch key (see the README).
        </div>
      )}
      {open && (
        <div className="grid gap-1.5 border-t border-slate-100 px-3 py-3 sm:grid-cols-2">
          {config.sources.map((s) => (
            <label key={s.key} className={`flex items-center gap-2 text-sm ${s.configured ? "text-slate-700" : "text-slate-400"}`}>
              <input
                type="checkbox"
                disabled={!s.configured}
                checked={s.configured && sources.includes(s.key)}
                onChange={(e) => setSources(e.target.checked ? [...sources, s.key] : sources.filter((x) => x !== s.key))}
              />
              <span className="flex-1">{s.label}</span>
              {!s.configured && (
                <span className="chip bg-slate-100 text-slate-500" title="Add its API key to backend/.env to use it">
                  needs key
                </span>
              )}
            </label>
          ))}
          {config.sources.some((s) => s.key === "jsearch" && s.configured) && (
            <div className="text-xs text-slate-500 sm:col-span-2">
              JSearch this month: {config.jsearch.used} of {config.jsearch.limit} requests used. Each search term uses 1 per place, plus 1 for remote.
            </div>
          )}
        </div>
      )}
    </section>
  );
}

// ------------------------------------------------------------------------------------------ progress
function Progress({ state, running, onClose, onShowResults, onNewSearch }) {
  const entries = Object.entries(state.sources);
  const done = entries.filter(([, s]) => s.status !== "pending" && s.status !== "running").length;
  return (
    <div className="px-6 pb-5">
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-slate-100">
        <div className="h-full rounded-full bg-indigo-600 transition-all duration-500" style={{ width: `${running ? Math.max(8, (done / Math.max(entries.length, 1)) * 100) : 100}%` }} />
      </div>
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
        {entries.map(([key, s]) => (
          <li key={key} className="px-3 py-2.5 text-sm">
            <div className="flex items-center gap-2.5">
              <StatusIcon status={s.status} />
              <span className="flex-1 text-slate-700">{s.label}</span>
              {s.status === "done" && (
                <span className="text-xs text-slate-500">
                  {s.count} found{s.new > 0 && <b className="ml-1 text-indigo-600">· {s.new} new</b>}
                </span>
              )}
              {s.status === "skipped" && <span className="text-xs text-slate-400">skipped</span>}
            </div>
            {s.error && <div className="ml-6 mt-0.5 text-xs text-rose-600">{s.error}</div>}
            {!!s.warnings?.length && (
              <div className="ml-6 mt-0.5 text-xs text-amber-600" title={s.warnings.join("\n")}>
                {s.warnings.length} couldn't be read: {s.warnings.slice(0, 2).join(", ")}
                {s.warnings.length > 2 ? "…" : ""}
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-4 flex items-center gap-3">
        <div className="flex-1 text-sm text-slate-600">
          {running ? (
            <>
              Found <b>{state.found}</b> so far. This takes a minute or two; you can close this and keep browsing.
            </>
          ) : (
            <>
              <b>{state.found}</b> matching jobs, <b className="text-indigo-600">{state.new_for_you} new</b> on your list.
            </>
          )}
        </div>
        {running ? (
          <button className="btn" onClick={onClose}>
            Keep browsing
          </button>
        ) : (
          <>
            <button className="btn" onClick={onNewSearch}>
              New search
            </button>
            <button className="btn-primary" onClick={onShowResults}>
              Show my jobs
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function StatusIcon({ status }) {
  if (status === "running" || status === "pending")
    return <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600" />;
  if (status === "done") return <span className="w-3.5 text-center text-emerald-600">✓</span>;
  if (status === "skipped") return <span className="w-3.5 text-center text-slate-400">–</span>;
  return <span className="w-3.5 text-center text-rose-600">✕</span>;
}
