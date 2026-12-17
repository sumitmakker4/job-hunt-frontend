import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api";
import Menu, { MenuDivider, MenuItem, MenuLabel } from "./components/Menu";
import ProfilePage from "./components/ProfilePage";
import { useMe } from "./lib/me";
import CompaniesPage from "./components/CompaniesPage";
import SearchButton, { OPEN_SEARCH } from "./components/SearchDialog";
import { ActiveFilters, Presets } from "./components/FilterBar";
import FiltersPanel from "./components/FiltersPanel";
import JobDetail, { EmptyDetail } from "./components/JobDetail";
import JobListItem, { JobListSkeleton } from "./components/JobListItem";
import PortalsPage from "./components/PortalsPage";
import SetupGuide from "./components/SetupGuide";
import { useToast } from "./components/Toast";
import TrackerPage from "./components/TrackerPage";
import { applyFilters, defaultFilters, isNew, sortJobs } from "./lib/filters";
import { TIER_HEADING } from "./lib/format";

const PAGE = 50;
const TABS = ["jobs", "tracker", "companies", "portals", "profile"];

function useStored(key, initial) {
  const [v, setV] = useState(() => {
    const raw = localStorage.getItem(key);
    if (raw == null) return initial;
    try {
      return { ...initial, ...JSON.parse(raw) };
    } catch {
      return initial;
    }
  });

  useEffect(() => localStorage.setItem(key, JSON.stringify(v)), [key, v]);
  return [v, setV];
}

// "new since last visit": remember when you last opened the app
const LAST_VISIT_KEY = "jobhunt.lastVisit";
const initialSeenBefore = (() => {
  const prev = localStorage.getItem(LAST_VISIT_KEY);
  localStorage.setItem(LAST_VISIT_KEY, new Date().toISOString());
  return prev ?? new Date().toISOString();
})();

const isTyping = (el) => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);

