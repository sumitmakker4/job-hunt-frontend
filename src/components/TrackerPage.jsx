import { api, resumeUrl } from "../api";
import { salary, timeAgo } from "../lib/format";
import { useMe } from "../lib/me";
import TierBadge from "./TierBadge";
import { useToast } from "./Toast";

const COLUMNS = [
  { key: "saved", label: "Saved", color: "border-t-slate-400" },
  { key: "applied", label: "Applied", color: "border-t-indigo-500" },
  { key: "interview", label: "Interview", color: "border-t-violet-500" },
  { key: "offer", label: "Offer", color: "border-t-emerald-500" },
  { key: "rejected", label: "Rejected", color: "border-t-rose-400" },
];

export default function TrackerPage({ jobs, onUpdated }) {
  const toast = useToast();
  const me = useMe();
  const tracked = jobs.filter((j) => j.status);
  if (!tracked.length)
    return (
      <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center text-slate-500">
        Nothing tracked yet. On the Jobs page, star ★ a job to save it, or pick a status with <b>Set status</b>, and it
        shows up here.
      </div>
    );

  async function move(job, status) {
    try {
      onUpdated(await api.setStatus(job.id, status, job.notes ?? "", job.app_resume));
      toast(`Moved to ${COLUMNS.find((c) => c.key === status).label}`);
    } catch (e) {
      toast(String(e), "error");
    }
  }

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
      {COLUMNS.map((col) => {
        const items = tracked
          .filter((j) => j.status === col.key)
          .sort((a, b) => (b.app_updated_at ?? "").localeCompare(a.app_updated_at ?? ""));
        return (
          <section
            key={col.key}
            className={`rounded-lg border border-t-4 border-slate-200 bg-slate-100/60 p-2 ${col.color}`}
          >
            <h3 className="mb-2 flex items-center justify-between px-1 text-sm font-semibold">
              {col.label}
              <span className="text-xs font-normal text-slate-500">{items.length}</span>
            </h3>
            <div className="space-y-2">
              {items.map((j) => (
                <div key={j.id} className="rounded-md border border-slate-200 bg-white p-2.5 text-sm shadow-sm">
                  <a
                    href={j.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium leading-snug hover:text-indigo-700 hover:underline"
                  >
                    {j.title}
                  </a>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-slate-600">
                    {j.company} <TierBadge tier={j.tier} />
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {[j.city ?? (j.work_mode === "remote" ? "Remote" : j.location), salary(j, me.currency)]
                      .filter(Boolean)
                      .join(" · ")}
                  </div>
                  {j.notes && (
                    <div className="mt-1 whitespace-pre-line rounded bg-amber-50 px-1.5 py-1 text-xs text-amber-900">
                      {j.notes}
                    </div>
                  )}
                  <div className="mt-2 flex items-center justify-between gap-1">
                    <select className="input py-0.5 text-xs" value={j.status} onChange={(e) => move(j, e.target.value)}>
                      {COLUMNS.map((c) => (
                        <option key={c.key} value={c.key}>
                          {c.label}
                        </option>
                      ))}
                    </select>
                    <a
                      className="text-xs text-indigo-600 hover:underline"
                      href={resumeUrl(j.app_resume ?? j.best_resume, j.id)}
                    >
                      Resume ⬇
                    </a>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">updated {timeAgo(j.app_updated_at)}</div>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
