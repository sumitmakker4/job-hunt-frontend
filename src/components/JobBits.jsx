import { useEffect, useState } from "react";
import { api, resumeLabel, resumeUrl } from "../api";
import { useMe } from "../lib/me";
import { STATUS, STATUSES } from "../lib/status";
import Menu, { MenuDivider, MenuItem, MenuLabel } from "./Menu";

export const MODE = {
  remote: { label: "Remote", cls: "bg-teal-50 text-teal-700" },
  onsite: { label: "On-site", cls: "bg-orange-50 text-orange-700" },
  hybrid: { label: "Hybrid", cls: "bg-purple-50 text-purple-700" },
};

export function ModeChip({ mode }) {
  const m = MODE[mode] ?? MODE.onsite;
  return <span className={`chip ${m.cls}`}>{m.label}</span>;
}

export function MatchBadge({ score, size = "md" }) {
  const tone =
    score >= 75
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
      : score >= 50
        ? "bg-lime-50 text-lime-700 ring-lime-200"
        : score >= 30
          ? "bg-amber-50 text-amber-700 ring-amber-200"
          : "bg-slate-50 text-slate-500 ring-slate-200";
  const dims = size === "lg" ? "h-14 w-14 text-lg" : "h-10 w-10 text-sm";
  return (
    <div
      className={`flex shrink-0 flex-col items-center justify-center rounded-full font-bold ring-1 ring-inset ${tone} ${dims}`}
      title="How well this job matches the selected resume"
    >
      {score}
      <span className="-mt-1 text-[9px] font-medium opacity-70">match</span>
    </div>
  );
}

export function StatusPill({ status }) {
  if (!status) return null;
  const s = STATUS[status];
  return <span className={`chip ring-1 ring-inset ${s.pill}`}>{s.label}</span>;
}

