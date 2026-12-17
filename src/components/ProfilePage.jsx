import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { useMe } from "../lib/me";
import { useToast } from "./Toast";

const SLOTS = ["r1", "r2", "r3", "r4"]; // ids for new resumes (older accounts may have "python"/"node")

// ---------------------------------------------------------------- form <-> API shape
// In the form, lists of items are plain text (comma or one-per-line), so typing feels natural.
const emptyVariant = () => ({ label: "", role: "", summary: "", skills: [{ cat: "", items: "" }], projects: [], experience: [] });
const nameOf = (v) => v?.label?.trim() || "Untitled";

function toForm(resume) {
  const variants = {};
  for (const [k, v] of Object.entries(resume.variants || {})) {
    variants[k] = {
      label: v.label || "",
      role: v.role || "",
      summary: v.summary || "",
      skills: (v.skills || []).map(([cat, items]) => ({ cat, items: items.join(", ") })),
      projects: (v.projects || []).map((p) => ({ ...p, bullets: (p.bullets || []).join("\n") })),
      experience: (v.experience || []).map((e) => ({ ...e, bullets: (e.bullets || []).join("\n") })),
    };
  }
  return {
    header: { name: "", phone: "", email: "", linkedin: "", github: "", ...(resume.header || {}) },
    variants,
    education: resume.education || [],
    achievements: (resume.achievements || []).join("\n"),
  };
}

const lines = (t) => t.split("\n").map((s) => s.trim()).filter(Boolean);

function fromForm(f) {
  const variants = {};
  for (const [k, v] of Object.entries(f.variants)) {
    variants[k] = {
      label: v.label.trim(),
      role: v.role.trim(),
      summary: v.summary.trim(),
      skills: v.skills
        .filter((s) => s.cat.trim() || s.items.trim())
        .map((s) => [s.cat.trim() || "Skills", s.items.split(",").map((x) => x.trim()).filter(Boolean)]),
      projects: v.projects.map((p) => ({ ...p, bullets: lines(p.bullets) })),
      experience: v.experience.map((e) => ({ ...e, bullets: lines(e.bullets) })),
    };
  }
  return { header: f.header, variants, education: f.education, achievements: lines(f.achievements) };
}

