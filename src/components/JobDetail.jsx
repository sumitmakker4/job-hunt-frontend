import { useMe } from "../lib/me";
import { useEffect, useState } from "react";
import { api } from "../api";
import { experience, salary, scoreColor, sourceLabel, timeAgo } from "../lib/format";
import { useJobActions } from "../lib/status";
import { MatchBadge, ModeChip, ResumeMenu, StatusMenu } from "./JobBits";
import { jobPlace } from "./JobListItem";
import TierBadge from "./TierBadge";

export default function JobDetail({ job, profile, onUpdated, onTierChange, onHide, onClose }) {
  const me = useMe();
  const { busy, setStatus } = useJobActions(job, onUpdated);
  const [description, setDescription] = useState(null);
  const [notes, setNotes] = useState(job.notes ?? "");

  // load the full description whenever another job is opened
  useEffect(() => {
    let alive = true;
    setDescription(null);
    setNotes(job.notes ?? "");
    api
      .job(job.id)
      .then((full) => alive && setDescription(full.description || job.snippet || ""))
      .catch(() => alive && setDescription(job.snippet || ""));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job.id]);

  const sal = salary(job, me.currency);
  const labels = Object.fromEntries(me.resumes.map((r) => [r.key, r.label]));
  const exp = experience(job);
  const matched = job.skills.filter((s) => !job.missing_skills.includes(s));
  const notesDirty = notes !== (job.notes ?? "");
  const current = job.scores[profile] ?? 0;

  return (
    <div className="flex h-full flex-col">
      {/* header */}
      <div className="border-b border-slate-200 p-5">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-bold leading-snug text-slate-900">{job.title}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium text-slate-800">{job.company}</span>
              <TierBadge tier={job.tier} onChange={(t) => onTierChange(job, t)} />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
              <ModeChip mode={job.work_mode} />
              {job.work_mode !== "remote" && (
                <span className="max-w-full truncate" title={job.location}>
                  {jobPlace(job, me)}
                </span>
              )}
              {job.near_me && <span className="chip bg-indigo-50 text-indigo-700">Near you</span>}
              {job.work_mode === "remote" && job.open_to_me === 1 && (
                <span className="chip bg-emerald-50 text-emerald-700" title={job.region}>
                  Open to {me.country_name || "you"}
                </span>
              )}
              {job.work_mode === "remote" && job.open_to_me === 0 && (
                <span className="chip bg-rose-50 text-rose-600" title={job.region}>
                  {job.region ? `${job.region.slice(0, 40)} only` : "Region-restricted"}
                </span>
              )}
              {job.work_mode === "remote" && job.open_to_me == null && job.region && (
                <span className="chip bg-slate-100 text-slate-600">{job.region.slice(0, 40)}</span>
              )}
            </div>
          </div>
          {me.resumes.length > 0 && <MatchBadge score={current} size="lg" />}
          <button className="-mr-2 -mt-2 rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={onClose} title="Close (Esc)">
            ✕
          </button>
        </div>

        <dl className="mt-4 grid grid-cols-3 gap-3 rounded-lg bg-slate-50 p-3 text-sm">
          <Fact label="Salary" value={sal} empty="Not listed" strong={!!sal} title={job.salary_text} />
          <Fact label="Experience" value={exp} empty="Not stated" />
          <Fact label="Posted" value={timeAgo(job.posted_at || job.first_seen)} empty="—" />
        </dl>

        <div className="mt-4 flex flex-wrap gap-2">
          <a href={job.url} target="_blank" rel="noreferrer" className="btn-primary flex-1 justify-center py-2">
            Apply on {job.publisher || "site"} ↗
          </a>
          <ResumeMenu job={job} />
          <StatusMenu job={job} busy={busy} onSet={(s) => setStatus(s, notes)} align="right" />
        </div>
        <div className="mt-2 flex items-center gap-3 text-xs text-slate-400">
          <span className="flex-1">
            {job.found_for ? <>Found by your search “{job.found_for}”. </> : null}
            Opening the apply page doesn't change the status.
          </span>
          {onHide && (
            <button
              className="shrink-0 rounded px-1.5 py-0.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              onClick={() => onHide(job, !job.hidden)}
              title={job.hidden ? "Put it back on your list" : "Hide this job (shortcut: x)"}
            >
              {job.hidden ? "↺ Unhide" : "🚫 Not interested"}
            </button>
          )}
        </div>
      </div>

      {/* body */}
      <div className="scroll-thin flex-1 space-y-5 overflow-y-auto p-5">
        <section className={me.resumes.length ? "" : "hidden"}>
          <h3 className="label mb-2">Resume match</h3>
          <div className="space-y-2">
            {Object.entries(job.scores).map(([key, s]) => [key, `${labels[key] ?? "Your"} resume`, s]).map(([key, label, s]) => (
              <div key={key} className="flex items-center gap-3 text-sm">
                <span className={`w-28 ${key === job.best_resume && me.profiles.length > 1 ? "font-semibold text-slate-800" : "text-slate-500"}`}>{label}</span>
                <div className="h-2 flex-1 rounded-full bg-slate-100">
                  <div className={`h-2 rounded-full ${scoreColor(s)}`} style={{ width: `${s}%` }} />
                </div>
                <span className="w-10 text-right font-medium">{s}%</span>
              </div>
            ))}
          </div>
          {job.skills.length > 0 ? (
            <div className="mt-3 space-y-2 text-sm">
              {matched.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 text-xs text-slate-500">You have</span>
                  {matched.map((s) => (
                    <span key={s} className="chip bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200">
                      ✓ {s}
                    </span>
                  ))}
                </div>
              )}
              {job.missing_skills.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className="mr-1 text-xs text-slate-500">Not on resume</span>
                  {job.missing_skills.map((s) => (
                    <span key={s} className="chip bg-slate-50 text-slate-500 ring-1 ring-inset ring-slate-200">
                      {s}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-400">The description doesn't name specific technologies.</p>
          )}
        </section>

        <section>
          <h3 className="label mb-2">Notes</h3>
          <textarea
            className="input min-h-20 w-full"
            placeholder="Referral, recruiter name, interview date, salary discussed…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          {notesDirty && (
            <div className="mt-2 flex justify-end gap-2">
              <button className="btn" onClick={() => setNotes(job.notes ?? "")}>
                Cancel
              </button>
              <button className="btn-primary" disabled={busy} onClick={() => setStatus(job.status ?? "saved", notes)}>
                Save notes{job.status ? "" : " & save job"}
              </button>
            </div>
          )}
        </section>

        <section>
          <h3 className="label mb-2">Description</h3>
          {description == null ? (
            <div className="space-y-2">
              <div className="skeleton h-3 w-full" />
              <div className="skeleton h-3 w-11/12" />
              <div className="skeleton h-3 w-4/5" />
            </div>
          ) : description ? (
            <div className="prose-job">{description}</div>
          ) : (
            <p className="text-sm text-slate-400">No description. Open the job page to read it.</p>
          )}
        </section>

        <section className="space-y-1.5 border-t border-slate-100 pt-4 text-sm">
          <LinkRow label="Find on">
            {Object.entries(job.search_links).map(([name, url]) => (
              <ExtLink key={name} href={url}>
                {name}
              </ExtLink>
            ))}
          </LinkRow>
          {job.alt_links.length > 0 && (
            <LinkRow label="Also listed on">
              {job.alt_links.map((l) => (
                <ExtLink key={l.url} href={l.url}>
                  {l.source}
                </ExtLink>
              ))}
            </LinkRow>
          )}
          {job.careers_url && (
            <LinkRow label="Company">
              <ExtLink href={job.careers_url}>Careers page</ExtLink>
            </LinkRow>
          )}
          <LinkRow label="Source">
            <span className="text-slate-500">{sourceLabel(job)}</span>
          </LinkRow>
        </section>
      </div>
    </div>
  );
}

function Fact({ label, value, empty, strong, title }) {
  return (
    <div title={title || undefined}>
      <dt className="text-[11px] uppercase tracking-wide text-slate-400">{label}</dt>
      <dd className={`mt-0.5 ${value ? (strong ? "font-semibold text-emerald-700" : "font-medium text-slate-800") : "text-slate-400"}`}>
        {value || empty}
      </dd>
    </div>
  );
}

function LinkRow({ label, children }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="w-28 text-xs text-slate-400">{label}</span>
      {children}
    </div>
  );
}

function ExtLink({ href, children }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className="text-indigo-600 hover:underline">
      {children} ↗
    </a>
  );
}

export function EmptyDetail() {
  return (
    <div className="flex h-full flex-col items-center justify-center p-10 text-center text-slate-400">
      <div className="text-4xl">👈</div>
      <p className="mt-3 text-sm">Pick a job to see the details, your resume match and the apply link.</p>
      <p className="mt-2 text-xs">
        <kbd>↑</kbd> <kbd>↓</kbd> to move between jobs · <kbd>Esc</kbd> to close
      </p>
    </div>
  );
}