export function StatusMenu({ job, busy, onSet, align = "left", full = false }) {
  const cur = job.status ? STATUS[job.status] : null;
  return (
    <Menu
      align={align}
      width="w-48"
      buttonClass={`btn ${full ? "w-full justify-between" : ""} ${cur ? "" : "text-slate-500"}`}
      title="Track this job"
      button={() => (
        <>
          {cur ? (
            <span className="flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${cur.dot}`} />
              {cur.label}
            </span>
          ) : (
            <span>Set status</span>
          )}
          <span className="text-slate-400">▾</span>
        </>
      )}
    >
      {(close) => (
        <>
          <MenuLabel>Status</MenuLabel>
          {STATUSES.map((s) => (
            <MenuItem
              key={s.key}
              active={job.status === s.key}
              onClick={() => {
                close();
                if (!busy && job.status !== s.key) onSet(s.key);
              }}
            >
              <span className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${s.dot}`} />
                {s.label}
              </span>
            </MenuItem>
          ))}
          {job.status && (
            <>
              <MenuDivider />
              <MenuItem
                danger
                onClick={() => {
                  close();
                  onSet(null);
                }}
              >
                Remove from tracker
              </MenuItem>
            </>
          )}
        </>
      )}
    </Menu>
  );
}

export function ResumeMenu({ job, full = false }) {
  const me = useMe();
  const [open, setOpen] = useState(false);
  if (!me.resume_variants.length)
    return (
      <a className={`btn ${full ? "w-full justify-between" : ""}`} href="#profile" title="Add your resume to get tailored PDFs">
        ⬇ Resume <span className="text-xs text-amber-600">add yours</span>
      </a>
    );
  return (
    <>
      <button className={`btn ${full ? "w-full justify-between" : ""}`} onClick={() => setOpen(true)} title="Resume with this job's major skills">
        ⬇ Resume
      </button>
      {open && <ResumeDialog job={job} onClose={() => setOpen(false)} />}
    </>
  );
}

/** Pick which of the job's major skills go on the resume, then preview or download it. */
function ResumeDialog({ job, onClose }) {
  const me = useMe();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [picked, setPicked] = useState([]);
  const options = [...new Set([job.best_resume, ...me.resume_variants])].filter((k) => me.resume_variants.includes(k));
  const [base, setBase] = useState(options[0]);

  useEffect(() => {
    api
      .resumeSkills(job.id)
      .then((d) => {
        setData(d);
        setPicked(d.skills.filter((s) => s.have).map((s) => s.name));
      })
      .catch((e) => setError(e.message));
  }, [job.id]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const toggle = (name) => setPicked((p) => (p.includes(name) ? p.filter((x) => x !== name) : [...p, name]));
  // keep the job's order
  const ordered = data ? data.skills.map((s) => s.name).filter((n) => picked.includes(n)) : [];
  const few = ordered.length < 4;
  const missing = data ? data.skills.filter((s) => !s.have) : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" onClick={onClose}>
      <div className="w-full max-w-lg rounded-xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between border-b border-slate-100 p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Resume for this job</h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {job.title} · {job.company}
            </p>
          </div>
          <button className="-mr-2 -mt-1 rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" onClick={onClose} title="Close (Esc)">
            ✕
          </button>
        </div>

        <div className="space-y-4 p-5">
          {error && <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {!data && !error && <p className="text-sm text-slate-400">Reading the job…</p>}

          {data && (
            <>
              <div>
                <h3 className="label mb-1">Major skills this job asks for</h3>
                <p className="mb-2 text-xs text-slate-500">
                  Your Skills section will list only the ticked ones, and your summary will name them.
                </p>
                {data.skills.length === 0 ? (
                  <p className="text-sm text-slate-500">This job doesn't name specific skills, so you'll get your full resume.</p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {data.skills.map((s) => {
                      const on = picked.includes(s.name);
                      return (
                        <button
                          key={s.name}
                          onClick={() => toggle(s.name)}
                          className={`rounded-full px-3 py-1 text-sm ring-1 ring-inset transition ${
                            on
                              ? "bg-indigo-600 text-white ring-indigo-600"
                              : s.have
                                ? "bg-white text-slate-600 ring-slate-300 hover:bg-slate-50"
                                : "bg-white text-slate-400 ring-amber-300 hover:bg-amber-50"
                          }`}
                          title={s.have ? "On your resume" : "Not on your resume. Tick only if you really know it."}
                        >
                          {on ? "✓ " : "+ "}
                          {s.name}
                        </button>
                      );
                    })}
                  </div>
                )}
                {missing.length > 0 && (
                  <p className="mt-2 text-xs text-amber-700">
                    Not on your resume: {missing.map((s) => s.name).join(", ")}. Tick one only if you really know it; it's added to
                    Skills only, not to your experience.
                  </p>
                )}
                {data.skills.length > 0 && few && (
                  <p className="mt-2 text-xs text-slate-500">
                    With fewer than 4 skills ticked, you get your full Skills list with these first.
                  </p>
                )}
              </div>

              {options.length > 1 && (
                <div>
                  <h3 className="label mb-1">Start from</h3>
                  <div className="flex gap-2">
                    {options.map((k) => (
                      <label key={k} className={`btn cursor-pointer ${base === k ? "border-indigo-500 bg-indigo-50 text-indigo-700" : ""}`}>
                        <input type="radio" className="sr-only" checked={base === k} onChange={() => setBase(k)} />
                        {resumeLabel(me, k)} resume
                        {k === job.best_resume && <span className="text-xs text-slate-400">best fit</span>}
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-100 p-4">
          <a className={`btn ${data ? "" : "pointer-events-none opacity-50"}`} href={resumeUrl(base, job.id, true, ordered)} target="_blank" rel="noreferrer">
            Preview ↗
          </a>
          <a className={`btn-primary ${data ? "" : "pointer-events-none opacity-50"}`} href={resumeUrl(base, job.id, false, ordered)} onClick={() => setTimeout(onClose, 300)}>
            ⬇ Download PDF
          </a>
        </div>
      </div>
    </div>
  );
}
