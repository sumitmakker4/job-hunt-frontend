import { useState } from "react";
import { originalResumeUrl, resumeUrl } from "../api";
import { useMe } from "../lib/me";
import { OPEN_SEARCH } from "./SearchDialog";

export default function PortalsPage({ config }) {
  const me = useMe();
  const searches = config.portal_searches;
  const [pick, setPick] = useState(0);
  const cur = searches[Math.min(pick, searches.length - 1)];
  const byPortal = (cur?.links ?? []).reduce((acc, s) => {
    (acc[s.portal] ||= []).push(s);
    return acc;
  }, {});

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <div className="rounded-lg border border-slate-200 bg-white p-4 lg:col-span-2">
        <h2 className="font-semibold">Search job portals yourself</h2>
        <p className="mb-3 text-sm text-slate-500">
          LinkedIn, Indeed and similar sites don't allow automated fetching, so each link opens their own search with the job
          title and place already filled in. These follow your last search;{" "}
          <button className="text-indigo-600 hover:underline" onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH))}>
            change it
          </button>
          .
        </p>
        {!cur ? (
          <div className="rounded-md bg-slate-50 p-4 text-sm text-slate-600">Run a search first, or add a resume, to get links here.</div>
        ) : (
          <>
            {searches.length > 1 && (
              <div className="mb-3 flex flex-wrap gap-1.5">
                {searches.map((s, i) => (
                  <button
                    key={`${s.query}-${s.place}`}
                    onClick={() => setPick(i)}
                    className={`rounded-lg border px-2.5 py-1 text-sm transition ${
                      s === cur ? "border-indigo-300 bg-indigo-50 text-indigo-800" : "border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {s.query}
                    {s.place && <span className="text-slate-400"> · {s.place}</span>}
                  </button>
                ))}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              {Object.entries(byPortal).map(([portal, links]) => (
                <div key={portal} className="rounded-md border border-slate-200 p-3">
                  <div className="mb-1.5 font-medium">{portal}</div>
                  <ul className="space-y-1">
                    {links.map((s) => (
                      <li key={s.url}>
                        <a href={s.url} target="_blank" rel="noreferrer" className="text-sm text-indigo-600 hover:underline">
                          {s.label} ↗
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="font-semibold">Your resumes</h2>
        <p className="mb-3 text-sm text-slate-500">
          Each job has a <b>⬇ Resume</b> button: your resume in the same layout, with the Skills section and summary showing
          the job's major skills, and the most relevant projects and bullets first.
        </p>
        {!me.resume_variants.length && (
          <a href="#profile" className="block rounded-md bg-amber-50 p-3 text-sm text-amber-800 hover:bg-amber-100">
            You haven't added a resume yet. <b>Add it on the Profile page →</b>
          </a>
        )}
        {config.profiles.filter((x) => me.resume_variants.includes(x.key)).map((x) => (
          <div key={x.key} className="mb-3 rounded-md border border-slate-200 p-3 text-sm">
            <div className="font-medium">{x.label} resume</div>
            <div className="mt-1 flex flex-wrap gap-3">
              {me.files[`resume_${x.key}`] && (
                <a className="text-indigo-600 hover:underline" href={originalResumeUrl(x.key)}>
                  Uploaded PDF
                </a>
              )}
              <a className="text-indigo-600 hover:underline" href={resumeUrl(x.key)}>
                Regenerated (untailored)
              </a>
              <a
                className="text-indigo-600 hover:underline"
                href={resumeUrl(x.key, undefined, true)}
                target="_blank"
                rel="noreferrer"
              >
                Preview
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