// ---------------------------------------------------------------- page
export default function ProfilePage({ onMeChanged }) {
  const me = useMe();
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(null);
  const [active, setActive] = useState(null);
  const [busy, setBusy] = useState(null);
  const [notice, setNotice] = useState(null);
  const fileRef = useRef(null);
  const uploadFor = useRef(null);

  useEffect(() => {
    api.resume().then((r) => {
      const f = toForm(r);
      setForm(f);
      setSaved(JSON.stringify(f));
      setActive(Object.keys(f.variants)[0] ?? null);
    });
  }, []);

  const dirty = form && JSON.stringify(form) !== saved;

  // warn before leaving with unsaved changes
  useEffect(() => {
    if (!dirty) return;
    const h = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  if (!form) return <div className="p-10 text-center text-slate-400">Loading…</div>;

  const variantKeys = Object.keys(form.variants);
  const nextKey = SLOTS.find((k) => !form.variants[k]);
  const canAdd = variantKeys.length < (me.max_resumes ?? 2);
  const v = active && form.variants[active];
  const setV = (patch) => setForm((f) => ({ ...f, variants: { ...f.variants, [active]: { ...f.variants[active], ...patch } } }));
  const setHeader = (k) => (e) => setForm((f) => ({ ...f, header: { ...f.header, [k]: e.target.value } }));

  function pickFile(kind) {
    uploadFor.current = kind;
    fileRef.current.value = "";
    fileRef.current.click();
  }

  async function onFile(e) {
    const file = e.target.files?.[0];
    const kind = uploadFor.current;
    if (!file || !kind) return;
    setBusy("upload");
    try {
      const p = await api.parseResume(file, kind);
      setForm((f) => {
        const first = !Object.keys(f.variants).length;
        const header = { ...f.header };
        for (const [k, val] of Object.entries(p.header || {})) if (val && (first || !header[k])) header[k] = val;
        const variant = toForm({ variants: { [kind]: p.variant } }).variants[kind];
        if (!variant.skills.length) variant.skills = [{ cat: "", items: "" }];
        // re-uploading keeps the name and role you already set
        variant.label = f.variants[kind]?.label || variant.label;
        variant.role = f.variants[kind]?.role || variant.role;
        return {
          header,
          variants: { ...f.variants, [kind]: variant },
          education: first || !f.education.length ? p.education : f.education,
          achievements: first || !f.achievements.trim() ? (p.achievements || []).join("\n") : f.achievements,
        };
      });
      setActive(kind);
      const missing = ["summary", "skills", "projects", "experience", "education"].filter((s) => !p.found_sections.includes(s));
      setNotice({
        kind,
        text: `Filled in from ${file.name}.`,
        missing,
      });
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    if (!variantKeys.length) return toast("Add a resume first", "error");
    if (!form.header.name.trim()) return toast("Your name is empty (top of the form)", "error");
    const noRole = variantKeys.find((k) => !form.variants[k].role.trim());
    if (noRole) {
      setActive(noRole);
      return toast("Add a target role, e.g. “Python developer”. It decides which jobs are searched for.", "error");
    }
    setBusy("save");
    try {
      const updated = await api.saveResume(fromForm(form));
      setSaved(JSON.stringify(form));
      setNotice(null);
      onMeChanged(updated);
      toast("Resume saved. Match scores and tailored PDFs now use it.");
    } catch (err) {
      toast(err.message, "error");
    } finally {
      setBusy(null);
    }
  }

  async function preview() {
    // open the tab first (inside the click), so pop-up blockers allow it
    const w = window.open("", "_blank");
    setBusy("preview");
    try {
      const blob = await api.previewResume(fromForm(form), active);
      const url = URL.createObjectURL(blob);
      if (w) w.location.href = url;
      else window.location.href = url;
    } catch (err) {
      w?.close();
      toast(err.message, "error");
    } finally {
      setBusy(null);
    }
  }

  function addBlank(kind) {
    setForm((f) => ({ ...f, variants: { ...f.variants, [kind]: emptyVariant() } }));
    setActive(kind);
  }

  function copyFrom(kind, src) {
    setForm((f) => ({ ...f, variants: { ...f.variants, [kind]: structuredClone(f.variants[src]) } }));
    setActive(kind);
  }

  function removeVariant(kind) {
    if (!confirm(`Remove your “${nameOf(form.variants[kind])}” resume? (Only after you click Save.)`)) return;
    setForm((f) => {
      const variants = { ...f.variants };
      delete variants[kind];
      return { ...f, variants };
    });
    setActive(variantKeys.find((k) => k !== kind) ?? null);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-24">
      <input ref={fileRef} type="file" accept="application/pdf,.pdf" className="hidden" onChange={onFile} />

      <div>
        <h1 className="text-xl font-bold">Hi {me.name.split(" ")[0]} 👋</h1>
        <p className="text-sm text-slate-500">
          Your resume drives your match scores and the tailored resume PDFs. Nobody else can see it.
        </p>
      </div>

      {!variantKeys.length && (
        <div className="rounded-xl border-2 border-dashed border-indigo-200 bg-indigo-50/50 p-8 text-center">
          <div className="text-lg font-semibold">Start by uploading your resume</div>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            Upload the PDF and the form fills itself in. Check it, fix anything that came out wrong, then save. Works best with
            text-based PDFs (not scans).
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <button className="btn-primary px-5 py-2" disabled={!!busy} onClick={() => pickFile(nextKey)}>
              {busy === "upload" ? "Reading PDF…" : "⬆ Upload resume (PDF)"}
            </button>
          </div>
          <p className="mx-auto mt-3 max-w-md text-xs text-slate-500">
            Applying for two kinds of roles (say, backend and frontend)? You can add a second resume afterwards. Each one
            gets its own job search and match scores.
          </p>
          <button className="mt-2 text-sm text-slate-500 hover:text-indigo-600 hover:underline" onClick={() => addBlank(nextKey)}>
            or fill it in by hand
          </button>
        </div>
      )}

      {variantKeys.length > 0 && (
        <>
          <Card title="Contact details" hint="Shown at the top of every resume.">
            <div className="grid gap-3 sm:grid-cols-2">
              <Input label="Full name" value={form.header.name} onChange={setHeader("name")} />
              <Input label="Phone" value={form.header.phone} onChange={setHeader("phone")} />
              <Input label="Email" value={form.header.email} onChange={setHeader("email")} />
              <Input label="LinkedIn" value={form.header.linkedin} onChange={setHeader("linkedin")} placeholder="linkedin.com/in/…" />
              <Input label="GitHub (optional)" value={form.header.github} onChange={setHeader("github")} placeholder="github.com/…" />
            </div>
          </Card>

          {/* resume versions */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 px-4 pt-3">
              {variantKeys.map((k) => (
                <button
                  key={k}
                  onClick={() => setActive(k)}
                  className={`-mb-px rounded-t-lg border px-4 py-2 text-sm font-medium ${
                    active === k ? "border-slate-200 border-b-white bg-white text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {nameOf(form.variants[k])} resume
                </button>
              ))}
              {canAdd && nextKey && (
                <AddVariant kind={nextKey} others={variantKeys} names={form.variants} busy={busy} onUpload={pickFile} onBlank={addBlank} onCopy={copyFrom} />
              )}
              <div className="ml-auto flex gap-2 pb-2">
                <button className="btn" disabled={!!busy} onClick={() => pickFile(active)} title="Replace this version from a PDF">
                  {busy === "upload" ? "Reading PDF…" : "⬆ Re-upload PDF"}
                </button>
                <button className="btn text-rose-600" onClick={() => removeVariant(active)}>
                  Remove
                </button>
              </div>
            </div>

            {notice?.kind === active && (
              <div className="m-4 mb-0 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                <b>{notice.text}</b> Check every section below. PDF reading isn't perfect, so fix anything that looks off, then
                click <b>Save</b>.
                {notice.missing.length > 0 && (
                  <div className="mt-1">
                    Couldn't find: <b>{notice.missing.join(", ")}</b>. Fill these in by hand if your resume has them.
                  </div>
                )}
              </div>
            )}

            {v && (
              <div className="space-y-6 p-4">
                <div className="grid gap-3 rounded-lg bg-indigo-50/60 p-3 sm:grid-cols-[180px_1fr]">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600">Resume name</span>
                    <input className="input w-full" placeholder="e.g. Python" value={v.label} onChange={(e) => setV({ label: e.target.value })} />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-slate-600">Target role · the jobs to search for with this resume</span>
                    <input
                      className="input w-full"
                      placeholder="e.g. Python developer, Frontend engineer, Data engineer"
                      value={v.role}
                      onChange={(e) => setV({ role: e.target.value })}
                    />
                  </label>
                </div>

                <Section title="Summary">
                  <textarea className="input min-h-24 w-full" value={v.summary} onChange={(e) => setV({ summary: e.target.value })} />
                  <p className="mt-1 text-xs text-slate-400">
                    Tip: a list like “using Python, FastAPI, and React.js.” is rewritten to name each job's major skills.
                  </p>
                </Section>

                <Section title="Technical skills" hint="One row per category, skills separated by commas.">
                  <div className="space-y-2">
                    {v.skills.map((s, i) => (
                      <div key={i} className="flex gap-2">
                        <input
                          className="input w-44 shrink-0 font-medium"
                          placeholder="Category"
                          value={s.cat}
                          onChange={(e) => setV({ skills: v.skills.map((x, j) => (j === i ? { ...x, cat: e.target.value } : x)) })}
                        />
                        <input
                          className="input flex-1"
                          placeholder="Python, FastAPI, PostgreSQL…"
                          value={s.items}
                          onChange={(e) => setV({ skills: v.skills.map((x, j) => (j === i ? { ...x, items: e.target.value } : x)) })}
                        />
                        <RowButtons list={v.skills} i={i} onChange={(skills) => setV({ skills })} />
                      </div>
                    ))}
                  </div>
                  <AddButton onClick={() => setV({ skills: [...v.skills, { cat: "", items: "" }] })}>Add category</AddButton>
                </Section>

                <Section title="Projects">
                  <div className="space-y-3">
                    {v.projects.map((p, i) => {
                      const set = (k) => (e) => setV({ projects: v.projects.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)) });
                      return (
                        <Entry key={i} list={v.projects} i={i} onChange={(projects) => setV({ projects })}>
                          <div className="grid gap-2 sm:grid-cols-[1fr_160px]">
                            <input className="input font-semibold" placeholder="Project name" value={p.name} onChange={set("name")} />
                            <input className="input" placeholder="Date / Ongoing" value={p.date} onChange={set("date")} />
                          </div>
                          <input className="input w-full italic" placeholder="Tech stack" value={p.stack} onChange={set("stack")} />
                          <Bullets value={p.bullets} onChange={set("bullets")} />
                        </Entry>
                      );
                    })}
                  </div>
                  <AddButton onClick={() => setV({ projects: [...v.projects, { name: "", date: "", stack: "", bullets: "" }] })}>
                    Add project
                  </AddButton>
                </Section>

                <Section title="Experience">
                  <div className="space-y-3">
                    {v.experience.map((e, i) => {
                      const set = (k) => (ev) => setV({ experience: v.experience.map((x, j) => (j === i ? { ...x, [k]: ev.target.value } : x)) });
                      return (
                        <Entry key={i} list={v.experience} i={i} onChange={(experience) => setV({ experience })}>
                          <div className="grid gap-2 sm:grid-cols-[1fr_200px]">
                            <input className="input font-semibold" placeholder="Job title" value={e.title} onChange={set("title")} />
                            <input className="input" placeholder="Jan 2024 – Current" value={e.dates} onChange={set("dates")} />
                          </div>
                          <div className="grid gap-2 sm:grid-cols-[1fr_200px]">
                            <input className="input italic" placeholder="Company" value={e.company} onChange={set("company")} />
                            <input className="input italic" placeholder="City, Country" value={e.location} onChange={set("location")} />
                          </div>
                          <Bullets value={e.bullets} onChange={set("bullets")} />
                        </Entry>
                      );
                    })}
                  </div>
                  <AddButton
                    onClick={() =>
                      setV({ experience: [...v.experience, { title: "", dates: "", company: "", location: "", bullets: "" }] })
                    }
                  >
                    Add job
                  </AddButton>
                </Section>
              </div>
            )}
          </div>

          <Card title="Education" hint="Same on all your resume versions.">
            <div className="space-y-3">
              {form.education.map((ed, i) => {
                const set = (k) => (e) => setForm((f) => ({ ...f, education: f.education.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)) }));
                return (
                  <Entry key={i} list={form.education} i={i} onChange={(education) => setForm((f) => ({ ...f, education }))}>
                    <div className="grid gap-2 sm:grid-cols-[1fr_200px]">
                      <input className="input font-semibold" placeholder="School / university" value={ed.school} onChange={set("school")} />
                      <input className="input" placeholder="City" value={ed.location} onChange={set("location")} />
                    </div>
                    <div className="grid gap-2 sm:grid-cols-[1fr_200px]">
                      <input className="input italic" placeholder="Degree" value={ed.degree} onChange={set("degree")} />
                      <input className="input italic" placeholder="2019 – 2023" value={ed.dates} onChange={set("dates")} />
                    </div>
                  </Entry>
                );
              })}
            </div>
            <AddButton onClick={() => setForm((f) => ({ ...f, education: [...f.education, { school: "", location: "", degree: "", dates: "" }] }))}>
              Add education
            </AddButton>
          </Card>

          <Card title="Achievements" hint="One per line. Same on all your resume versions.">
            <textarea
              className="input min-h-20 w-full"
              value={form.achievements}
              onChange={(e) => setForm((f) => ({ ...f, achievements: e.target.value }))}
            />
          </Card>
        </>
      )}

      <SettingsCard onMeChanged={onMeChanged} />
      <PasswordCard />

      {/* sticky save bar */}
      {variantKeys.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-slate-200 bg-white/95 backdrop-blur">
          <div className="mx-auto flex max-w-4xl items-center gap-3 px-5 py-3">
            <span className={`text-sm ${dirty ? "font-medium text-amber-700" : "text-slate-400"}`}>
              {dirty ? "● Unsaved changes" : "All changes saved"}
            </span>
            <button className="btn ml-auto" disabled={!!busy || !v} onClick={preview}>
              {busy === "preview" ? "Building…" : `Preview ${active ? nameOf(form.variants[active]) : ""} PDF ↗`}
            </button>
            {dirty && (
              <button
                className="btn"
                onClick={() => {
                  const f = JSON.parse(saved);
                  setForm(f);
                  setNotice(null);
                  if (!f.variants[active]) setActive(Object.keys(f.variants)[0] ?? null);
                }}
              >
                Discard
              </button>
            )}
            <button className="btn-primary" disabled={!!busy || !dirty} onClick={save}>
              {busy === "save" ? "Saving…" : "Save resume"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- settings + password
function SettingsCard({ onMeChanged }) {
  const me = useMe();
  const toast = useToast();
  const initial = {
    name: me.name,
    experience_years: me.settings.experience_years ?? 3,
    country: me.settings.country || "",
    city: me.settings.city || "",
  };
  const [s, setS] = useState(initial);
  const dirty = JSON.stringify(s) !== JSON.stringify(initial);

  async function save() {
    try {
      onMeChanged(await api.saveSettings(s));
      toast("Settings saved");
    } catch (e) {
      toast(e.message, "error");
    }
  }

  return (
    <Card title="Job search settings" hint="Where you're looking and your experience. Used for searching, filtering and salaries.">
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Display name" value={s.name} onChange={(e) => setS({ ...s, name: e.target.value })} />
        <label className="block">
          <span className="mb-1 block text-sm font-medium text-slate-700">Years of experience</span>
          <input
            type="number"
            min="0"
            max="40"
            step="0.5"
            className="input w-full"
            value={s.experience_years}
            onChange={(e) => setS({ ...s, experience_years: Number(e.target.value) })}
          />
        </label>
      </div>
      <div className="mt-4">
        <LocationFields value={s} onChange={(patch) => setS({ ...s, ...patch })} />
      </div>
      <div className="mt-3 flex justify-end">
        <button className="btn-primary" disabled={!dirty || !s.name.trim()} onClick={save}>
          Save settings
        </button>
      </div>
    </Card>
  );
}

/** Country + city (with the known cities of that country suggested) + remote-only. Shared with the setup guide. */
export function LocationFields({ value, onChange }) {
  const [countries, setCountries] = useState([]);
  useEffect(() => {
    api.geo().then(setCountries).catch(() => {});
  }, []);
  const country = countries.find((c) => c.code === value.country);
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">Country you live in</span>
        <select className="input w-full" value={value.country} onChange={(e) => onChange({ country: e.target.value, city: "" })}>
          <option value="">Choose your country…</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        <span className="mt-1 block text-xs text-slate-400">
          {country ? `Salaries are shown in ${country.currency}. ` : ""}Remote jobs are checked against it (e.g. “US only”).
        </span>
      </label>
      <label className="block">
        <span className="mb-1 block text-sm font-medium text-slate-700">City (optional)</span>
        <input
          className="input w-full"
          list="city-options"
          placeholder={country?.cities[0] ? `e.g. ${country.cities[0]}` : "Your city"}
          disabled={!value.country}
          value={value.city}
          onChange={(e) => onChange({ city: e.target.value })}
        />
        <datalist id="city-options">
          {(country?.cities ?? []).map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <span className="mt-1 block text-xs text-slate-400">Your first search starts here. You can search other cities and countries too.</span>
      </label>
    </div>
  );
}

function PasswordCard() {
  const toast = useToast();
  const [p, setP] = useState({ current: "", next: "" });
  async function save(e) {
    e.preventDefault();
    try {
      await api.changePassword(p.current, p.next);
      setP({ current: "", next: "" });
      toast("Password changed");
    } catch (err) {
      toast(err.message, "error");
    }
  }
  return (
    <Card title="Change password">
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <Input label="Current password" type="password" value={p.current} onChange={(e) => setP({ ...p, current: e.target.value })} autoComplete="current-password" />
        <Input label="New password (8+ characters)" type="password" value={p.next} onChange={(e) => setP({ ...p, next: e.target.value })} autoComplete="new-password" />
        <button className="btn" disabled={!p.current || p.next.length < 8}>
          Change
        </button>
      </form>
    </Card>
  );
}

// ---------------------------------------------------------------- small pieces
function AddVariant({ kind, others, names, busy, onUpload, onBlank, onCopy }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative -mb-px pb-2">
      <button className="rounded-lg px-3 py-1.5 text-sm text-slate-500 hover:bg-slate-100 hover:text-indigo-700" onClick={() => setOpen(!open)}>
        + Add a second resume
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 z-20 mt-1 w-60 rounded-lg border border-slate-200 bg-white p-1 text-sm shadow-lg">
            <MenuBtn onClick={() => { setOpen(false); onUpload(kind); }} disabled={!!busy}>⬆ Upload PDF</MenuBtn>
            {others.map((o) => (
              <MenuBtn key={o} onClick={() => { setOpen(false); onCopy(kind, o); }}>Copy my {nameOf(names[o])} resume and edit</MenuBtn>
            ))}
            <MenuBtn onClick={() => { setOpen(false); onBlank(kind); }}>Start blank</MenuBtn>
          </div>
        </>
      )}
    </div>
  );
}

const MenuBtn = ({ children, ...p }) => (
  <button className="block w-full rounded-md px-3 py-2 text-left hover:bg-slate-100 disabled:opacity-50" {...p}>
    {children}
  </button>
);

function Card({ title, hint, children }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="mb-3">
        <h2 className="font-semibold">{title}</h2>
        {hint && <p className="text-xs text-slate-500">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function Section({ title, hint, children }) {
  return (
    <div>
      <div className="mb-2 flex items-baseline gap-2">
        <h3 className="text-sm font-bold uppercase tracking-wide text-slate-600">{title}</h3>
        {hint && <span className="text-xs text-slate-400">{hint}</span>}
      </div>
      {children}
    </div>
  );
}

function Input({ label, ...props }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-sm font-medium text-slate-700">{label}</span>
      <input className="input w-full" {...props} />
    </label>
  );
}

function Bullets({ value, onChange }) {
  const n = lines(value).length;
  return (
    <div>
      <textarea
        className="input w-full text-sm"
        rows={Math.max(3, value.split("\n").length + 1)}
        placeholder="One bullet point per line"
        value={value}
        onChange={onChange}
      />
      <div className="text-right text-[11px] text-slate-400">{n} bullet{n === 1 ? "" : "s"} · one per line</div>
    </div>
  );
}

function move(list, i, d) {
  const out = [...list];
  [out[i], out[i + d]] = [out[i + d], out[i]];
  return out;
}

function RowButtons({ list, i, onChange }) {
  return (
    <div className="flex shrink-0 items-center text-slate-400">
      <IconBtn title="Move up" disabled={i === 0} onClick={() => onChange(move(list, i, -1))}>↑</IconBtn>
      <IconBtn title="Move down" disabled={i === list.length - 1} onClick={() => onChange(move(list, i, 1))}>↓</IconBtn>
      <IconBtn title="Delete" onClick={() => onChange(list.filter((_, j) => j !== i))} danger>✕</IconBtn>
    </div>
  );
}

function Entry({ list, i, onChange, children }) {
  return (
    <div className="group relative space-y-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3 pr-24">
      <div className="absolute right-2 top-2">
        <RowButtons list={list} i={i} onChange={onChange} />
      </div>
      {children}
    </div>
  );
}

const IconBtn = ({ children, danger, ...p }) => (
  <button
    type="button"
    className={`rounded p-1.5 leading-none hover:bg-slate-200 disabled:opacity-30 disabled:hover:bg-transparent ${danger ? "hover:text-rose-600" : "hover:text-slate-800"}`}
    {...p}
  >
    {children}
  </button>
);

const AddButton = ({ children, onClick }) => (
  <button type="button" className="mt-2 text-sm font-medium text-indigo-600 hover:underline" onClick={onClick}>
    + {children}
  </button>
);