export default function App({ onMeChanged, onLogout }) {
  const toast = useToast();
  const me = useMe();
  const ns = `jobhunt.${me.id}`; // each person's filters stay separate on a shared browser
  const [config, setConfig] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [tab, setTab] = useState(() => {
    const h = window.location.hash.slice(1).split("/")[0];
    return TABS.includes(h) ? h : "jobs";
  });
  const [storedPrefs, setPrefs] = useStored(`${ns}.prefs.v2`, { profile: me.profiles[0], sort: "priority" });
  const prefs = me.profiles.includes(storedPrefs.profile) ? storedPrefs : { ...storedPrefs, profile: me.profiles[0] };
  const [filters, setFilters] = useStored(`${ns}.filters.v3`, defaultFilters(me.settings.experience_years ?? 3));

  // links like href="#profile" switch tabs
  useEffect(() => {
    const onHash = () => {
      const h = window.location.hash.slice(1).split("/")[0];
      if (TABS.includes(h)) setTab(h);
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  const [seenBefore, setSeenBefore] = useState(initialSeenBefore);
  const [limit, setLimit] = useState(PAGE);
  const [selectedId, setSelectedId] = useState(() => window.location.hash.slice(1).split("/")[1] || null);
  const searchRef = useRef(null);
  const itemRefs = useRef({});

  // keep the open tab and job in the URL, so reloads and bookmarks keep them
  useEffect(() => {
    window.history.replaceState(null, "", `#${tab}${tab === "jobs" && selectedId ? `/${selectedId}` : ""}`);
  }, [tab, selectedId]);

  const loadJobs = useCallback(async () => {
    try {
      const [cfg, js] = await Promise.all([api.config(), api.jobs()]);
      setConfig(cfg);
      setJobs(js);
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadJobs();
  }, [loadJobs, me.profiles, me.resume_variants, me.settings]);

  function meChanged(m) {
    onMeChanged(m);
  }

  // after a search, refresh "me" (the search is remembered for next time), which reloads the jobs
  async function searchFinished() {
    try {
      onMeChanged(await api.me());
    } catch {
      loadJobs();
    }
  }

  useEffect(() => setLimit(PAGE), [filters, prefs.sort, prefs.profile]);

  const defaults = useMemo(() => defaultFilters(config?.my_experience ?? 3), [config]);
  const visible = useMemo(
    () => sortJobs(applyFilters(jobs, filters, prefs.profile, seenBefore, me), prefs.sort, prefs.profile),
    [jobs, filters, prefs, seenBefore, me],
  );
  const shown = visible.slice(0, limit);
  const grouped = prefs.sort === "priority" || prefs.sort === "tier";
  const tierCounts = useMemo(() => visible.reduce((acc, j) => ({ ...acc, [j.tier]: (acc[j.tier] ?? 0) + 1 }), {}), [visible]);
  const selected = jobs.find((j) => j.id === selectedId) ?? null;
  const listed = useMemo(() => jobs.filter((j) => !j.hidden), [jobs]);
  const hiddenCount = jobs.length - listed.length;
  const newCount = useMemo(() => listed.filter((j) => isNew(j, seenBefore)).length, [listed, seenBefore]);
  const searchTerms = useMemo(() => {
    const counts = {};
    for (const j of listed) if (j.found_for) counts[j.found_for] = (counts[j.found_for] ?? 0) + 1;
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [listed]);
  const trackedCount = jobs.filter((j) => j.status).length;
  const sourcesPresent = useMemo(() => [...new Set(jobs.map((j) => j.source))].sort(), [jobs]);

  const updateJob = (j) => setJobs((prev) => prev.map((x) => (x.id === j.id ? { ...x, ...j } : x)));

  async function changeTier(job, tier) {
    try {
      await api.saveCompany({ key: job.company_key, name: job.company_name ?? job.company, tier });
      setJobs((prev) => prev.map((x) => (x.company_key === job.company_key ? { ...x, tier } : x)));
      toast(`${job.company} is now ${tier === "unknown" ? "unclassified" : tier === "top" ? "top tier" : tier === "mid" ? "mid tier" : "a startup"}`);
    } catch (e) {
      toast(String(e), "error");
    }
  }

  // "Not interested": hide a job (or bring it back), and move on to the next one
  async function setHidden(job, hidden) {
    const idx = shown.findIndex((j) => j.id === job.id);
    updateJob({ id: job.id, hidden: hidden ? 1 : 0 });
    if (selectedId === job.id) {
      const next = shown[idx + 1] ?? shown[idx - 1];
      setSelectedId(next && next.id !== job.id ? next.id : null);
    }
    try {
      await api.hideJob(job.id, hidden);
      toast(hidden ? "Hidden. Find it under Filters → Hidden jobs." : "Back on your list");
    } catch (e) {
      updateJob({ id: job.id, hidden: hidden ? 0 : 1 });
      toast(e.message, "error");
    }
  }

  // keyboard: ↑/↓ move through jobs, Esc closes details, / focuses the filter box, x hides
  useEffect(() => {
    if (tab !== "jobs") return;
    const onKey = (e) => {
      const dialogOpen = !!document.querySelector(".dialog-in");
      if (e.key === "/" && !isTyping(document.activeElement) && !dialogOpen) {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (e.key === "Escape") {
        if (dialogOpen) return; // the dialog handles its own Esc
        if (isTyping(document.activeElement)) document.activeElement.blur();
        else setSelectedId(null);
        return;
      }
      if (isTyping(document.activeElement) || dialogOpen) return;
      if (e.key === "x" && selected) {
        setHidden(selected, !selected.hidden);
        return;
      }
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "j" || e.key === "k") {
        if (!shown.length) return;
        e.preventDefault();
        const idx = shown.findIndex((j) => j.id === selectedId);
        const down = e.key === "ArrowDown" || e.key === "j";
        const next = idx === -1 ? 0 : Math.min(Math.max(idx + (down ? 1 : -1), 0), shown.length - 1);
        setSelectedId(shown[next].id);
        itemRefs.current[shown[next].id]?.scrollIntoView({ block: "nearest" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, shown, selectedId, selected]);

  if (!loading && !config)
    return (
      <div className="mx-auto mt-24 max-w-lg rounded-xl border border-rose-200 bg-rose-50 p-6 text-rose-800">
        <div className="font-semibold">Can't reach the backend</div>
        <p className="mt-1 text-sm">
          Start it with <code className="rounded bg-rose-100 px-1">./start.sh</code> in the job-hunt folder, then reload this page.
        </p>
        <p className="mt-2 text-xs opacity-70">{loadError}</p>
      </div>
    );

  const tabs = [
    { key: "jobs", label: "Jobs", badge: listed.length },
    { key: "tracker", label: "My applications", badge: trackedCount },
    { key: "companies", label: "Companies" },
    { key: "portals", label: "Portal search" },
    { key: "profile", label: "Profile & resume", alert: !me.resume_variants.length },
  ];

  const detailProps = selected && {
    job: selected,
    profile: prefs.profile,
    onUpdated: updateJob,
    onTierChange: changeTier,
    onHide: setHidden,
    onClose: () => setSelectedId(null),
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-6 px-5">
          <div className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-sm text-white">JH</span>
            <span>
              Job<span className="text-indigo-600">Hunt</span>
            </span>
          </div>
          <nav className="flex h-full gap-1">
            {tabs.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`relative flex items-center px-3 text-sm font-medium transition ${
                  tab === t.key ? "text-indigo-700" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {t.label}
                {t.alert && <span className="ml-1.5 h-2 w-2 rounded-full bg-amber-500" title="Add your resume" />}
                {!!t.badge && (
                  <span className={`ml-1.5 rounded-full px-1.5 text-[11px] ${tab === t.key ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-500"}`}>
                    {t.badge}
                  </span>
                )}
                {tab === t.key && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-indigo-600" />}
              </button>
            ))}
          </nav>
          {config && (
            <div className="ml-auto flex items-center gap-3">
              <div className={`flex items-center gap-2 ${config.profiles.length < 2 ? "hidden" : ""}`}>
                <span className="text-xs text-slate-500">Match with</span>
                <div className="flex rounded-lg bg-slate-100 p-0.5" title="Match scores use this resume">
                  {config.profiles.map((p) => (
                    <button
                      key={p.key}
                      onClick={() => setPrefs({ ...prefs, profile: p.key })}
                      className={`rounded-md px-3 py-1 text-sm font-medium transition ${
                        prefs.profile === p.key ? "bg-white text-slate-900 shadow-sm" : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
              <SearchButton config={config} onFinished={searchFinished} />
            </div>
          )}
          <UserMenu onLogout={onLogout} onProfile={() => setTab("profile")} pushRight={!config} />
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-5 py-5">
        {tab === "jobs" && !loading && <SetupGuide jobCount={jobs.length} onMeChanged={meChanged} />}
        {tab === "jobs" && (
          <div className="grid grid-cols-[230px_minmax(360px,1fr)] gap-5 xl:grid-cols-[230px_minmax(380px,1fr)_minmax(460px,1.15fr)]">
            {/* filters */}
            <div className="scroll-thin sticky top-[84px] max-h-[calc(100vh-100px)] overflow-y-auto">
              <FiltersPanel
                filters={filters}
                onChange={setFilters}
                onReset={() => setFilters(defaults)}
                sourcesPresent={sourcesPresent}
                searchTerms={searchTerms}
                hiddenCount={hiddenCount}
              />
            </div>

            {/* list */}
            <section className="min-w-0">
              <div className="mb-3 space-y-2.5">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400">⌕</span>
                    <input
                      ref={searchRef}
                      className="input w-full pl-7 pr-8"
                      placeholder="Filter by title, company, skill…"
                      value={filters.q}
                      onChange={(e) => setFilters({ ...filters, q: e.target.value })}
                    />
                    {!filters.q && <kbd className="absolute right-2 top-1/2 -translate-y-1/2">/</kbd>}
                  </div>
                  <select className="input" value={prefs.sort} onChange={(e) => setPrefs({ ...prefs, sort: e.target.value })}>
                    <option value="priority">Top companies first</option>
                    <option value="match">Best match</option>
                    <option value="newest">Newest</option>
                    <option value="salary_desc">Salary: high → low</option>
                    <option value="salary_asc">Salary: low → high</option>
                    <option value="company">Company A–Z</option>
                  </select>
                </div>
                <Presets filters={filters} defaults={defaults} onChange={setFilters} />
                <ActiveFilters filters={filters} defaults={defaults} onChange={setFilters} onReset={() => setFilters(defaults)} />
                <div className="flex items-center gap-2 text-sm text-slate-500">
                  <span>
                    <b className="text-slate-800">{visible.length}</b> of {filters.showHidden ? `${hiddenCount} hidden` : listed.length} jobs
                  </span>
                  {filters.showHidden && (
                    <button className="text-xs text-indigo-600 hover:underline" onClick={() => setFilters({ ...filters, showHidden: false })}>
                      ← Back to my list
                    </button>
                  )}
                  {newCount > 0 && !filters.showHidden && (
                    <span className="ml-auto flex items-center gap-2">
                      <button
                        className={`chip ${filters.newOnly ? "bg-indigo-600 text-white" : "bg-indigo-50 text-indigo-700 hover:bg-indigo-100"}`}
                        onClick={() => setFilters({ ...filters, newOnly: !filters.newOnly })}
                      >
                        ● {newCount} new
                      </button>
                      <button
                        className="text-xs text-slate-500 hover:text-indigo-600 hover:underline"
                        onClick={() => {
                          setSeenBefore(new Date().toISOString());
                          setFilters({ ...filters, newOnly: false });
                        }}
                      >
                        Mark seen
                      </button>
                    </span>
                  )}
                </div>
              </div>

              {loading ? (
                <JobListSkeleton />
              ) : listed.length === 0 && !filters.showHidden ? (
                <Empty
                  title="No jobs on your list yet"
                  text={
                    <>
                      <p>Search for any job title in the places you want to work. Matching jobs land here, big companies first.</p>
                      <button className="btn-primary mt-4" onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH))}>
                        Find jobs
                      </button>
                    </>
                  }
                />
              ) : visible.length === 0 ? (
                <Empty
                  title={filters.showHidden ? "No hidden jobs" : "No jobs match these filters"}
                  text={
                    <button className="text-indigo-600 hover:underline" onClick={() => setFilters(defaults)}>
                      {filters.showHidden ? "Back to my list" : "Clear all filters"}
                    </button>
                  }
                />
              ) : (
                <div className="space-y-2">
                  {shown.map((j, i) => [
                    grouped && (i === 0 || shown[i - 1].tier !== j.tier) && (
                      <div key={`h-${j.tier}`} className={`flex items-baseline gap-2 px-1 ${i === 0 ? "" : "pt-3"}`}>
                        <h3 className="text-xs font-bold uppercase tracking-wide text-slate-600">{TIER_HEADING[j.tier]}</h3>
                        <span className="text-xs text-slate-400">{tierCounts[j.tier]}</span>
                        <span className="h-px flex-1 bg-slate-200" />
                      </div>
                    ),
                    <JobListItem
                      key={j.id}
                      ref={(el) => (itemRefs.current[j.id] = el)}
                      job={j}
                      profile={prefs.profile}
                      isNew={isNew(j, seenBefore)}
                      selected={j.id === selectedId}
                      onSelect={setSelectedId}
                      onUpdated={updateJob}
                    />,
                  ])}
                  {visible.length > limit && (
                    <button className="btn w-full justify-center py-2" onClick={() => setLimit((l) => l + PAGE)}>
                      Show {Math.min(PAGE, visible.length - limit)} more · {visible.length - limit} left
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* details: side panel on wide screens */}
            <aside className="sticky top-[84px] hidden h-[calc(100vh-100px)] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm xl:block">
              {selected ? <JobDetail key={selected.id} {...detailProps} /> : <EmptyDetail />}
            </aside>

            {/* details: slide-over drawer on smaller screens */}
            {selected && (
              <div className="fixed inset-0 z-40 xl:hidden">
                <div className="absolute inset-0 bg-slate-900/30" onClick={() => setSelectedId(null)} />
                <div className="absolute inset-y-0 right-0 w-full max-w-xl bg-white shadow-2xl">
                  <JobDetail key={selected.id} {...detailProps} />
                </div>
              </div>
            )}
          </div>
        )}
        {tab === "tracker" && <TrackerPage jobs={jobs} onUpdated={updateJob} />}
        {tab === "companies" && <CompaniesPage onChanged={loadJobs} />}
        {tab === "portals" && config && <PortalsPage config={config} />}
        {tab === "profile" && <ProfilePage onMeChanged={meChanged} />}
      </main>
    </div>
  );
}

function UserMenu({ onLogout, onProfile, pushRight }) {
  const me = useMe();
  const initials = me.name
    .split(/\s+/)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div className={pushRight ? "ml-auto" : ""}>
      <Menu
        align="right"
        width="w-56"
        buttonClass="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-100 text-sm font-semibold text-indigo-700 hover:ring-2 hover:ring-indigo-200"
        title={me.name}
        button={() => initials}
      >
        {(close) => (
          <>
            <MenuLabel>
              {me.name}
              <span className="block font-normal normal-case text-slate-400">{me.email}{me.is_admin ? " · admin" : ""}</span>
            </MenuLabel>
            <MenuItem
              onClick={() => {
                close();
                onProfile();
              }}
            >
              Profile & resume
            </MenuItem>
            <MenuDivider />
            <MenuItem
              onClick={() => {
                close();
                onLogout();
              }}
            >
              Log out
            </MenuItem>
          </>
        )}
      </Menu>
    </div>
  );
}

function Empty({ title, text }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
      <div className="font-medium text-slate-700">{title}</div>
      <div className="mx-auto mt-1 max-w-md text-sm text-slate-500">{text}</div>
    </div>
  );
}
