import { useRef, useState } from "react";
import { api } from "../api";
import { useMe } from "../lib/me";
import { LocationFields } from "./ProfilePage";
import { OPEN_SEARCH } from "./SearchDialog";
import { useToast } from "./Toast";

/** First-run checklist on the Jobs page: where you live → your resume (optional) → first search. */
export default function SetupGuide({ jobCount, onMeChanged }) {
  const me = useMe();
  const [skippedResume, setSkippedResume] = useState(false);
  const steps = [me.location_ready, me.resume_variants.length > 0 || skippedResume || jobCount > 0, jobCount > 0];
  const done = steps.filter(Boolean).length;
  const current = steps.findIndex((x) => !x);
  if (current === -1) return null;

  return (
    <div className="mb-5 overflow-hidden rounded-xl border border-indigo-200 bg-white shadow-sm">
      <div className="flex items-center gap-3 border-b border-indigo-100 bg-gradient-to-r from-indigo-50 to-white px-5 py-3">
        <div>
          <div className="font-semibold text-slate-900">Welcome{me.name ? `, ${me.name.split(" ")[0]}` : ""}! Three steps to your first jobs</div>
          <div className="text-xs text-slate-500">You can change any of this later on the Profile page.</div>
        </div>
        <div className="ml-auto flex items-center gap-2 text-xs text-slate-500">
          {done} of 3 done
          <div className="h-1.5 w-24 rounded-full bg-indigo-100">
            <div className="h-1.5 rounded-full bg-indigo-600 transition-all" style={{ width: `${(done / 3) * 100}%` }} />
          </div>
        </div>
      </div>
      <ol className="divide-y divide-slate-100">
        <Step n={1} title="Where do you live?" done={steps[0]} open={current === 0}
          summary={[me.settings.city, me.country_name].filter(Boolean).join(", ")}>
          <LocationStep onMeChanged={onMeChanged} />
        </Step>
        <Step n={2} title="Add your resume (optional)" done={steps[1]} open={current === 1}
          summary={me.resumes.length ? me.resumes.map((r) => `${r.label} · “${r.role}”`).join("  ·  ") : "Skipped: you'll search by job title"}>
          <ResumeStep onMeChanged={onMeChanged} onSkip={() => setSkippedResume(true)} />
        </Step>
        <Step n={3} title="Find your first jobs" done={steps[2]} open={current === 2}>
          <p className="max-w-2xl text-sm text-slate-600">
            Pick what you're looking for ({me.resumes.length ? "your resume's role, or any job title" : "any job title"}) and where:
            several cities or countries, plus remote. We search job boards and about 50 company career sites, and list big companies first.
          </p>
          <button className="btn-primary mt-3" onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH))}>
            Find jobs
          </button>
        </Step>
      </ol>
    </div>
  );
}

function Step({ n, title, done, open, summary, children }) {
  return (
    <li className={`px-5 py-3 ${open ? "bg-white" : "bg-slate-50/50"}`}>
      <div className="flex items-center gap-3">
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
            done ? "bg-emerald-500 text-white" : open ? "bg-indigo-600 text-white" : "bg-slate-200 text-slate-500"
          }`}
        >
          {done ? "✓" : n}
        </span>
        <span className={`font-medium ${done ? "text-slate-500" : open ? "text-slate-900" : "text-slate-400"}`}>{title}</span>
        {done && summary && <span className="truncate text-sm text-slate-500">· {summary}</span>}
        {done && (
          <a href="#profile" className="ml-auto shrink-0 text-xs text-indigo-600 hover:underline">
            Change
          </a>
        )}
      </div>
      {open && <div className="ml-9 mt-3">{children}</div>}
    </li>
  );
}

function LocationStep({ onMeChanged }) {
  const me = useMe();
  const toast = useToast();
  const [loc, setLoc] = useState({ country: me.settings.country || "", city: me.settings.city || "" });
  const [busy, setBusy] = useState(false);
  const ready = !!loc.country;

  async function save() {
    setBusy(true);
    try {
      onMeChanged(await api.saveSettings({ name: me.name, experience_years: me.settings.experience_years ?? 3, ...loc }));
    } catch (e) {
      toast(e.message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="max-w-2xl">
      <LocationFields value={loc} onChange={(patch) => setLoc({ ...loc, ...patch })} />
      <button className="btn-primary mt-3" disabled={!ready || busy} onClick={save}>
        {busy ? "Saving…" : "Continue"}
      </button>
    </div>
  );
}

function ResumeStep({ onMeChanged, onSkip }) {
  const toast = useToast();
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);

  async function onFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const p = await api.parseResume(file, "r1");
      const updated = await api.saveResume({
        header: { name: "", phone: "", email: "", linkedin: "", github: "", ...(p.header || {}) },
        variants: { r1: p.variant },
        education: p.education || [],
        achievements: p.achievements || [],
      });
      onMeChanged(updated);
      toast(`Resume added (target role: “${p.variant.role}”). You can fix anything on the Profile page.`);
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={onFile} />
      <p className="max-w-2xl text-sm text-slate-600">
        Upload your resume as a PDF. It's read automatically and gives you a match score on every job, a one-click search for
        your role, and a tailored PDF for each job (same layout, the job's major skills). Only you can see it. You can add a
        second one later, e.g. for a different role.
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button className="btn-primary" disabled={busy} onClick={() => fileRef.current.click()}>
          {busy ? "Reading your resume…" : "⬆ Upload resume (PDF)"}
        </button>
        <a href="#profile" className="text-sm text-slate-500 hover:text-indigo-600 hover:underline">
          Fill it in by hand
        </a>
        <span className="text-slate-300">·</span>
        <button className="text-sm text-slate-500 hover:text-indigo-600 hover:underline" onClick={onSkip}>
          Skip, I'll search by job title
        </button>
      </div>
    </div>
  );
}
