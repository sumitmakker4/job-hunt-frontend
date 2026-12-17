import { forwardRef } from "react";
import { score } from "../lib/filters";
import { salary, timeAgo } from "../lib/format";
import { useMe } from "../lib/me";
import { useJobActions } from "../lib/status";
import { MatchBadge, ModeChip, StatusPill } from "./JobBits";
import TierBadge from "./TierBadge";

const JobListItem = forwardRef(function JobListItem({ job, profile, isNew, selected, onSelect, onUpdated }, ref) {
  const { toggleSaved, busy } = useJobActions(job, onUpdated);
  const me = useMe();
  const sal = salary(job, me.currency);
  const place = jobPlace(job, me);
  const savable = !job.status || job.status === "saved";

  return (
    <div
      ref={ref}
      role="button"
      tabIndex={0}
      onClick={() => onSelect(job.id)}
      onKeyDown={(e) => e.key === "Enter" && onSelect(job.id)}
      className={`group relative flex cursor-pointer gap-3 rounded-lg border bg-white px-3.5 py-3 transition outline-none ${
        selected ? "border-indigo-400 ring-2 ring-indigo-100" : "border-slate-200 hover:border-slate-300 hover:shadow-sm"
      }`}
    >
      {isNew && <span className="absolute left-1 top-1 h-1.5 w-1.5 rounded-full bg-indigo-500" title="New since your last visit" />}
      {me.resumes.length > 0 && <MatchBadge score={score(job, profile)} />}

      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-2">
          <h3 className={`line-clamp-2 flex-1 text-[14.5px] font-semibold leading-snug ${selected ? "text-indigo-700" : "text-slate-900"}`}>
            {job.title}
          </h3>
          {savable && (
            <button
              type="button"
              disabled={busy}
              onClick={(e) => {
                e.stopPropagation();
                toggleSaved();
              }}
              className={`-mr-1 -mt-0.5 rounded p-1 text-base leading-none ${
                job.status === "saved" ? "text-amber-500" : "text-slate-300 opacity-0 hover:text-amber-500 group-hover:opacity-100"
              }`}
              title={job.status === "saved" ? "Unsave" : "Save for later"}
            >
              ★
            </button>
          )}
        </div>

        <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-slate-600">
          <span className="truncate font-medium text-slate-700">{job.company}</span>
          {job.tier !== "unknown" && <TierBadge tier={job.tier} />}
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
          <ModeChip mode={job.work_mode} />
          {place && (
            <span className={`max-w-[14rem] truncate ${job.open_to_me === 0 ? "text-rose-500" : job.near_me ? "font-medium text-slate-700" : ""}`} title={job.region || job.location}>
              {place}
            </span>
          )}
          {sal && <span className="font-semibold text-emerald-700">{sal}</span>}
          <span>· {timeAgo(job.posted_at || job.first_seen)}</span>
          {job.status && job.status !== "saved" && <StatusPill status={job.status} />}
        </div>
      </div>
    </div>
  );
});

export default JobListItem;

/** Where a job is, said relative to you: "Near you · Noida", "Open to India", "US only". */
export function jobPlace(job, me) {
  if (job.work_mode === "remote") {
    if (job.open_to_me === 1) return me.country_name ? `Open to ${me.country_name}` : job.region;
    if (job.open_to_me === 0) return job.region ? `${job.region.slice(0, 40)} only` : "Region-restricted";
    return job.region || null;
  }
  const where = job.city ?? job.location;
  return job.in_my_country || !job.country_name || (where || "").includes(job.country_name) ? where : `${where}, ${job.country_name}`;
}

export function JobListSkeleton() {
  return (
    <div className="space-y-2">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="flex gap-3 rounded-lg border border-slate-200 bg-white p-3.5">
          <div className="skeleton h-10 w-10 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skeleton h-4 w-3/4" />
            <div className="skeleton h-3 w-1/3" />
            <div className="skeleton h-3 w-1/2" />
          </div>
        </div>
      ))}
    </div>
  );
}
